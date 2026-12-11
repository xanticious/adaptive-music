//@ backend dafny
import type { ScoreVoice } from '../audio/patterns'
import { notesOverlap } from './notes'
import { noteStartTick } from './timing'
import { parsePartRef, partContainerTicks, readPartNotes, writePartNotes } from './partResolve'
import { positionFromTick } from './partNotesEdit'
import type { Note, SongDocument } from './types'

export type PianoMode = 'brainstorm' | 'insert'

export type TapeGesture = {
  offsetTick: number
  duration: number
  midis: number[]
}

export type BrainstormTape = {
  gestures: TapeGesture[]
}

export const PIANO_OCTAVE_BASE_DEFAULT = 60
export const PIANO_MAX_KEY_OFFSET = 16

const QWERTY_OFFSETS: Record<string, number> = {
  q: 0,
  '2': 1,
  w: 2,
  '3': 3,
  e: 4,
  r: 5,
  '5': 6,
  t: 7,
  '6': 8,
  y: 9,
  '7': 10,
  u: 11,
  i: 12,
  '9': 13,
  o: 14,
  '0': 15,
  p: 16,
}

export function qwertyKeyOffset(key: string): number | null {
  const lower = key.length === 1 ? key.toLowerCase() : key
  const offset = QWERTY_OFFSETS[lower]
  return offset === undefined ? null : offset
}

export function isQwertyPianoKey(key: string): boolean {
  return qwertyKeyOffset(key) !== null
}

export function qwertyPianoKeyId(key: string): string | null {
  if (qwertyKeyOffset(key) === null) return null
  return key.length === 1 ? key.toLowerCase() : key
}

export function clampPianoOctaveBase(base: number): number {
  if (base < 0) return 0
  const maxBase = 127 - PIANO_MAX_KEY_OFFSET
  if (base > maxBase) return maxBase
  return base
}

export function shiftPianoOctaveBase(base: number, deltaSemitones: number): number {
  return clampPianoOctaveBase(base + deltaSemitones)
}

export function pianoMidiForQwertyKey(key: string, octaveBase: number): number | null {
  const offset = qwertyKeyOffset(key)
  if (offset === null) return null
  const midi = octaveBase + offset
  if (midi < 0 || midi > 127) return null
  return midi
}

export function emptyBrainstormTape(): BrainstormTape {
  return { gestures: [] }
}

export function tapeEndOffset(tape: BrainstormTape): number {
  let end = 0
  for (const g of tape.gestures) {
    const gestureEnd = g.offsetTick + g.duration
    if (gestureEnd > end) end = gestureEnd
  }
  return end
}

export function tapeFitsAtCursor(
  tape: BrainstormTape,
  cursorTick: number,
  containerTicks: number
): boolean {
  return cursorTick + tapeEndOffset(tape) <= containerTicks
}

export type AppendTapeResult =
  { ok: true; tape: BrainstormTape } | { ok: false; tape: BrainstormTape; reason: 'full' }

export function appendTapeGesture(
  tape: BrainstormTape,
  gesture: TapeGesture,
  cursorTick: number,
  containerTicks: number
): AppendTapeResult {
  const end = gesture.offsetTick + gesture.duration
  if (cursorTick + end > containerTicks) {
    return { ok: false, tape, reason: 'full' }
  }
  const duration = gesture.duration < 1 ? 1 : gesture.duration
  const midis = [...gesture.midis].sort((a, b) => a - b)
  return {
    ok: true,
    tape: { gestures: [...tape.gestures, { ...gesture, duration, midis }] },
  }
}

function gestureNotes(
  role: ScoreVoice,
  startTick: number,
  duration: number,
  midis: number[],
  timeSignature: string,
  containerTicks: number
): Note[] | null {
  const pos = positionFromTick(startTick, timeSignature, containerTicks)
  if (!pos) return null
  const dur = duration < 1 ? 1 : duration
  const notes: Note[] = []
  for (const midi of midis) {
    notes.push({ ...pos, role, midi, duration: dur })
  }
  return notes
}

function notesConflictSameRole(a: Note, b: Note, timeSignature: string): boolean {
  if (a.role !== b.role) return false
  if (a.bar === b.bar && a.beat === b.beat && a.sixteenth === b.sixteenth && a.midi !== b.midi) {
    return false
  }
  return notesOverlap(a, b, timeSignature)
}

function gestureWouldOverlap(
  role: ScoreVoice,
  startTick: number,
  duration: number,
  midis: number[],
  existing: Note[],
  timeSignature: string,
  containerTicks: number
): boolean {
  const probes = gestureNotes(role, startTick, duration, midis, timeSignature, containerTicks)
  if (!probes) return true
  for (const probe of probes) {
    for (const other of existing) {
      if (notesConflictSameRole(probe, other, timeSignature)) return true
    }
  }
  return false
}

export type MergeTapeOntoNotesResult = {
  notes: Note[]
  skippedOffsets: number[]
}

export type CommitTapeResult =
  | { ok: true; document: SongDocument; skippedOffsets: number[] }
  | { ok: false; document: SongDocument; error: string }

export function notesInPartBounds(
  notes: Note[],
  containerTicks: number,
  timeSignature: string
): boolean {
  for (const n of notes) {
    const start = noteStartTick(n, timeSignature)
    if (start < 0 || start + n.duration > containerTicks) return false
  }
  return true
}

export function roleNotesOverlapFree(
  notes: Note[],
  role: ScoreVoice,
  timeSignature: string
): boolean {
  const roleNotes = notes.filter((n) => n.role === role)
  for (let i = 0; i < roleNotes.length; i++) {
    for (let j = i + 1; j < roleNotes.length; j++) {
      if (notesOverlap(roleNotes[i]!, roleNotes[j]!, timeSignature)) return false
    }
  }
  return true
}

export function mergeTapeGesturesOntoNotes(
  notes: Note[],
  role: ScoreVoice,
  cursorTick: number,
  tape: BrainstormTape,
  timeSignature: string,
  containerTicks: number
): MergeTapeOntoNotesResult {
  let working = [...notes]
  const skippedOffsets: number[] = []

  for (const gesture of tape.gestures) {
    const startTick = cursorTick + gesture.offsetTick
    if (
      gestureWouldOverlap(
        role,
        startTick,
        gesture.duration,
        gesture.midis,
        working,
        timeSignature,
        containerTicks
      )
    ) {
      skippedOffsets.push(gesture.offsetTick)
      continue
    }
    const added = gestureNotes(
      role,
      startTick,
      gesture.duration,
      gesture.midis,
      timeSignature,
      containerTicks
    )
    if (!added) {
      skippedOffsets.push(gesture.offsetTick)
      continue
    }
    working = [...working, ...added]
  }

  return { notes: working, skippedOffsets }
}

export function commitBrainstormTapeOnPart(
  doc: SongDocument,
  partId: string,
  role: ScoreVoice,
  cursorTick: number,
  tape: BrainstormTape
): CommitTapeResult {
  const ref = parsePartRef(partId)
  if (!ref) return { ok: false, document: doc, error: 'Invalid part' }
  const notes = readPartNotes(doc, ref)
  if (!notes) return { ok: false, document: doc, error: 'Invalid part' }
  const containerTicks = partContainerTicks(doc, ref)
  if (containerTicks === null) return { ok: false, document: doc, error: 'Invalid part' }
  if (cursorTick < 0 || cursorTick > containerTicks) {
    return { ok: false, document: doc, error: 'Invalid cursor' }
  }
  if (!tapeFitsAtCursor(tape, cursorTick, containerTicks)) {
    return { ok: false, document: doc, error: 'Tape past end of part' }
  }

  const merged = mergeTapeGesturesOntoNotes(
    notes,
    role,
    cursorTick,
    tape,
    doc.timeSignature,
    containerTicks
  )

  const written = writePartNotes(doc, ref, merged.notes)
  if (!written) return { ok: false, document: doc, error: 'Invalid part' }
  return { ok: true, document: written, skippedOffsets: merged.skippedOffsets }
}
