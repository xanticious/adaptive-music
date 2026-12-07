import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import { addEndingAssignment, addInterludeAssignment } from './assignmentsEdit'

function twoTierDoc() {
  return importSong({
    name: 'A',
    key: 'C Major',
    timeSignature: '4/4',
    loopLengthBars: 4,
    tiers: [{ notes: [] }, { notes: [] }],
    interludes: { a: { lengthBeats: 1, notes: [] }, b: { lengthBeats: 1, notes: [] } },
    endings: { hit: { lengthBeats: 2, notes: [] } },
    endingAssignments: [],
  })
}

describe('addInterludeAssignment', () => {
  it('returns the same document reference when duplicate slot is refused', () => {
    const doc = twoTierDoc()
    doc.transitions = [
      {
        id: 'x',
        fromTier: 1,
        toTier: 2,
        interludeId: 'a',
      },
    ]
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

  it('refuses when origin and target are the same tier', () => {
    const doc = twoTierDoc()
    const fail = addInterludeAssignment(doc, {
      fromTier: 2,
      toTier: 2,
      interludeId: 'a',
    })
    expect(fail.ok).toBe(false)
  })

  it('refuses unknown interlude clips', () => {
    const doc = twoTierDoc()
    const fail = addInterludeAssignment(doc, {
      fromTier: 1,
      toTier: 2,
      interludeId: 'missing',
    })
    expect(fail.ok).toBe(false)
  })

  it('appends a transition when the slot is free', () => {
    const doc = twoTierDoc()
    const ok = addInterludeAssignment(doc, {
      fromTier: 1,
      toTier: 2,
      at: { bar: 4, beat: 1 },
      interludeId: 'b',
    })
    expect(ok.ok).toBe(true)
    if (ok.ok) {
      expect(ok.document.transitions).toHaveLength(1)
      expect(ok.document.transitions[0]!.interludeId).toBe('b')
      expect(ok.document.transitions[0]!.at).toEqual({ bar: 4, beat: 1 })
    }
  })
})

describe('addEndingAssignment', () => {
  it('refuses duplicate ending slots', () => {
    const doc = twoTierDoc()
    doc.endingAssignments = [{ id: 'e1', at: { bar: 3, beat: 3 }, endingId: 'hit' }]
    const fail = addEndingAssignment(doc, {
      at: { bar: 3, beat: 3 },
      endingId: 'hit',
    })
    expect(fail.ok).toBe(false)
  })

  it('refuses unknown ending clips', () => {
    const doc = twoTierDoc()
    const fail = addEndingAssignment(doc, {
      at: { bar: 1, beat: 1 },
      endingId: 'nope',
    })
    expect(fail.ok).toBe(false)
  })

  it('appends tier-specific ending assignments', () => {
    const doc = twoTierDoc()
    const ok = addEndingAssignment(doc, {
      tier: 2,
      at: { bar: 4, beat: 1 },
      endingId: 'hit',
    })
    expect(ok.ok).toBe(true)
    if (ok.ok) {
      expect(ok.document.endingAssignments).toHaveLength(1)
      expect(ok.document.endingAssignments[0]!.tier).toBe(2)
    }
  })
})
