import { trimClipNotes } from './metadataEdit'
import { uniqueClipId } from './ids'
import type { Clip, ClipId, EditResult, SongDocument } from './types'

function clipIds(doc: SongDocument): Set<string> {
  return new Set(Object.keys(doc.interludes).concat(Object.keys(doc.endings)))
}

export function addInterludeClip(
  doc: SongDocument,
  name: string,
  lengthBeats: number
): EditResult {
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