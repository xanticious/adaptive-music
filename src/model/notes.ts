import type { InstrumentRole } from '../audio/patterns'
import { noteStartTick, tierContainerTicks } from './timing'
import type { EditResult, Note, SongDocument, Tier } from './types'

export function notesShareStart(notes: Note[]): { bar: number; beat: number; sixteenth: number } | null {
  if (notes.length === 0) return null
  const first = notes[0]!
  for (const n of notes) {
    if (n.bar !== first.bar || n.beat !== first.beat || n.sixteenth !== first.sixteenth) return null
  }
  return { bar: first.bar, beat: first.beat, sixteenth: first.sixteenth }
}

export function chordGroupAt(
  tier: Tier,
  role: InstrumentRole,
  at: { bar: number; beat: number; sixteenth: number }
): Note[] {
  return tier.notes.filter(
    (n) =>
      n.role === role &&
      n.bar === at.bar &&
      n.beat === at.beat &&
      n.sixteenth === at.sixteenth
  )
}

export function notesOverlap(a: Note, b: Note, timeSignature: string): boolean {
  if (a.role !== b.role) return false
  const aStart = noteStartTick(a, timeSignature)
  const bStart = noteStartTick(b, timeSignature)
  const aEnd = aStart + a.duration
  const bEnd = bStart + b.duration
  return aStart < bEnd && bStart < aEnd
}

function replaceTierNotes(tier: Tier, notes: Note[]): Tier {
  return { ...tier, notes }
}

function updateTier(doc: SongDocument, tierIndex: number, tier: Tier): SongDocument {
  const tiers = [...doc.tiers]
  tiers[tierIndex] = tier
  return { ...doc, tiers }
}

export function resizeNotesOnTier(
  doc: SongDocument,
  tierIndex: number,
  selection: Note[],
  deltaDuration: number
): EditResult {
  if (selection.length === 0) return { ok: false, document: doc, error: 'Nothing selected' }
  const role = selection[0]!.role
  const start = notesShareStart(selection)
  if (!start) return { ok: false, document: doc, error: 'Chord members must share a start' }
  const duration0 = selection[0]!.duration
  if (!selection.every((n) => n.duration === duration0)) {
    return { ok: false, document: doc, error: 'Chord members must share duration' }
  }
  const newDuration = duration0 + deltaDuration
  if (newDuration < 1) return { ok: false, document: doc, error: 'Duration too short' }

  const tier = doc.tiers[tierIndex]
  if (!tier) return { ok: false, document: doc, error: 'Invalid tier' }
  const group = chordGroupAt(tier, role, start)
  const groupSet = new Set(group.map((n) => noteKey(n)))

  const containerTicks = tierContainerTicks(doc.timeSignature, doc.loopLengthBars)
  const startTick = noteStartTick(start, doc.timeSignature)
  if (startTick + newDuration > containerTicks) {
    return { ok: false, document: doc, error: 'Past end of loop' }
  }

  const resized = group.map((n) => ({ ...n, duration: newDuration }))
  for (const n of resized) {
    for (const other of tier.notes) {
      if (groupSet.has(noteKey(other))) continue
      if (notesOverlap(n, other, doc.timeSignature)) {
        return { ok: false, document: doc, error: 'Would overlap' }
      }
    }
  }

  const nextNotes = tier.notes.map((n) => {
    if (!groupSet.has(noteKey(n))) return n
    return { ...n, duration: newDuration }
  })
  return { ok: true, document: updateTier(doc, tierIndex, replaceTierNotes(tier, nextNotes)) }
}

function noteKey(n: Note): string {
  return `${n.role}@${n.bar}.${n.beat}.${n.sixteenth}:${n.midi}`
}

export function deleteNotesOnTier(doc: SongDocument, tierIndex: number, selection: Note[]): EditResult {
  if (selection.length === 0) return { ok: false, document: doc, error: 'Nothing selected' }
  const tier = doc.tiers[tierIndex]
  if (!tier) return { ok: false, document: doc, error: 'Invalid tier' }
  const remove = new Set(selection.map((n) => noteKey(n)))
  const nextNotes = tier.notes.filter((n) => !remove.has(noteKey(n)))
  return { ok: true, document: updateTier(doc, tierIndex, replaceTierNotes(tier, nextNotes)) }
}