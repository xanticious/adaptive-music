import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import {
  addEndingAssignment,
  addInterludeAssignment,
  removeEndingAssignment,
  removeInterludeAssignment,
  updateEndingAssignment,
  updateInterludeAssignment,
} from './assignmentsEdit'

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

  it('refuses duplicate slots when updating interlude assignments', () => {
    const doc = twoTierDoc()
    const first = addInterludeAssignment(doc, { fromTier: 1, toTier: 2, interludeId: 'a' })
    const second = addInterludeAssignment(first.ok ? first.document : doc, {
      fromTier: 1,
      toTier: 2,
      at: { bar: 2, beat: 1 },
      interludeId: 'b',
    })
    expect(first.ok).toBe(true)
    expect(second.ok).toBe(true)
    if (!first.ok || !second.ok) return
    const id = second.document.transitions[1]!.id
    const fail = updateInterludeAssignment(second.document, id, { at: undefined })
    expect(fail.ok).toBe(false)
  })

  it('refuses invalid interlude assignment updates', () => {
    const doc = twoTierDoc()
    const added = addInterludeAssignment(doc, { fromTier: 1, toTier: 2, interludeId: 'a' })
    expect(added.ok).toBe(true)
    if (!added.ok) return
    const id = added.document.transitions[0]!.id
    expect(updateInterludeAssignment(doc, 'missing', { interludeId: 'b' }).ok).toBe(false)
    expect(updateInterludeAssignment(added.document, id, { fromTier: 2, toTier: 2 }).ok).toBe(false)
    expect(updateInterludeAssignment(added.document, id, { interludeId: 'missing' }).ok).toBe(false)
    expect(removeInterludeAssignment(doc, 'missing').ok).toBe(false)
  })

  it('updates and removes interlude assignments', () => {
    const doc = twoTierDoc()
    const added = addInterludeAssignment(doc, {
      fromTier: 1,
      toTier: 2,
      at: { bar: 1, beat: 1 },
      interludeId: 'a',
    })
    expect(added.ok).toBe(true)
    if (!added.ok) return
    const id = added.document.transitions[0]!.id
    const updated = updateInterludeAssignment(added.document, id, { interludeId: 'b' })
    expect(updated.ok).toBe(true)
    const removed = removeInterludeAssignment(updated.ok ? updated.document : doc, id)
    expect(removed.ok).toBe(true)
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

  it('refuses duplicate slots when updating ending assignments', () => {
    const doc = twoTierDoc()
    const first = addEndingAssignment(doc, { at: { bar: 1, beat: 1 }, endingId: 'hit' })
    const second = addEndingAssignment(first.ok ? first.document : doc, {
      tier: 2,
      at: { bar: 2, beat: 1 },
      endingId: 'hit',
    })
    expect(second.ok).toBe(true)
    if (!second.ok) return
    const id = second.document.endingAssignments[1]!.id
    const fail = updateEndingAssignment(second.document, id, {
      at: { bar: 1, beat: 1 },
      tier: undefined,
    })
    expect(fail.ok).toBe(false)
  })

  it('refuses invalid ending assignment updates', () => {
    const doc = twoTierDoc()
    const added = addEndingAssignment(doc, { at: { bar: 1, beat: 1 }, endingId: 'hit' })
    expect(added.ok).toBe(true)
    if (!added.ok) return
    const id = added.document.endingAssignments[0]!.id
    expect(updateEndingAssignment(doc, 'missing', { endingId: 'hit' }).ok).toBe(false)
    expect(updateEndingAssignment(added.document, id, { endingId: 'missing' }).ok).toBe(false)
    expect(removeEndingAssignment(doc, 'missing').ok).toBe(false)
  })

  it('updates and removes ending assignments', () => {
    const doc = twoTierDoc()
    const added = addEndingAssignment(doc, { tier: 1, at: { bar: 2, beat: 1 }, endingId: 'hit' })
    expect(added.ok).toBe(true)
    if (!added.ok) return
    const id = added.document.endingAssignments[0]!.id
    const updated = updateEndingAssignment(added.document, id, { tier: 2 })
    expect(updated.ok).toBe(true)
    const removed = removeEndingAssignment(updated.ok ? updated.document : doc, id)
    expect(removed.ok).toBe(true)
    if (removed.ok) {
      expect(removed.document.endingAssignments).toHaveLength(0)
    }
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
