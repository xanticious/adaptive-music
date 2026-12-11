import { useCallback, useEffect, useRef } from 'react'
import { midiToNoteName } from '../../audio/scales'
import type { ScoreVoice } from '../../audio/patterns'
import type { DocumentMachineEvent } from '../../machines/documentMachine'
import type {
  GridPosition,
  NotesEditorMachineContext,
  NotesEditorMachineEvent,
} from '../../machines/notesEditorMachine'
import type { TransportMachineEvent } from '../../machines/transportActor'
import { transportIsPlaying, transportPlayheadTick } from '../../machines/transportActor'
import {
  appendTapeGesture,
  commitBrainstormTapeOnPart,
  isQwertyPianoKey,
  pianoMidiForQwertyKey,
  shiftPianoOctaveBase,
  tapeEndOffset,
} from '../../model/tape'
import type { SongDocument } from '../../model/types'
import { parsePartRef, partContainerTicks } from '../../model/partResolve'
import { insertChordOnPart, positionFromTick } from '../../model/partNotesEdit'
import { noteStartTick } from '../../model/timing'

type PianoKeysProps = {
  document: SongDocument
  partId: string
  role: ScoreVoice
  notesContext: NotesEditorMachineContext
  preview: boolean
  notesSend: (event: NotesEditorMachineEvent) => void
  documentSend: (event: DocumentMachineEvent) => void
  transportSend: (event: TransportMachineEvent) => void
  auditionTempo: number
}

function isTextFieldTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  )
}

function cursorTick(document: SongDocument, partId: string, cursor: GridPosition): number | null {
  const ref = parsePartRef(partId)
  if (!ref) return null
  const containerTicks = partContainerTicks(document, ref)
  if (containerTicks === null) return null
  return noteStartTick(cursor, document.timeSignature)
}

function sixteenthMs(bpm: number): number {
  return 60_000 / Math.max(1, bpm) / 4
}

export function PianoKeys({
  document,
  partId,
  role,
  notesContext,
  preview,
  notesSend,
  documentSend,
  transportSend,
  auditionTempo,
}: PianoKeysProps) {
  const heldMidisRef = useRef(new Set<number>())
  const insertAnchorRef = useRef<GridPosition | null>(null)
  const takeOriginTickRef = useRef<number | null>(null)
  const clockStartMsRef = useRef<number | null>(null)
  const gestureOffsetRef = useRef<number | null>(null)
  const gestureMidisRef = useRef<number[]>([])

  const baseLabel = midiToNoteName(notesContext.pianoOctaveBase)

  const currentAbsoluteTick = useCallback(
    (cursorTickValue: number): number => {
      if (transportIsPlaying()) return transportPlayheadTick()
      const origin = takeOriginTickRef.current ?? cursorTickValue
      const startMs = clockStartMsRef.current
      if (startMs === null) return cursorTickValue
      const elapsed = performance.now() - startMs
      const delta = Math.round(elapsed / sixteenthMs(auditionTempo))
      return origin + delta
    },
    [auditionTempo]
  )

  const ensureTakeClock = (cursorTickValue: number) => {
    if (takeOriginTickRef.current === null) {
      takeOriginTickRef.current = transportIsPlaying() ? transportPlayheadTick() : cursorTickValue
    }
    if (!transportIsPlaying() && clockStartMsRef.current === null) {
      clockStartMsRef.current = performance.now()
    }
  }

  useEffect(() => {
    if (preview) return

    const finalizeBrainstormGesture = (cursorTickValue: number) => {
      const origin = takeOriginTickRef.current ?? cursorTickValue
      const gestureStart = gestureOffsetRef.current
      const midis = gestureMidisRef.current
      if (gestureStart === null || midis.length === 0) return
      const absEnd = currentAbsoluteTick(cursorTickValue)
      const endOffset = absEnd - origin
      const duration = Math.max(1, endOffset - gestureStart)
      const ref = parsePartRef(partId)
      const containerTicks = ref ? partContainerTicks(document, ref) : null
      const curTick = cursorTick(document, partId, notesContext.cursor) ?? 0
      if (containerTicks === null) return
      const appended = appendTapeGesture(
        notesContext.brainstormTape,
        { offsetTick: gestureStart, duration, midis: [...midis] },
        curTick,
        containerTicks
      )
      if (!appended.ok) {
        notesSend({ type: 'brainstormTape.setFull', full: true })
        notesSend({ type: 'setStatus', message: 'Brainstorm take is full for this part.' })
        return
      }
      notesSend({ type: 'brainstormTape.set', tape: appended.tape })
      notesSend({ type: 'brainstormTape.setFull', full: false })
      gestureOffsetRef.current = null
      gestureMidisRef.current = []
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return
      if (isTextFieldTarget(event.target)) return

      const curTickValue = cursorTick(document, partId, notesContext.cursor)
      if (curTickValue === null) return

      if (event.key === '[') {
        notesSend({
          type: 'setPianoOctaveBase',
          base: shiftPianoOctaveBase(notesContext.pianoOctaveBase, -12),
        })
        event.preventDefault()
        return
      }
      if (event.key === ']') {
        notesSend({
          type: 'setPianoOctaveBase',
          base: shiftPianoOctaveBase(notesContext.pianoOctaveBase, 12),
        })
        event.preventDefault()
        return
      }

      if (!isQwertyPianoKey(event.key)) return
      const midi = pianoMidiForQwertyKey(event.key, notesContext.pianoOctaveBase)
      if (midi === null) return
      event.preventDefault()

      transportSend({ type: 'piano.preview', role, midi })

      if (notesContext.pianoMode === 'insert') {
        if (heldMidisRef.current.size === 0) insertAnchorRef.current = { ...notesContext.cursor }
        heldMidisRef.current.add(midi)
        if (!gestureMidisRef.current.includes(midi)) gestureMidisRef.current.push(midi)
        return
      }

      ensureTakeClock(curTickValue)
      if (gestureOffsetRef.current === null) {
        const origin = takeOriginTickRef.current ?? curTickValue
        gestureOffsetRef.current = currentAbsoluteTick(curTickValue) - origin
      }
      heldMidisRef.current.add(midi)
      if (!gestureMidisRef.current.includes(midi)) gestureMidisRef.current.push(midi)
    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (isTextFieldTarget(event.target)) return
      if (!isQwertyPianoKey(event.key)) return
      const midi = pianoMidiForQwertyKey(event.key, notesContext.pianoOctaveBase)
      if (midi === null) return
      if (!heldMidisRef.current.has(midi)) return
      heldMidisRef.current.delete(midi)
      if (heldMidisRef.current.size > 0) return

      const curTickValue = cursorTick(document, partId, notesContext.cursor)
      if (curTickValue === null) return

      if (notesContext.pianoMode === 'insert') {
        const anchor = insertAnchorRef.current
        const midis = [...gestureMidisRef.current]
        gestureMidisRef.current = []
        insertAnchorRef.current = null
        if (!anchor || midis.length === 0) return
        const check = insertChordOnPart(
          document,
          partId,
          role,
          anchor,
          notesContext.toolbarDuration,
          midis
        )
        if (!check.ok) {
          notesSend({
            type: 'setStatus',
            message: 'Chord not written (overlap or past end of part).',
          })
          return
        }
        documentSend({
          type: 'edit',
          input: {
            type: 'insertChordOnPart',
            partId,
            role,
            at: anchor,
            duration: notesContext.toolbarDuration,
            midis,
          },
        })
        const ref = parsePartRef(partId)
        const containerTicks = ref ? partContainerTicks(document, ref) : null
        const start = noteStartTick(anchor, document.timeSignature)
        const nextPos =
          containerTicks === null
            ? null
            : positionFromTick(
                start + notesContext.toolbarDuration,
                document.timeSignature,
                containerTicks
              )
        if (nextPos) notesSend({ type: 'setCursor', cursor: nextPos })
        notesSend({ type: 'setStatus', message: null })
        return
      }

      finalizeBrainstormGesture(curTickValue)
    }

    window.addEventListener('keydown', onKeyDown, { capture: true })
    window.addEventListener('keyup', onKeyUp, { capture: true })
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true })
      window.removeEventListener('keyup', onKeyUp, { capture: true })
    }
  }, [
    auditionTempo,
    document,
    documentSend,
    notesContext.brainstormTape,
    notesContext.cursor,
    notesContext.pianoMode,
    notesContext.pianoOctaveBase,
    notesContext.toolbarDuration,
    notesSend,
    partId,
    preview,
    role,
    transportSend,
    currentAbsoluteTick,
  ])

  const clearTape = () => {
    takeOriginTickRef.current = null
    clockStartMsRef.current = null
    gestureOffsetRef.current = null
    gestureMidisRef.current = []
    notesSend({ type: 'brainstormTape.clear' })
  }

  const commitTape = () => {
    const curTick = cursorTick(document, partId, notesContext.cursor)
    if (curTick === null) return
    if (notesContext.brainstormTape.gestures.length === 0) {
      notesSend({ type: 'setStatus', message: 'Brainstorm tape is empty.' })
      return
    }
    const previewResult = commitBrainstormTapeOnPart(
      document,
      partId,
      role,
      curTick,
      notesContext.brainstormTape
    )
    if (previewResult.ok === false) {
      notesSend({ type: 'setStatus', message: previewResult.error })
      return
    }
    documentSend({
      type: 'edit',
      input: {
        type: 'commitBrainstormTapeOnPart',
        partId,
        role,
        cursorTick: curTick,
        tape: notesContext.brainstormTape,
      },
    })
    if (previewResult.skippedOffsets.length > 0) {
      const offsets = previewResult.skippedOffsets.join(', ')
      notesSend({
        type: 'setStatus',
        message: `Committed tape; skipped overlapping gestures at offsets ${offsets}.`,
      })
    } else {
      notesSend({ type: 'setStatus', message: 'Committed brainstorm tape.' })
    }
  }

  const tapeGestures = notesContext.brainstormTape.gestures.length
  const tapeSpan = tapeEndOffset(notesContext.brainstormTape)

  return (
    <section className="editor-section">
      <h2>QWERTY piano</h2>
      <div className="editor-row" role="toolbar" aria-label="Piano mode">
        <button
          type="button"
          className={notesContext.pianoMode === 'insert' ? 'tier-chip active' : 'tier-chip'}
          onClick={() => notesSend({ type: 'setPianoMode', mode: 'insert' })}
        >
          Insert
        </button>
        <button
          type="button"
          className={notesContext.pianoMode === 'brainstorm' ? 'tier-chip active' : 'tier-chip'}
          onClick={() => notesSend({ type: 'setPianoMode', mode: 'brainstorm' })}
        >
          Brainstorm
        </button>
        {notesContext.pianoMode === 'brainstorm' ? (
          <>
            <button type="button" className="btn-secondary" onClick={clearTape}>
              Clear tape
            </button>
            <button type="button" className="btn-secondary" onClick={commitTape}>
              Commit
            </button>
          </>
        ) : null}
      </div>
      <p className="staff-hint">
        Base {baseLabel} — [ / ] octave. Letter row (Q–P) plays pitches; focus in a text field types
        normally.
        {notesContext.pianoMode === 'brainstorm'
          ? ` Tape: ${tapeGestures} gesture${tapeGestures === 1 ? '' : 's'}, span ${tapeSpan} sixteenths.`
          : ' Insert writes at the cursor and advances by the toolbar duration.'}
        {notesContext.brainstormTapeFull ? ' Take is full.' : ''}
      </p>
    </section>
  )
}
