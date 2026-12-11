import { useCallback, useRef } from 'react'
import { parseKey } from '../../audio/scales'
import { ticksPerBar } from '../../audio/songTiming'
import { soundfontInstrumentName } from '../../audio/instrumentNames'
import type { ScoreVoice } from '../../audio/patterns'
import type { NotesEditorMachineEvent, StaffDragState } from '../../machines/notesEditorMachine'
import {
  accidentalForMidi,
  clefForNotes,
  nearestDiatonicMidi,
  noteKey,
  notesForKeys,
  noteStartTick,
  partNotesForRole,
  pianoRollMidiBounds,
  positionFromTick,
} from '../../model'
import { parsePartRef, partContainerTicks } from '../../model/partResolve'
import type { Note, SongDocument } from '../../model/types'

const CELL_W = 10
const CELL_H = 7
const STAFF_PAD_TOP = 28
const STAFF_PAD_LEFT = 72

const TREBLE_LINES = [64, 67, 71, 74, 77]
const BASS_LINES = [43, 47, 50, 53, 57]

type StaffProps = {
  document: SongDocument
  partId: string
  role: ScoreVoice
  selectedKeys: string[]
  toolbarDuration: number
  staffDrag: StaffDragState | null
  readOnly?: boolean
  notesSend: (event: NotesEditorMachineEvent) => void
  onSelectNote: (key: string, shift: boolean) => void
  onInsertNote: (note: Note) => void
  onClearSpan: (startTick: number, spanDuration: number) => void
  onNudgeNotes: (selection: Note[], deltaTicks: number, deltaMidi: number) => void
  onSetCursor: (pos: { bar: number; beat: number; sixteenth: number }) => void
}

export function Staff({
  document,
  partId,
  role,
  selectedKeys,
  toolbarDuration,
  staffDrag,
  readOnly = false,
  notesSend,
  onSelectNote,
  onInsertNote,
  onClearSpan,
  onNudgeNotes,
  onSetCursor,
}: StaffProps) {
  const ref = parsePartRef(partId)
  const containerTicks = ref ? partContainerTicks(document, ref) : null
  const roleNotes = partNotesForRole(document, partId, role)
  const bounds = pianoRollMidiBounds(document, partId, role)
  const clef = clefForNotes(roleNotes)
  const pitches: number[] = []
  for (let p = bounds.max; p >= bounds.min; p--) pitches.push(p)

  const pointerIdRef = useRef<number | null>(null)
  const dragSessionRef = useRef<{
    noteKey: string
    originTick: number
    originMidi: number
    selectionKeys: string[]
  } | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const yForMidi = useCallback(
    (midi: number) => STAFF_PAD_TOP + (bounds.max - midi) * CELL_H,
    [bounds.max]
  )

  const midiFromY = useCallback(
    (y: number) => {
      const row = Math.round((y - STAFF_PAD_TOP) / CELL_H)
      const midi = bounds.max - row
      return Math.max(bounds.min, Math.min(bounds.max, midi))
    },
    [bounds.max, bounds.min]
  )

  const clientToGrid = useCallback(
    (clientX: number, clientY: number, el: HTMLDivElement) => {
      const x = clientX - el.getBoundingClientRect().left + el.scrollLeft
      const y = clientY - el.getBoundingClientRect().top + el.scrollTop
      const tick = Math.max(
        0,
        Math.min((containerTicks ?? 1) - 1, Math.floor((x - STAFF_PAD_LEFT) / CELL_W))
      )
      const midi = midiFromY(y)
      return { tick, midi }
    },
    [containerTicks, midiFromY]
  )

  const handleDrop = (tick: number, midi: number, dataTransfer: DataTransfer) => {
    if (readOnly || !containerTicks) return
    const rest = dataTransfer.getData('application/x-adaptive-rest')
    const durationRaw = dataTransfer.getData('application/x-adaptive-duration')
    const duration = durationRaw ? Math.max(1, Number(durationRaw)) : toolbarDuration
    if (rest) {
      onClearSpan(tick, duration)
      return
    }
    const pos = positionFromTick(tick, document.timeSignature, containerTicks)
    if (!pos) return
    const pitch = nearestDiatonicMidi(document.key, midi)
    onSetCursor(pos)
    onInsertNote({
      bar: pos.bar,
      beat: pos.beat,
      sixteenth: pos.sixteenth,
      role,
      midi: pitch,
      duration,
    })
  }

  if (!containerTicks) {
    return <p className="lede">Unknown part.</p>
  }

  const selectedSet = new Set(selectedKeys)
  const barTicks = ticksPerBar(document.timeSignature)
  const totalWidth = STAFF_PAD_LEFT + containerTicks * CELL_W + 16
  const totalHeight = STAFF_PAD_TOP + pitches.length * CELL_H + 24
  const keyMeta = parseKey(document.key)
  const staffLines = clef === 'treble' ? TREBLE_LINES : BASS_LINES

  return (
    <div className="staff-wrap">
      <div
        ref={scrollRef}
        className="staff-scroll"
        onDragOver={(e) => {
          if (readOnly) return
          e.preventDefault()
        }}
        onDrop={(e) => {
          if (readOnly) return
          e.preventDefault()
          const el = scrollRef.current
          if (!el) return
          const { tick, midi } = clientToGrid(e.clientX, e.clientY, el)
          handleDrop(tick, midi, e.dataTransfer)
        }}
        onPointerDown={(e) => {
          if (readOnly) return
          const el = scrollRef.current
          if (!el) return
          const target = e.target
          if (!(target instanceof Element)) return
          const noteTarget = target.closest('[data-note-key]')
          if (!noteTarget || !(noteTarget instanceof SVGElement)) return
          const key = noteTarget.dataset.noteKey
          if (!key) return
          const note = roleNotes.find((n) => noteKey(n) === key)
          if (!note) return
          let selectionKeys: string[] = [key]
          if (e.shiftKey && selectedKeys.length > 0) {
            const anchor = notesForKeys(roleNotes, selectedKeys)[0]
            if (anchor) {
              const sameStart =
                note.bar === anchor.bar &&
                note.beat === anchor.beat &&
                note.sixteenth === anchor.sixteenth
              if (sameStart) {
                const keys = new Set(selectedKeys)
                if (keys.has(key)) keys.delete(key)
                else keys.add(key)
                selectionKeys = [...keys]
              }
            }
          }
          onSelectNote(key, e.shiftKey)
          dragSessionRef.current = {
            noteKey: key,
            originTick: noteStartTick(note, document.timeSignature),
            originMidi: note.midi,
            selectionKeys,
          }
          pointerIdRef.current = e.pointerId
          el.setPointerCapture(e.pointerId)
          notesSend({
            type: 'staffDrag.start',
            noteKey: key,
            originTick: noteStartTick(note, document.timeSignature),
            originMidi: note.midi,
          })
          const { tick, midi } = clientToGrid(e.clientX, e.clientY, el)
          notesSend({ type: 'staffDrag.update', pointerTick: tick, pointerMidi: midi })
          e.preventDefault()
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return
          const el = scrollRef.current
          if (!el) return
          const { tick, midi } = clientToGrid(e.clientX, e.clientY, el)
          notesSend({ type: 'staffDrag.update', pointerTick: tick, pointerMidi: midi })
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return
          const el = scrollRef.current
          if (el?.hasPointerCapture(e.pointerId)) {
            el.releasePointerCapture(e.pointerId)
          }
          pointerIdRef.current = null
          const session = dragSessionRef.current
          if (session) {
            const { tick, midi } = clientToGrid(e.clientX, e.clientY, el!)
            const deltaTicks = tick - session.originTick
            const deltaMidi = midi - session.originMidi
            if (deltaTicks !== 0 || deltaMidi !== 0) {
              const moveNotes = roleNotes.filter((n) => session.selectionKeys.includes(noteKey(n)))
              onNudgeNotes(moveNotes, deltaTicks, deltaMidi)
            }
          }
          dragSessionRef.current = null
          notesSend({ type: 'staffDrag.clear' })
        }}
        onPointerCancel={() => {
          pointerIdRef.current = null
          dragSessionRef.current = null
          notesSend({ type: 'staffDrag.clear' })
        }}
      >
        <svg
          className="staff-svg"
          width={totalWidth}
          height={totalHeight}
          role="img"
          aria-label={`Staff, ${soundfontInstrumentName(role)}`}
        >
          <text x={8} y={20} className="staff-key-label">
            {keyMeta.label}
          </text>
          <text x={8} y={36} className="staff-clef">
            {clef === 'treble' ? '𝄞' : '𝄢'}
          </text>
          {staffLines.map((midi) => (
            <line
              key={midi}
              x1={STAFF_PAD_LEFT}
              y1={yForMidi(midi)}
              x2={totalWidth - 8}
              y2={yForMidi(midi)}
              className="staff-line"
            />
          ))}
          {Array.from({ length: Math.ceil(containerTicks / barTicks) }, (_, bar) => {
            const x = STAFF_PAD_LEFT + bar * barTicks * CELL_W
            return (
              <line
                key={`bar-${bar}`}
                x1={x}
                y1={STAFF_PAD_TOP - 8}
                x2={x}
                y2={totalHeight - 12}
                className="staff-barline"
              />
            )
          })}
          {roleNotes.map((note) => {
            const start = noteStartTick(note, document.timeSignature)
            const key = noteKey(note)
            const active = selectedSet.has(key)
            const isDragged = staffDrag?.noteKey === key
            const displayTick = isDragged && staffDrag ? staffDrag.pointerTick : start
            const displayMidi = isDragged && staffDrag ? staffDrag.pointerMidi : note.midi
            const x = STAFF_PAD_LEFT + displayTick * CELL_W + CELL_W / 2
            const y = yForMidi(displayMidi)
            const w = Math.max(CELL_W, note.duration * CELL_W - 2)
            const acc = accidentalForMidi(document.key, displayMidi)
            return (
              <g key={key} className={active ? 'staff-note active' : 'staff-note'}>
                {acc ? (
                  <text x={x - 10} y={y + 4} className="staff-accidental">
                    {acc}
                  </text>
                ) : null}
                <ellipse cx={x} cy={y} rx={4.5} ry={3.5} className="staff-note-head" />
                {note.duration > 1 ? (
                  <line
                    x1={x + 4}
                    y1={y}
                    x2={x + 4}
                    y2={y - Math.min(28, note.duration * 2)}
                    className="staff-stem"
                  />
                ) : null}
                {!readOnly ? (
                  <rect
                    data-note-key={key}
                    x={STAFF_PAD_LEFT + displayTick * CELL_W}
                    y={y - 8}
                    width={w}
                    height={16}
                    fill="transparent"
                    className="staff-note-hit"
                  />
                ) : null}
              </g>
            )
          })}
        </svg>
      </div>
      {!readOnly ? (
        <p className="staff-hint">
          Drag duration or rest onto the staff · Drag notes to move · {document.timeSignature}
        </p>
      ) : null}
    </div>
  )
}
