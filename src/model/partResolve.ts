import type { ClipId, Note, SongDocument } from './types'
import { clipContainerTicks, tierContainerTicks } from './timing'

export type PartRef =
  | { kind: 'tier'; tierIndex: number }
  | { kind: 'interlude'; clipId: ClipId }
  | { kind: 'ending'; clipId: ClipId }

export function parsePartRef(partId: string): PartRef | null {
  if (partId.startsWith('tier:')) {
    const n = Number(partId.slice('tier:'.length))
    if (!Number.isInteger(n) || n < 1) return null
    return { kind: 'tier', tierIndex: n - 1 }
  }
  if (partId.startsWith('interlude:')) {
    const clipId = partId.slice('interlude:'.length)
    if (!clipId) return null
    return { kind: 'interlude', clipId }
  }
  if (partId.startsWith('ending:')) {
    const clipId = partId.slice('ending:'.length)
    if (!clipId) return null
    return { kind: 'ending', clipId }
  }
  return null
}

export function partRefTierNumber(ref: PartRef): number | null {
  if (ref.kind === 'tier') return ref.tierIndex + 1
  return null
}

export function partContainerTicks(doc: SongDocument, ref: PartRef): number | null {
  if (ref.kind === 'tier') {
    if (!doc.tiers[ref.tierIndex]) return null
    return tierContainerTicks(doc.timeSignature, doc.loopLengthBars)
  }
  const library = ref.kind === 'interlude' ? doc.interludes : doc.endings
  const clip = library[ref.clipId]
  if (!clip) return null
  return clipContainerTicks(doc.timeSignature, clip.lengthBeats)
}

export function readPartNotes(doc: SongDocument, ref: PartRef): Note[] | null {
  if (ref.kind === 'tier') {
    return doc.tiers[ref.tierIndex]?.notes ?? null
  }
  const library = ref.kind === 'interlude' ? doc.interludes : doc.endings
  return library[ref.clipId]?.notes ?? null
}

export function writePartNotes(
  doc: SongDocument,
  ref: PartRef,
  notes: Note[]
): SongDocument | null {
  if (ref.kind === 'tier') {
    const tier = doc.tiers[ref.tierIndex]
    if (!tier) return null
    const tiers = [...doc.tiers]
    tiers[ref.tierIndex] = { ...tier, notes }
    return { ...doc, tiers }
  }
  if (ref.kind === 'interlude') {
    const clip = doc.interludes[ref.clipId]
    if (!clip) return null
    return { ...doc, interludes: { ...doc.interludes, [ref.clipId]: { ...clip, notes } } }
  }
  const clip = doc.endings[ref.clipId]
  if (!clip) return null
  return { ...doc, endings: { ...doc.endings, [ref.clipId]: { ...clip, notes } } }
}
