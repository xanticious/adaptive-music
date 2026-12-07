import type { EditResult, SongDocument } from './types'

export function setMetadata(
  doc: SongDocument,
  patch: { name?: string; description?: string; key?: string }
): EditResult {
  const next: SongDocument = {
    ...doc,
    name: patch.name !== undefined ? patch.name : doc.name,
    description: patch.description !== undefined ? patch.description : doc.description,
    key: patch.key !== undefined ? patch.key : doc.key,
  }
  return { ok: true, document: next }
}
