import type { AdaptiveEngine, EngineState } from '../audio/AdaptiveEngine'
import {
  LAYER_LABELS,
  MAX_LAYERS,
  MAX_TEMPO,
  MIN_LAYERS,
  MIN_TEMPO,
  MOODS,
  SFX_LABELS,
  type SfxId,
} from '../audio/types'
import type { MixLayer } from '../audio/layerMix'
import { MIX_LAYER_LABELS } from '../audio/layerMix'
import { formatPlayheadStatus, formatTransportHint } from './playheadStatus'

const MIX_LAYERS = [1, 2, 3, 4, 5, 6, 7, 8] as const satisfies readonly MixLayer[]

function pct(linear: number): string {
  return `${Math.round(linear * 100)}%`
}

export function mountApp(engine: AdaptiveEngine, root: HTMLElement): void {
  root.innerHTML = `
    <div class="shell">
      <header>
        <h1>Adaptive Score</h1>
        <p class="lede">Game music prototype — layered stems, queued mood changes with bar interludes, and gameplay SFX.</p>
        <p id="now-playing" class="now-playing" aria-live="polite" role="status">${formatPlayheadStatus(engine.state)}</p>
      </header>

      <section class="transport card">
        <button type="button" id="btn-start" class="primary">Start / resume</button>
        <button type="button" id="btn-stop">Stop</button>
        <span id="status" class="status">${formatTransportHint(engine.state)}</span>
      </section>

      <section class="controls card">
        <label class="control">
          <span>Tempo <kbd>←</kbd> <kbd>→</kbd></span>
          <input type="range" id="tempo" min="${MIN_TEMPO}" max="${MAX_TEMPO}" value="${engine.state.tempo}" />
          <output id="tempo-val">${engine.state.tempo} BPM</output>
        </label>

        <label class="control">
          <span>Layers <kbd>↑</kbd> <kbd>↓</kbd></span>
          <input type="range" id="layers" min="${MIN_LAYERS}" max="${MAX_LAYERS}" step="1" value="${engine.state.layers}" />
          <output id="layers-val">${LAYER_LABELS[engine.state.layers]}</output>
        </label>

        <div class="mood-row">
          <span>Mood <kbd>Space</kbd> (queued at next bar)</span>
          <button type="button" id="mood-cycle" class="mood-btn">Cycle mood</button>
          <select id="mood-select" aria-label="Mood">
            ${MOODS.map((m, i) => `<option value="${i}" ${i === 0 ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>
      </section>

      <section class="mix card">
        <h2>Mix</h2>
        <label class="control master-mix">
          <span>Master volume</span>
          <input type="range" id="master-volume" min="0" max="100" step="1" value="${Math.round(engine.state.masterVolume * 100)}" />
          <output id="master-volume-val">${pct(engine.state.masterVolume)}</output>
        </label>
        <div class="mix-grid">
          ${MIX_LAYERS.map((layer) => {
            const v = engine.state.layerVolumes[layer] ?? 1
            return `
            <label class="mix-row">
              <span class="mix-label">${MIX_LAYER_LABELS[layer - 1]}</span>
              <input
                type="range"
                class="layer-volume"
                data-layer="${layer}"
                min="0"
                max="100"
                step="1"
                value="${Math.round(v * 100)}"
              />
              <output class="layer-volume-val" data-layer="${layer}">${pct(v)}</output>
            </label>`
          }).join('')}
        </div>
      </section>

      <section class="sfx card">
        <h2>Gameplay one-shots <span class="hint"><kbd>1</kbd>…<kbd>5</kbd></span></h2>
        <div class="sfx-grid">
          ${([1, 2, 3, 4, 5] as SfxId[])
            .map(
              (n) =>
                `<button type="button" data-sfx="${n}" class="sfx-btn"><kbd>${n}</kbd> ${SFX_LABELS[n]}</button>`
            )
            .join('')}
        </div>
      </section>

      <section class="legend card">
        <h2>Layer map</h2>
        <ol>
          ${LAYER_LABELS.map((l) => `<li>${l}</li>`).join('')}
        </ol>
        <p class="hint">Pad keeps time when layer ≥ 2 (fades with layer slider). Beat counter is quarter notes (bar.beat).</p>
      </section>

      <footer>
        <p>Mood changes queue to the next bar boundary, then a one-bar interlude bridges into the new mode.</p>
      </footer>
    </div>
  `

  const tempoEl = root.querySelector<HTMLInputElement>('#tempo')!
  const layersEl = root.querySelector<HTMLInputElement>('#layers')!
  const tempoVal = root.querySelector<HTMLOutputElement>('#tempo-val')!
  const layersVal = root.querySelector<HTMLOutputElement>('#layers-val')!
  const statusEl = root.querySelector<HTMLSpanElement>('#status')!
  const nowPlayingEl = root.querySelector<HTMLElement>('#now-playing')!
  const moodSelect = root.querySelector<HTMLSelectElement>('#mood-select')!
  const masterVolEl = root.querySelector<HTMLInputElement>('#master-volume')!
  const masterVolVal = root.querySelector<HTMLOutputElement>('#master-volume-val')!

  const refreshPlayhead = (s: EngineState) => {
    nowPlayingEl.textContent = formatPlayheadStatus(s)
    statusEl.textContent = formatTransportHint(s)
  }

  engine.onStateChange = (s: EngineState) => {
    tempoEl.value = String(s.tempo)
    layersEl.value = String(s.layers)
    tempoVal.textContent = `${s.tempo} BPM`
    layersVal.textContent = LAYER_LABELS[s.layers] ?? String(s.layers)
    if (!s.pendingMood || s.moodIndex === MOODS.indexOf(s.mood)) {
      moodSelect.selectedIndex = s.moodIndex
    } else if (s.pendingMood) {
      moodSelect.value = String(MOODS.indexOf(s.pendingMood))
    }

    refreshPlayhead(s)

    if (document.activeElement !== masterVolEl) {
      masterVolEl.value = String(Math.round(s.masterVolume * 100))
      masterVolVal.textContent = pct(s.masterVolume)
    }

    root.querySelectorAll<HTMLInputElement>('.layer-volume').forEach((input) => {
      const layer = Number(input.dataset.layer) as MixLayer
      if (document.activeElement === input) return
      const linear = s.layerVolumes[layer] ?? 1
      input.value = String(Math.round(linear * 100))
      root.querySelector<HTMLOutputElement>(`.layer-volume-val[data-layer="${layer}"]`)!.textContent =
        pct(linear)
    })
  }

  masterVolEl.addEventListener('input', () => {
    const linear = Number(masterVolEl.value) / 100
    masterVolVal.textContent = pct(linear)
    engine.setMasterVolume(linear)
  })

  root.querySelectorAll<HTMLInputElement>('.layer-volume').forEach((input) => {
    input.addEventListener('input', () => {
      const layer = Number(input.dataset.layer) as MixLayer
      const linear = Number(input.value) / 100
      root.querySelector<HTMLOutputElement>(`.layer-volume-val[data-layer="${layer}"]`)!.textContent =
        pct(linear)
      engine.setLayerVolume(layer, linear)
    })
  })

  root.querySelector('#btn-start')!.addEventListener('click', () => {
    void engine.start()
  })
  root.querySelector('#btn-stop')!.addEventListener('click', () => engine.stop())

  tempoEl.addEventListener('input', () => engine.setTempo(Number(tempoEl.value)))
  layersEl.addEventListener('input', () => engine.setLayers(Number(layersEl.value)))

  root.querySelector('#mood-cycle')!.addEventListener('click', () => engine.cycleMood())
  moodSelect.addEventListener('change', () => engine.setMoodByIndex(Number(moodSelect.value)))

  root.querySelectorAll<HTMLButtonElement>('[data-sfx]').forEach((btn) => {
    btn.addEventListener('click', () => engine.playSfx(Number(btn.dataset.sfx) as SfxId))
  })

  const onShortcutKey = (e: KeyboardEvent) => {
    let handled = false

    switch (e.code) {
      case 'ArrowLeft':
        engine.setTempo(engine.state.tempo - 2)
        handled = true
        break
      case 'ArrowRight':
        engine.setTempo(engine.state.tempo + 2)
        handled = true
        break
      case 'ArrowUp':
        engine.setLayers(engine.state.layers + 1)
        handled = true
        break
      case 'ArrowDown':
        engine.setLayers(engine.state.layers - 1)
        handled = true
        break
      case 'Space':
        engine.cycleMood()
        handled = true
        break
      default:
        if (e.key >= '1' && e.key <= '5') {
          engine.playSfx(Number(e.key) as SfxId)
          handled = true
        }
    }

    if (handled) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  window.addEventListener('keydown', onShortcutKey, { capture: true })
}