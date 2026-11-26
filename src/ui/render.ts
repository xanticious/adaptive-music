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

export function mountApp(engine: AdaptiveEngine, root: HTMLElement): void {
  root.innerHTML = `
    <div class="shell">
      <header>
        <h1>Adaptive Orchestra</h1>
        <p class="lede">Continuous layered score prototype — sliders, moods, and one-shot SFX. Drop MIDI assets into <code>public/score/</code> as you iterate.</p>
      </header>

      <section class="transport card">
        <button type="button" id="btn-start" class="primary">Start / resume</button>
        <button type="button" id="btn-stop">Stop</button>
        <span id="status" class="status">Audio idle — press Start</span>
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
          <span>Mood <kbd>Space</kbd></span>
          <button type="button" id="mood-cycle" class="mood-btn">Cycle mood</button>
          <select id="mood-select" aria-label="Mood">
            ${MOODS.map((m, i) => `<option value="${i}" ${i === 0 ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>
      </section>

      <section class="sfx card">
        <h2>One-shots <span class="hint"><kbd>1</kbd>…<kbd>5</kbd></span></h2>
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
        <p class="hint">Bar <strong id="bar-display">—</strong> · Instruments via MusyngKite soundfont (orchestral GM)</p>
      </section>

      <footer>
        <p>Prototype for in-game adaptive music — patterns are procedural; wire <code>@tonejs/midi</code> files next.</p>
      </footer>
    </div>
  `

  const tempoEl = root.querySelector<HTMLInputElement>('#tempo')!
  const layersEl = root.querySelector<HTMLInputElement>('#layers')!
  const tempoVal = root.querySelector<HTMLOutputElement>('#tempo-val')!
  const layersVal = root.querySelector<HTMLOutputElement>('#layers-val')!
  const statusEl = root.querySelector<HTMLSpanElement>('#status')!
  const barEl = root.querySelector<HTMLElement>('#bar-display')!
  const moodSelect = root.querySelector<HTMLSelectElement>('#mood-select')!

  engine.onStateChange = (s: EngineState) => {
    tempoEl.value = String(s.tempo)
    layersEl.value = String(s.layers)
    tempoVal.textContent = `${s.tempo} BPM`
    layersVal.textContent = LAYER_LABELS[s.layers] ?? String(s.layers)
    moodSelect.selectedIndex = s.moodIndex
    statusEl.textContent = s.playing
      ? `Playing · ${s.mood} · layer ${s.layers}`
      : s.ready
        ? 'Stopped'
        : 'Audio idle — press Start'
    barEl.textContent = s.playing ? String(s.bar) : '—'
  }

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

  // Capture phase: run before range inputs, buttons, and select handle arrows/space.
  window.addEventListener('keydown', onShortcutKey, { capture: true })
}