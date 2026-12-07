import { useEffect, useRef } from 'react'
import type { EngineState } from '../../audio/AdaptiveEngine'
import type { CompiledSong } from '../../audio/songCompile'
import { MAX_TEMPO, MIN_TEMPO, SFX_LABELS, type SfxId } from '../../audio/types'
import type { TransportMachineEvent } from '../../machines/transportActor'
import { formatSongEditorPlayheadStatus } from '../../ui/editorPlayheadStatus'
import { formatTransportHint } from '../../ui/playheadStatus'
import { renderTierThermometerMarkup, updateTierThermometer } from '../../ui/tierThermometer'

type SongPlaybackSectionProps = {
  compiled: CompiledSong
  snapshot: EngineState
  transportSend: (event: TransportMachineEvent) => void
}

export function SongPlaybackSection({
  compiled,
  snapshot,
  transportSend,
}: SongPlaybackSectionProps) {
  const thermoRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = thermoRef.current
    if (!root) return
    const panel = root.querySelector<HTMLElement>('.tier-panel')
    if (!panel) return
    updateTierThermometer(panel, snapshot.tier, compiled)
  }, [compiled, snapshot.tier])

  useEffect(() => {
    const root = thermoRef.current
    if (!root) return

    const onClick = (event: Event) => {
      const target = event.target as HTMLElement
      if (target.id === 'tier-up') {
        transportSend({ type: 'song.tierUp' })
        return
      }
      if (target.id === 'tier-down') {
        transportSend({ type: 'song.tierDown' })
        return
      }
      if (target.id === 'tier-reset') {
        transportSend({ type: 'song.tierReset' })
        return
      }
      const mark = target.closest<HTMLElement>('.tier-thermo-mark')
      if (mark?.dataset.tier) {
        transportSend({ type: 'song.transitionToTier', tier: Number(mark.dataset.tier) })
      }
    }

    root.addEventListener('click', onClick)
    return () => root.removeEventListener('click', onClick)
  }, [transportSend])

  const songTempoLocked = snapshot.sessionActive

  return (
    <section className="editor-section">
      <h2>Song playback</h2>
      <p className="editor-status now-playing" role="status" aria-live="polite">
        {formatSongEditorPlayheadStatus(snapshot)}
      </p>
      <p className="hint">{formatTransportHint(snapshot)}</p>
      <label className="editor-field">
        <span>Master volume</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={snapshot.masterVolume}
          onChange={(e) => transportSend({ type: 'masterVolume', linear: Number(e.target.value) })}
        />
      </label>
      <label className="editor-field">
        <span>Song tempo</span>
        <input
          type="range"
          min={MIN_TEMPO}
          max={MAX_TEMPO}
          step={1}
          value={snapshot.songTempo}
          disabled={songTempoLocked}
          onChange={(e) => transportSend({ type: 'tempo.song', bpm: Number(e.target.value) })}
        />
        <output>{snapshot.songTempo} BPM</output>
        {songTempoLocked ? <span className="hint">Locked while playing</span> : null}
      </label>
      <div className="editor-row">
        <button
          type="button"
          className="btn-primary"
          onClick={() => transportSend({ type: 'song.start' })}
        >
          Start
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => transportSend({ type: 'song.stop' })}
        >
          Stop
        </button>
      </div>
      <div
        ref={thermoRef}
        dangerouslySetInnerHTML={{ __html: renderTierThermometerMarkup(compiled.maxTier) }}
      />
      <div className="editor-subsection">
        <h3>Sound effects</h3>
        <div className="sfx-grid">
          {([1, 2, 3, 4, 5] as SfxId[]).map((id) => (
            <button
              key={id}
              type="button"
              className="btn-secondary sfx-btn"
              onClick={() => transportSend({ type: 'sfx', id })}
            >
              <kbd>{id}</kbd> {SFX_LABELS[id]}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
