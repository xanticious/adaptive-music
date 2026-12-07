import { useCallback, useMemo, useRef } from 'react'
import { midiToNoteName } from '../../audio/scales'
import type { InstrumentRole } from '../../audio/patterns'
import type { NotesEditorMachineEvent, PianoDragState } from '../../machines/notesEditorMachine'
import {
  noteKey,
  noteStartTick,
  partNotesForRole,
  pianoRollMidiBounds,
  positionFromTick,
} from '../../model'
import { parsePartRef, partContainerTicks } from '../../model/partResolve'
import type { Note, SongDocument } from '../../model/types'

const CELL_W = 10
const CELL_H = 14

type PianoRollProps = {
  document: SongDocument
  partId: string
  role: InstrumentRole
  selectedKeys: string[]
  toolbarDuration: number
  pianoDrag: PianoDragState | null
  notesSend: (event: NotesEditorMachineEvent) => void
  onSelectNote: (key: string, shift: boolean) => void
  onInsertNote: (note: Note) => void
  onSetCursor: (pos: { bar: number; beat: number; sixteenth: number }) => void
}

export function PianoRoll({
  document,
  partId,
  role,
  selectedKeys,
  toolbarDuration,
  pianoDrag,
  notesSend,
  onSelectNote,
  onInsertNote,
  onSetCursor,
}: PianoRollProps) {
  const ref = parsePartRef(partId)
  const containerTicks = ref ? partContainerTicks(document, ref) : null
  const roleNotes = partNotesForRole(document, partId, role)
  const bounds = pianoRollMidiBounds(document, partId, role)
  const pitches = useMemo(() => {
    const rows: number[] = []
    for (let p = bounds.max; p >= bounds.min; p--) rows.push(p)
    return rows
  }, [bounds.max, bounds.min])

  const pointerIdRef = useRef<number | null>(null)

  const clientToGrid = useCallback(
    (clientX: number, clientY: number, el: HTMLDivElement) => {
      const rect = el.getBoundingClientRect()
      const x = clientX - rect.left + el.scrollLeft
      const y = clientY - rect.top + el.scrollTop
      const tick = Math.max(0, Math.min((containerTicks ?? 1) - 1, Math.floor(x / CELL_W)))
      const row = Math.max(0, Math.min(pitches.length - 1, Math.floor(y / CELL_H)))
      const midi = pitches[row] ?? 60
      return { tick, midi }
    },
    [containerTicks, pitches]
  )

  const finishCreate = (state: PianoDragState) => {
    if (!containerTicks) return
    const startTick = Math.min(state.startTick, state.endTick)
    const endTick = Math.max(state.startTick, state.endTick)
    const duration = Math.max(1, endTick - startTick + 1)
    const pos = positionFromTick(startTick, document.timeSignature, containerTicks)
    if (!pos) return
    onSetCursor(pos)
    onInsertNote({
      bar: pos.bar,
      beat: pos.beat,
      sixteenth: pos.sixteenth,
      role,
      midi: state.midi,
      duration: duration === 1 && startTick === endTick ? toolbarDuration : duration,
    })
  }

  if (!containerTicks) {
    return <p className="lede">Unknown part.</p>
  }

  const selectedSet = new Set(selectedKeys)

  return (
    <div className="piano-roll-wrap">
      <div className="piano-roll-labels">
        {pitches.map((midi) => (
          <div key={midi} className="piano-roll-label" style={{ height: CELL_H }}>
            {midiToNoteName(midi)}
          </div>
        ))}
      </div>
      <div
        className="piano-roll-scroll"
        onPointerDown={(e) => {
          const grid = e.currentTarget
          if (!(grid instanceof HTMLDivElement)) return
          const target = e.target
          if (target instanceof HTMLElement && target.dataset.noteKey) {
            onSelectNote(target.dataset.noteKey, e.shiftKey)
            e.preventDefault()
            return
          }
          const { tick, midi } = clientToGrid(e.clientX, e.clientY, grid)
          pointerIdRef.current = e.pointerId
          grid.setPointerCapture(e.pointerId)
          notesSend({ type: 'pianoDrag.start', startTick: tick, endTick: tick, midi })
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return
          const grid = e.currentTarget
          if (!(grid instanceof HTMLDivElement)) return
          const { tick, midi } = clientToGrid(e.clientX, e.clientY, grid)
          notesSend({ type: 'pianoDrag.update', endTick: tick, midi })
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return
          const grid = e.currentTarget
          if (grid instanceof HTMLDivElement && grid.hasPointerCapture(e.pointerId)) {
            grid.releasePointerCapture(e.pointerId)
          }
          pointerIdRef.current = null
          if (pianoDrag) {
            const { tick, midi } = clientToGrid(e.clientX, e.clientY, grid)
            finishCreate({ ...pianoDrag, endTick: tick, midi })
          }
          notesSend({ type: 'pianoDrag.clear' })
        }}
        onPointerCancel={() => {
          pointerIdRef.current = null
          notesSend({ type: 'pianoDrag.clear' })
        }}
      >
        <div
          className="piano-roll-grid"
          style={{ width: containerTicks * CELL_W, height: pitches.length * CELL_H }}
        >
          {roleNotes.map((note) => {
            const start = noteStartTick(note, document.timeSignature)
            const key = noteKey(note)
            const active = selectedSet.has(key)
            return (
              <button
                key={key}
                type="button"
                data-note-key={key}
                className={active ? 'piano-roll-note active' : 'piano-roll-note'}
                style={{
                  left: start * CELL_W,
                  width: Math.max(CELL_W, note.duration * CELL_W - 1),
                  top: (bounds.max - note.midi) * CELL_H,
                  height: CELL_H - 2,
                }}
                onPointerDown={(ev) => {
                  ev.stopPropagation()
                  onSelectNote(key, ev.shiftKey)
                }}
              />
            )
          })}
          {pianoDrag ? (
            <div
              className="piano-roll-draft"
              style={{
                left: Math.min(pianoDrag.startTick, pianoDrag.endTick) * CELL_W,
                width: (Math.abs(pianoDrag.endTick - pianoDrag.startTick) + 1) * CELL_W - 1,
                top: (bounds.max - pianoDrag.midi) * CELL_H,
                height: CELL_H - 2,
              }}
            />
          ) : null}
        </div>
      </div>
      <p className="piano-roll-hint">
        Drag to insert · Arrow keys edit selection · Grid: {document.timeSignature},{' '}
        {containerTicks} sixteenths
      </p>
    </div>
  )
}
