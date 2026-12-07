import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import { applyDocumentEdit } from './documentApply'

describe('applyDocumentEdit', () => {
  it('routes assignment updates through the model layer', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }],
      interludes: { a: { lengthBeats: 1, notes: [] }, b: { lengthBeats: 1, notes: [] } },
    })
    const withRow = applyDocumentEdit(doc, {
      type: 'addInterludeAssignment',
      row: { fromTier: 1, toTier: 2, interludeId: 'a' },
    })
    expect(withRow.ok).toBe(true)
    if (!withRow.ok) return
    const id = withRow.document.transitions[0]!.id
    const duplicate = applyDocumentEdit(withRow.document, {
      type: 'addInterludeAssignment',
      row: { fromTier: 1, toTier: 2, interludeId: 'b' },
    })
    expect(duplicate.ok).toBe(false)
    const updated = applyDocumentEdit(withRow.document, {
      type: 'updateInterludeAssignment',
      id,
      patch: { interludeId: 'b' },
    })
    expect(updated.ok).toBe(true)
    const removed = applyDocumentEdit(updated.ok ? updated.document : withRow.document, {
      type: 'removeInterludeAssignment',
      id,
    })
    expect(removed.ok).toBe(true)
  })

  it('exposes every metadata and tier operation', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
    })
    expect(applyDocumentEdit(doc, { type: 'setMetadata', name: 'X' }).ok).toBe(true)
    expect(applyDocumentEdit(doc, { type: 'addTier' }).ok).toBe(true)
    expect(applyDocumentEdit(doc, { type: 'setLoopLengthBars', loopLengthBars: 2 }).ok).toBe(true)
  })
})
