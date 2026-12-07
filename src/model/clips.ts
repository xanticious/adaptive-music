import { trimClipNotes } from './metadataEdit'
import { uniqueClipId } from './ids'
import type { Clip, ClipId, EditResult, SongDocument } from './types'

function clipIds(doc: SongDocument): Set<string> {
  return new Set(Object.keys(doc.interludes).concat(Object.keys(doc.endings)))
}

export function addInterludeClip(doc: SongDocument, name: string, lengthBeats: number): EditResult {
  const ids = clipIds(doc)
  const id = uniqueClipId(name, ids)
  const clip: Clip = { id, name, lengthBeats: Math.max(1, lengthBeats), notes: [] }
  return {
    ok: true,
    document: {
      ...doc,
      interludes: { ...doc.interludes, [id]: clip },
    },
  }
}

export function renameClip(
  doc: SongDocument,
  library: 'interludes' | 'endings',
  clipId: ClipId,
  name: string
): EditResult {
  const clip = doc[library][clipId]
  if (!clip) return { ok: false, document: doc, error: 'Unknown clip' }
  const next = { ...doc[library], [clipId]: { ...clip, name } }
  if (library === 'interludes') return { ok: true, document: { ...doc, interludes: next } }
  return { ok: true, document: { ...doc, endings: next } }
}

export function setClipLength(
  doc: SongDocument,
  library: 'interludes' | 'endings',
  clipId: ClipId,
  lengthBeats: number
): EditResult {
  const clip = doc[library][clipId]
  if (!clip) return { ok: false, document: doc, error: 'Unknown clip' }
  const beats = Math.max(1, lengthBeats)
  const notes = trimClipNotes(clip.notes, doc.timeSignature, beats)
  const next = { ...doc[library], [clipId]: { ...clip, lengthBeats: beats, notes } }
  if (library === 'interludes') return { ok: true, document: { ...doc, interludes: next } }
  return { ok: true, document: { ...doc, endings: next } }
}

export function addEndingClip(doc: SongDocument, name: string, lengthBeats: number): EditResult {
  const ids = clipIds(doc)
  const id = uniqueClipId(name, ids)
  const clip: Clip = { id, name, lengthBeats: Math.max(1, lengthBeats), notes: [] }
  return {
    ok: true,
    document: {
      ...doc,
      endings: { ...doc.endings, [id]: clip },
    },
  }
}

export function setInterludeDefaults(
  doc: SongDocument,
  patch: {
    song?: ClipId
    fromTier?: { tier: number; clipId: ClipId | null }
  }
): EditResult {
  let interludeDefaults = {
    ...doc.interludeDefaults,
    byFromTier: { ...doc.interludeDefaults.byFromTier },
  }
  if (patch.song !== undefined) {
    if (!doc.interludes[patch.song]) {
      return { ok: false, document: doc, error: 'Unknown interlude clip' }
    }
    interludeDefaults = { ...interludeDefaults, song: patch.song }
  }
  if (patch.fromTier !== undefined) {
    const { tier, clipId } = patch.fromTier
    if (tier < 1 || tier > doc.tiers.length) {
      return { ok: false, document: doc, error: 'Invalid tier' }
    }
    if (clipId === null) {
      const { [tier]: _removed, ...rest } = interludeDefaults.byFromTier
      interludeDefaults = { ...interludeDefaults, byFromTier: rest }
    } else {
      if (!doc.interludes[clipId]) {
        return { ok: false, document: doc, error: 'Unknown interlude clip' }
      }
      interludeDefaults = {
        ...interludeDefaults,
        byFromTier: { ...interludeDefaults.byFromTier, [tier]: clipId },
      }
    }
  }
  return { ok: true, document: { ...doc, interludeDefaults } }
}

export function duplicateEndingClip(doc: SongDocument, clipId: ClipId): EditResult {
  const source = doc.endings[clipId]
  if (!source) return { ok: false, document: doc, error: 'Unknown clip' }
  const ids = clipIds(doc)
  const id = uniqueClipId(`${source.name} copy`, ids)
  const copy: Clip = {
    id,
    name: `${source.name} copy`,
    lengthBeats: source.lengthBeats,
    notes: source.notes.map((n) => ({ ...n })),
  }
  return {
    ok: true,
    document: { ...doc, endings: { ...doc.endings, [id]: copy } },
  }
}

export function removeInterludeClip(
  doc: SongDocument,
  clipId: ClipId,
  purgeReferences: boolean
): EditResult {
  const clip = doc.interludes[clipId]
  if (!clip) return { ok: false, document: doc, error: 'Unknown clip' }
  if (doc.interludeDefaults.song === clipId) {
    return { ok: false, document: doc, error: 'Cannot remove the song default interlude' }
  }
  const referenced =
    doc.transitions.some((row) => row.interludeId === clipId) ||
    Object.values(doc.interludeDefaults.byFromTier).some((id) => id === clipId)
  if (referenced && !purgeReferences) {
    return { ok: false, document: doc, error: 'Clip is still referenced' }
  }
  const { [clipId]: _removed, ...interludes } = doc.interludes
  const transitions = doc.transitions.filter((row) => row.interludeId !== clipId)
  const byFromTier: Record<number, ClipId> = {}
  for (const [k, v] of Object.entries(doc.interludeDefaults.byFromTier)) {
    if (v !== clipId) byFromTier[Number(k)] = v
  }
  return {
    ok: true,
    document: {
      ...doc,
      interludes,
      transitions,
      interludeDefaults: { ...doc.interludeDefaults, byFromTier },
    },
  }
}

export function removeEndingClip(
  doc: SongDocument,
  clipId: ClipId,
  purgeReferences: boolean
): EditResult {
  const clip = doc.endings[clipId]
  if (!clip) return { ok: false, document: doc, error: 'Unknown clip' }
  if (doc.endingFallback === clipId) {
    return { ok: false, document: doc, error: 'Cannot remove the ending fallback clip' }
  }
  const referenced = doc.endingAssignments.some((row) => row.endingId === clipId)
  if (referenced && !purgeReferences) {
    return { ok: false, document: doc, error: 'Clip is still referenced' }
  }
  const { [clipId]: _removed, ...endings } = doc.endings
  const endingAssignments = doc.endingAssignments.filter((row) => row.endingId !== clipId)
  return { ok: true, document: { ...doc, endings, endingAssignments } }
}

export function duplicateInterludeClip(doc: SongDocument, clipId: ClipId): EditResult {
  const source = doc.interludes[clipId]
  if (!source) return { ok: false, document: doc, error: 'Unknown clip' }
  const ids = clipIds(doc)
  const id = uniqueClipId(`${source.name} copy`, ids)
  const copy: Clip = {
    id,
    name: `${source.name} copy`,
    lengthBeats: source.lengthBeats,
    notes: source.notes.map((n) => ({ ...n })),
  }
  return {
    ok: true,
    document: { ...doc, interludes: { ...doc.interludes, [id]: copy } },
  }
}
