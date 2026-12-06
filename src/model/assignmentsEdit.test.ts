import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import { addInterludeAssignment } from './assignmentsEdit'

describe('addInterludeAssignment', () => {
  it('returns the same document reference when duplicate slot is refused', () => {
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
    if (!fail.ok) {
      expect(fail.document).toBe(doc)
    }
  })
})