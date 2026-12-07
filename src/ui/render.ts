import type { AdaptiveEngine, EngineState } from '../audio/AdaptiveEngine'
import { MAX_TEMPO, MIN_TEMPO, SFX_LABELS, type SfxId } from '../audio/types'
import { renderTierThermometerMarkup, updateTierThermometer } from './tierThermometer'
import { mixInstrumentsForCompiledTier, type MixInstrument } from '../audio/tierMix'
import { getSongById } from '../audio/songs'
import { formatPlayheadStatus, formatTransportHint } from './playheadStatus'
import { listSongs, addFileSong, songFromJson, type SongFileJson } from '../audio/songs'

function pct(linear: number): string {
  return `${Math.round(linear * 100)}%`
}

function setSetupControlsLocked(
  root: HTMLElement,
  locked: boolean,
  songSelect: HTMLSelectElement,
  tempoEl: HTMLInputElement
): void {
  songSelect.disabled = locked
  tempoEl.disabled = locked
  root.querySelector<HTMLLabelElement>('.file-btn')?.classList.toggle('is-disabled', locked)
  const fileInput = root.querySelector<HTMLInputElement>('#song-file')
  if (fileInput) fileInput.disabled = locked
}

export function mountApp(engine: AdaptiveEngine, root: HTMLElement): void {
  let mixTier = engine.state.tier
  let songs = listSongs()

  const renderMixRows = () => {
    const host = root.querySelector<HTMLDivElement>('#mix-tier-rows')!
    const song = getSongById(engine.state.songId)
    const compiledTier = song?.compiled.tiers[mixTier - 1]
    const instruments = compiledTier ? mixInstrumentsForCompiledTier(compiledTier) : []
    host.innerHTML = instruments
      .map((instrument) => {
        const v = engine.state.tierVolumes[mixTier]?.[instrument] ?? 0.5
        return `
        <label class="mix-row">
          <span class="mix-label">${instrument}</span>
          <input
            type="range"
            class="tier-inst-volume"
            data-tier="${mixTier}"
            data-instrument="${instrument}"
            min="0"
            max="100"
            step="1"
            value="${Math.round(v * 100)}"
          />
          <output class="tier-inst-val" data-tier="${mixTier}" data-instrument="${instrument}">${pct(v)}</output>
        </label>`
      })
      .join('')

    host.querySelectorAll<HTMLInputElement>('.tier-inst-volume').forEach((input) => {
      input.addEventListener('input', () => {
        const tier = Number(input.dataset.tier)
        const instrument = input.dataset.instrument as MixInstrument
        const linear = Number(input.value) / 100
        root.querySelector<HTMLOutputElement>(
          `.tier-inst-val[data-tier="${tier}"][data-instrument="${instrument}"]`
        )!.textContent = pct(linear)
        engine.setTierInstrumentVolume(tier, instrument, linear)
      })
    })
  }

  const refreshSongSelect = () => {
    songs = listSongs()
    const sel = root.querySelector<HTMLSelectElement>('#song-select')!
    const current = engine.state.songId
    sel.innerHTML = songs
      .map(
        (s) => `<option value="${s.id}" ${s.id === current ? 'selected' : ''}>${s.name}</option>`
      )
      .join('')
  }

  root.innerHTML = `
    <div class="shell">
      <header>
        <h1>Adaptive Score</h1>
        <p class="lede">Song-driven adaptive score — JSON defines tiers, transitions, and endings. GeneralUser GS playback.</p>
        <p id="now-playing" class="now-playing" aria-live="polite" role="status">${formatPlayheadStatus(engine.state)}</p>
      </header>

      <section class="song card">
        <p class="hint song-setup-hint">Pick song and tempo before pressing Start — both lock for the session until Stop.</p>
        <label class="control song-picker">
          <span>Song</span>
          <select id="song-select" aria-label="Song"></select>
        </label>
        <label class="control">
          <span>Tempo</span>
          <input type="range" id="tempo" min="${MIN_TEMPO}" max="${MAX_TEMPO}" value="${engine.state.tempo}" />
          <output id="tempo-val">${engine.state.tempo} BPM</output>
        </label>
        <div class="song-actions">
          <label class="file-btn">
            Add song JSON…
            <input type="file" id="song-file" accept=".json,application/json" hidden />
          </label>
        </div>
      </section>

      <section class="transport card">
        <button type="button" id="btn-start" class="primary">Start / resume</button>
        <button type="button" id="btn-stop">Stop</button>
        <span id="status" class="status">${formatTransportHint(engine.state)}</span>
      </section>

      <section class="controls card">
        <div id="tier-panel-host">${renderTierThermometerMarkup(engine.compiled.maxTier)}</div>
      </section>

      <section class="scenario card">
        <h2>Transition test script</h2>
        <p class="hint">Notation: <code>bar.beat</code> (optional <code>.sixteenth</code>). Commands: <code>Transition to Tier N</code>, <code>Stop</code> / <code>Stop at 4.1</code> (two-beat ending tag), <code>Rest</code> / <code>Rest at 4.1</code> (pause transport).</p>
        <textarea id="scenario" rows="4" spellcheck="false">Start on Tier 3 at 3.1 till 4.3
Transition to Tier 1</textarea>
        <button type="button" id="scenario-run">Run scenario</button>
      </section>

      <section class="mix card">
        <h2>Mix</h2>
        <label class="control master-mix">
          <span>Master volume</span>
          <input type="range" id="master-volume" min="0" max="100" step="1" value="${Math.round(engine.state.masterVolume * 100)}" />
          <output id="master-volume-val">${pct(engine.state.masterVolume)}</output>
        </label>
        <label class="control">
          <span>Tier</span>
          <select id="mix-tier"></select>
        </label>
        <div id="mix-tier-rows" class="mix-grid"></div>
        <button type="button" id="copy-mix-json">Copy tier mix JSON</button>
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

      <footer class="hint">Tier changes use 1–2 beat interludes immediately, including mid-bar.</footer>
    </div>
  `

  const tempoEl = root.querySelector<HTMLInputElement>('#tempo')!
  const tempoVal = root.querySelector<HTMLOutputElement>('#tempo-val')!
  const statusEl = root.querySelector<HTMLSpanElement>('#status')!
  const nowPlayingEl = root.querySelector<HTMLElement>('#now-playing')!
  const masterVolEl = root.querySelector<HTMLInputElement>('#master-volume')!
  const masterVolVal = root.querySelector<HTMLOutputElement>('#master-volume-val')!
  const songSelect = root.querySelector<HTMLSelectElement>('#song-select')!
  const mixTierSelect = root.querySelector<HTMLSelectElement>('#mix-tier')!

  const refreshMixTierSelect = () => {
    const max = engine.compiled.maxTier
    mixTierSelect.innerHTML = Array.from({ length: max }, (_, i) => {
      const t = i + 1
      const label = engine.compiled.tiers[t - 1]?.name ?? `Tier ${t}`
      return `<option value="${t}">${label}</option>`
    }).join('')
    if (mixTier > max) mixTier = 1
    mixTierSelect.value = String(mixTier)
  }

  const wireTierThermometerClicks = () => {
    root.querySelectorAll<HTMLElement>('.tier-thermo-mark').forEach((el) => {
      const go = () => engine.transitionToTier(Number(el.dataset.tier))
      el.addEventListener('click', go)
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          go()
        }
      })
    })
  }

  const refreshTierPanel = () => {
    const host = root.querySelector<HTMLDivElement>('#tier-panel-host')!
    host.innerHTML = renderTierThermometerMarkup(engine.compiled.maxTier)
    wireTierThermometerClicks()
    root.querySelector('#tier-up')!.addEventListener('click', () => engine.tierUp())
    root.querySelector('#tier-down')!.addEventListener('click', () => engine.tierDown())
    root.querySelector('#tier-reset')!.addEventListener('click', () => engine.resetToTier1())
    updateTierThermometer(root, engine.state.tier, engine.compiled)
  }

  refreshMixTierSelect()
  refreshSongSelect()
  renderMixRows()
  refreshTierPanel()
  setSetupControlsLocked(root, engine.state.sessionActive, songSelect, tempoEl)

  const refreshPlayhead = (s: EngineState) => {
    nowPlayingEl.textContent = formatPlayheadStatus(s)
    statusEl.textContent = formatTransportHint(s)
  }

  engine.onStateChange = (s: EngineState) => {
    tempoEl.value = String(s.tempo)
    tempoVal.textContent = `${s.tempo} BPM`
    updateTierThermometer(root, s.tier, engine.compiled)
    setSetupControlsLocked(root, s.sessionActive, songSelect, tempoEl)

    if (document.activeElement !== songSelect) {
      songSelect.value = s.songId
    }

    refreshPlayhead(s)

    if (document.activeElement !== masterVolEl) {
      masterVolEl.value = String(Math.round(s.masterVolume * 100))
      masterVolVal.textContent = pct(s.masterVolume)
    }

    if (mixTier === s.tier) {
      root.querySelectorAll<HTMLInputElement>('.tier-inst-volume').forEach((input) => {
        if (document.activeElement === input) return
        const tier = Number(input.dataset.tier)
        const instrument = input.dataset.instrument as MixInstrument
        const linear = s.tierVolumes[tier]?.[instrument] ?? 0.5
        input.value = String(Math.round(linear * 100))
        root.querySelector<HTMLOutputElement>(
          `.tier-inst-val[data-tier="${tier}"][data-instrument="${instrument}"]`
        )!.textContent = pct(linear)
      })
    }
  }

  masterVolEl.addEventListener('input', () => {
    const linear = Number(masterVolEl.value) / 100
    masterVolVal.textContent = pct(linear)
    engine.setMasterVolume(linear)
  })

  root.querySelector('#btn-start')!.addEventListener('click', () => {
    void engine.start()
  })
  root.querySelector('#btn-stop')!.addEventListener('click', () => engine.stop())

  tempoEl.addEventListener('input', () => {
    if (tempoEl.disabled) return
    engine.setTempo(Number(tempoEl.value))
  })

  songSelect.addEventListener('change', () => {
    engine.setSongById(songSelect.value)
    refreshTierPanel()
    refreshMixTierSelect()
    renderMixRows()
  })

  root.querySelector<HTMLInputElement>('#song-file')!.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    const text = await file.text()
    const json = JSON.parse(text) as SongFileJson
    const id = `file:${file.name}`
    addFileSong(songFromJson(id, json, 'file'))
    refreshSongSelect()
    engine.setSongById(id)
  })

  mixTierSelect.addEventListener('change', () => {
    mixTier = Number(mixTierSelect.value)
    renderMixRows()
  })

  root.querySelector('#copy-mix-json')!.addEventListener('click', async () => {
    const payload = {
      tier: mixTier,
      volumes: engine.state.tierVolumes[mixTier] ?? {},
    }
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
  })

  root.querySelector('#scenario-run')!.addEventListener('click', () => {
    const script = root.querySelector<HTMLTextAreaElement>('#scenario')!.value
    engine.runScenario(script)
  })

  root.querySelectorAll<HTMLButtonElement>('[data-sfx]').forEach((btn) => {
    btn.addEventListener('click', () => engine.playSfx(Number(btn.dataset.sfx) as SfxId))
  })

  const onShortcutKey = (e: KeyboardEvent) => {
    let handled = false

    switch (e.code) {
      case 'ArrowUp':
        engine.tierUp()
        handled = true
        break
      case 'ArrowDown':
        engine.tierDown()
        handled = true
        break
      case 'Home':
        engine.resetToTier1()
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
