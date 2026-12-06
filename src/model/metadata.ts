import { beatsPerBar, clipContainerTicks, tierContainerTicks } from './timing'
import { tierNotesAfterMeterWipe, trimNotesInContainer } from './metadataTrim'
import type { EditResult, Note, SongDocument } from './types'

function wipeAllNotes(doc: SongDocument): SongDocument {
  const interludes = { ...doc.interludes }
  for (const id of Object.keys(interludes)) {
    interludes[id] = { ...interludes[id]!, notes: [] }
  }
  const endings = { ...doc.endings }
  for (const id of Object.keys(endings)) {
    endings[id] = { ...endings[id]!, notes: [] }
  }
  return {
    ...doc,
    tiers: doc.tiers.map((tier) => ({ ...tier, notes: tierNotesAfterMeterWipe(tier.notes) })),
    interludes,
    endings,
  }
}

export function setTimeSignature(doc: SongDocument, timeSignature: string): EditResult {
  const hasNotes =
    doc.tiers.some((t) => t.notes.length > 0) ||
    Object.values(doc.interludes).some((c) => c.notes.length > 0) ||
    Object.values(doc.endings).some((c) => c.notes.length > 0)

  let next: SongDocument = { ...doc, timeSignature }
  if (hasNotes) {
    next = wipeAllNotes(next)
  }
  const maxBeat = beatsPerBar(timeSignature)
  next = {
    ...next,
    transitions: next.transitions.filter((row) => !row.at || row.at.beat <= maxBeat),
    endingAssignments: next.endingAssignments.filter((row) => row.at.beat <= maxBeat),
  }
  return { ok: true, document: next }
}

export function setLoopLengthBars(doc: SongDocument, loopLengthBars: number): EditResult {
  const bars = Math.max(1, Math.round(loopLengthBars))
  const containerTicks = tierContainerTicks(doc.timeSignature, bars)
  const tiers = []
  for (const tier of doc.tiers) {
    tiers.push({
      ...tier,
      notes: trimNotesInContainer(tier.notes, containerTicks, doc.timeSignature),
    })
  }
  return { ok: true, document: { ...doc, loopLengthBars: bars, tiers } }
}

export function trimClipNotes(notes: Note[], timeSignature: string, lengthBeats: number): Note[] {
  const containerTicks = clipContainerTicks(timeSignature, lengthBeats)
  return trimNotesInContainer(notes, containerTicks, timeSignature)
}

export { trimNotesInContainer } from './metadataTrim'