import type { InstrumentRole } from '../audio/patterns'
import { notesOverlap as coreOverlap, notesShareStart } from './notesCore'
import { noteStartTick, tierContainerTicks } from './timing'
import type { EditResult, Note, SongDocument, Tier } from './types'

export { notesShareStart } from './notesCore'
export type { SpanNote } from './notesCore'

export function chordGroupAt(
  tier: Tier,
  role: InstrumentRole,
  at: { bar: number; beat: number; sixteenth: number }
): Note[] {
  const group: Note[] = []
  for (const n of tier.notes) {
    if (
      n.role === role &&
      n.bar === at.bar &&
      n.beat === at.beat &&
      n.sixteenth === at.sixteenth
    ) {
      group.push(n)
    }
  }
  return group
}

export function notesOverlap(a: Note, b: Note, timeSignature: string): boolean {
  return coreOverlap(a, b, timeSignature)
}

function replaceTierNotes(tier: Tier, notes: Note[]): Tier {
  return { ...tier, notes }
}

function updateTier(doc: SongDocument, tierIndex: number, tier: Tier): SongDocument {
  const tiers = [...doc.tiers]
  tiers[tierIndex] = tier
  return { ...doc, tiers }
}

function noteKey(n: Note): string {
  return `${n.role}@${n.bar}.${n.beat}.${n.sixteenth}:${n.midi}`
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
  let sameDuration = true
  for (const n of selection) {
    if (n.duration !== duration0) sameDuration = false
  }
  if (!sameDuration) {
    return { ok: false, document: doc, error: 'Chord members must share duration' }
  }
  const newDuration = duration0 + deltaDuration
  if (newDuration < 1) return { ok: false, document: doc, error: 'Duration too short' }

  const tier = doc.tiers[tierIndex]
  if (!tier) return { ok: false, document: doc, error: 'Invalid tier' }
  const group = chordGroupAt(tier, role, start)
  const groupSet = new Set<string>()
  for (const n of group) groupSet.add(noteKey(n))

  const containerTicks = tierContainerTicks(doc.timeSignature, doc.loopLengthBars)
  const startTick = noteStartTick(start, doc.timeSignature)
  if (startTick + newDuration > containerTicks) {
    return { ok: false, document: doc, error: 'Past end of loop' }
  }

  for (const n of group) {
    const probe = { ...n, duration: newDuration }
    for (const other of tier.notes) {
      if (groupSet.has(noteKey(other))) continue
      if (notesOverlap(probe, other, doc.timeSignature)) {
        return { ok: false, document: doc, error: 'Would overlap' }
      }
    }
  }

  const nextNotes: Note[] = []
  for (const n of tier.notes) {
    if (!groupSet.has(noteKey(n))) nextNotes.push(n)
    else nextNotes.push({ ...n, duration: newDuration })
  }
  return { ok: true, document: updateTier(doc, tierIndex, replaceTierNotes(tier, nextNotes)) }
}

export function deleteNotesOnTier(doc: SongDocument, tierIndex: number, selection: Note[]): EditResult {
  if (selection.length === 0) return { ok: false, document: doc, error: 'Nothing selected' }
  const tier = doc.tiers[tierIndex]
  if (!tier) return { ok: false, document: doc, error: 'Invalid tier' }
  const remove = new Set(selection.map((n) => noteKey(n)))
  const nextNotes = tier.notes.filter((n) => !remove.has(noteKey(n)))
  return { ok: true, document: updateTier(doc, tierIndex, replaceTierNotes(tier, nextNotes)) }
}