import { barBeatToTick, ticksPerBar } from '../audio/songTiming'

export interface SpanNote {
  bar: number
  beat: number
  sixteenth: number
  duration: number
  role: string
  midi: number
}

function startTick(note: SpanNote, timeSignature: string): number {
  const barTicks = ticksPerBar(timeSignature)
  return barBeatToTick(note.bar, note.beat, note.sixteenth, barTicks)
}

export function noteStartTickForSpan(note: SpanNote, timeSignature: string): number {
  return startTick(note, timeSignature)
}

export function notesShareStart(
  notes: SpanNote[]
): { bar: number; beat: number; sixteenth: number } | null {
  if (notes.length === 0) return null
  const first = notes[0]!
  for (const n of notes) {
    if (n.bar !== first.bar || n.beat !== first.beat || n.sixteenth !== first.sixteenth) return null
  }
  return { bar: first.bar, beat: first.beat, sixteenth: first.sixteenth }
}

export function notesOverlap(a: SpanNote, b: SpanNote, timeSignature: string): boolean {
  if (a.role !== b.role) return false
  const aStart = startTick(a, timeSignature)
  const bStart = startTick(b, timeSignature)
  const aEnd = aStart + a.duration
  const bEnd = bStart + b.duration
  return aStart < bEnd && bStart < aEnd
}

/** LemmaScript/Dafny: see `ClampMidiInRange` in `proofs/src/model/notes.dfy`. */
export function clampMidi(midi: number): number {
  const rounded = Math.round(midi)
  if (rounded < 0) return 0
  if (rounded > 127) return 127
  return rounded
}

/** LemmaScript/Dafny: see `DurationAtLeastOneOk` in `proofs/src/model/notes.dfy`. */
export function durationAtLeastOne(duration: number): number {
  if (duration < 1) return 1
  return duration
}