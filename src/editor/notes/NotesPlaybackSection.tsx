import type { EngineState } from '../../audio/AdaptiveEngine'
import { MAX_TEMPO, MIN_TEMPO } from '../../audio/types'
import type {
  GridPosition,
  NotesEditorMachineContext,
  NotesEditorMachineEvent,
} from '../../machines/notesEditorMachine'
import type { TransportMachineEvent } from '../../machines/transportActor'
import { parsePartRef, partRefTierNumber } from '../../model/partResolve'
import type { SongDocument } from '../../model/types'

type NotesPlaybackSectionProps = {
  document: SongDocument
  partId: string
  notesContext: NotesEditorMachineContext
  transportSnapshot: EngineState
  transportSend: (event: TransportMachineEvent) => void
  notesSend: (event: NotesEditorMachineEvent) => void
}

function positionField(label: string, value: GridPosition, onChange: (next: GridPosition) => void) {
  return (
    <fieldset className="notes-range-block">
      <legend>{label}</legend>
      <label>
        Bar
        <input
          type="number"
          min={1}
          value={value.bar}
          onChange={(e) => onChange({ ...value, bar: Math.max(1, Number(e.target.value)) })}
        />
      </label>
      <label>
        Beat
        <input
          type="number"
          min={1}
          value={value.beat}
          onChange={(e) => onChange({ ...value, beat: Math.max(1, Number(e.target.value)) })}
        />
      </label>
    </fieldset>
  )
}

export function NotesPlaybackSection({
  document,
  partId,
  notesContext,
  transportSnapshot,
  transportSend,
  notesSend,
}: NotesPlaybackSectionProps) {
  const ref = parsePartRef(partId)
  const isTier = ref?.kind === 'tier'
  const tierNumber = ref ? partRefTierNumber(ref) : null

  const startPartTier = (loop: boolean) => {
    if (tierNumber === null) return
    transportSend({ type: 'song.stop' })
    transportSend({
      type: 'audition.partTier',
      tier: tierNumber,
      startBar: notesContext.playRangeStart.bar,
      startBeat: notesContext.playRangeStart.beat,
      startSixteenth: notesContext.playRangeStart.sixteenth,
      endBar: notesContext.playRangeEnd?.bar ?? null,
      endBeat: notesContext.playRangeEnd?.beat ?? null,
      endSixteenth: notesContext.playRangeEnd?.sixteenth ?? null,
      loop,
      playEndingOnStop: notesContext.playEndingOnStop,
    })
  }

  const play = () => {
    if (isTier) {
      startPartTier(notesContext.playLoop)
      return
    }
    if (ref?.kind === 'interlude') {
      transportSend({ type: 'song.stop' })
      transportSend({ type: 'audition.partClip', library: 'interlude', clipId: ref.clipId })
      return
    }
    if (ref?.kind === 'ending') {
      transportSend({ type: 'song.stop' })
      transportSend({ type: 'audition.partClip', library: 'ending', clipId: ref.clipId })
    }
  }

  const tempo = isTier ? transportSnapshot.auditionTempo : transportSnapshot.songTempo

  return (
    <section className="editor-section notes-playback">
      <h2>Playback</h2>
      <div className="editor-row">
        <button type="button" className="btn-primary" onClick={play}>
          Play
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => transportSend({ type: 'song.stop' })}
        >
          Stop
        </button>
        {isTier ? (
          <button type="button" className="btn-secondary" onClick={() => startPartTier(false)}>
            Restart
          </button>
        ) : null}
        <label className="editor-inline">
          Tempo
          <input
            type="range"
            min={MIN_TEMPO}
            max={MAX_TEMPO}
            value={tempo}
            onChange={(e) => {
              const bpm = Number(e.target.value)
              if (isTier) transportSend({ type: 'tempo.audition', bpm })
              else transportSend({ type: 'tempo.song', bpm })
            }}
          />
          <span>{tempo}</span>
        </label>
      </div>
      {isTier ? (
        <div className="editor-row notes-range-fields">
          {positionField('Start at', notesContext.playRangeStart, (position) =>
            notesSend({ type: 'setPlayRangeStart', position })
          )}
          {positionField(
            'End at (optional)',
            notesContext.playRangeEnd ?? notesContext.playRangeStart,
            (position) => notesSend({ type: 'setPlayRangeEnd', position })
          )}
          <button
            type="button"
            className="btn-secondary"
            onClick={() => notesSend({ type: 'setPlayRangeEnd', position: null })}
          >
            Clear end
          </button>
          <label className="editor-inline">
            <input
              type="checkbox"
              checked={notesContext.playLoop}
              onChange={(e) => notesSend({ type: 'setPlayLoop', loop: e.target.checked })}
            />
            Loop
          </label>
          <label className="editor-inline">
            <input
              type="checkbox"
              checked={notesContext.playEndingOnStop}
              onChange={(e) =>
                notesSend({ type: 'setPlayEndingOnStop', enabled: e.target.checked })
              }
            />
            Play ending when stopping
          </label>
        </div>
      ) : null}
      <p className="status-line">
        {transportSnapshot.playing
          ? `Playing · bar ${transportSnapshot.bar}.${transportSnapshot.beat}`
          : 'Stopped'}{' '}
        · {document.name}
      </p>
    </section>
  )
}
