import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import { addInterludeAssignment } from './assignmentsEdit'
import { removeTier } from './tiers'

describe('removeTier', () => {
  it('renumbers transitions after tier 2 is removed', () => {
    let doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }, { notes: [] }],
      interludes: { default: { lengthBeats: 1, notes: [] } },
      transitions: [{ from: 1, to: 3, interlude: 'default' }],
    })
    const removed = removeTier(doc, 1)
    expect(removed.ok).toBe(true)
    if (removed.ok) {
      doc = removed.document
      expect(doc.tiers).toHaveLength(2)
      expect(doc.transitions[0]!.toTier).toBe(2)
    }
  })
})

describe('addInterludeAssignment', () => {
  it('refuses duplicate slot', () => {
    const doc = importSong({
      name: 'A',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }],
      interludes: { a: { lengthBeats: 1, notes: [] }, b: { lengthBeats: 1, notes: [] } },
      transitions: [{ from: 1, to: 2, interlude: 'a' }],
    })
    const fail = addInterludeAssignment(doc, {
      fromTier: 1,
      toTier: 2,
      interludeId: 'b',
    })
    expect(fail.ok).toBe(false)
    expect(fail.document).toBe(doc)
  })
})