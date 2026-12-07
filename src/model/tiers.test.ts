import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import {
  addRoleToTier,
  addTier,
  removeRoleFromTier,
  removeTier,
  setTierMixValue,
  updateTier,
} from './tiers'

describe('updateTier', () => {
  it('updates tier fields and mix values', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
    })
    const updated = updateTier(doc, 0, { name: 'Main', items: ['Piano'] })
    expect(updated.ok).toBe(true)
    const withRole = addRoleToTier(doc, 0, 'melody')
    expect(withRole.ok).toBe(true)
    if (withRole.ok) {
      expect(withRole.document.tiers[0]!.mix.melody).toBeDefined()
    }
    const mix = setTierMixValue(doc, 0, 'melody', 0.25)
    expect(mix.ok).toBe(true)
    expect(updateTier(doc, 9, { name: 'X' }).ok).toBe(false)
    expect(addRoleToTier(doc, 9, 'melody').ok).toBe(false)
  })
})

describe('addTier', () => {
  it('appends an empty tier with the next label', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
    })
    const added = addTier(doc)
    expect(added.ok).toBe(true)
    if (added.ok) {
      expect(added.document.tiers).toHaveLength(2)
      expect(added.document.tiers[1]!.name).toBe('Tier 2')
    }
  })
})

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

  it('keeps any-tier ending rows when a tier is removed', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }],
      endingAssignments: [{ at: '1.1', ending: 'default-ending' }],
      endings: { 'default-ending': { lengthBeats: 2, notes: [] } },
      endingFallback: 'default-ending',
    })
    const removed = removeTier(doc, 1)
    expect(removed.ok).toBe(true)
    if (removed.ok) {
      expect(removed.document.endingAssignments[0]!.tier).toBeUndefined()
    }
  })

  it('clears ending tier numbers when that tier is removed', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }],
      endingAssignments: [{ tier: 2, at: '1.1', ending: 'default-ending' }],
      endings: { 'default-ending': { lengthBeats: 2, notes: [] } },
      endingFallback: 'default-ending',
    })
    const removed = removeTier(doc, 1)
    expect(removed.ok).toBe(true)
    if (removed.ok) {
      expect(removed.document.endingAssignments[0]!.tier).toBeUndefined()
    }
  })

  it('drops transitions that referenced the removed tier', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }],
      interludes: { default: { lengthBeats: 1, notes: [] } },
      transitions: [{ from: 1, to: 2, interlude: 'default' }],
    })
    const removed = removeTier(doc, 0)
    expect(removed.ok).toBe(true)
    if (removed.ok) {
      expect(removed.document.transitions).toHaveLength(0)
    }
  })

  it('refuses to remove the only tier', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
    })
    expect(removeTier(doc, 0).ok).toBe(false)
  })

  it('rewrites from-tier defaults and ending assignments', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }, { notes: [] }],
      interludeDefaults: { song: 'default', byFromTier: { 2: 'leave', 3: 'other' } },
      interludes: {
        default: { lengthBeats: 1, notes: [] },
        leave: { lengthBeats: 1, notes: [] },
        other: { lengthBeats: 1, notes: [] },
      },
      endingAssignments: [{ tier: 3, at: '1.1', ending: 'default-ending' }],
      endings: { 'default-ending': { lengthBeats: 2, notes: [] } },
      endingFallback: 'default-ending',
    })
    const removed = removeTier(doc, 0)
    expect(removed.ok).toBe(true)
    if (removed.ok) {
      expect(removed.document.interludeDefaults.byFromTier[1]).toBe('leave')
      expect(removed.document.interludeDefaults.byFromTier[2]).toBe('other')
      expect(removed.document.endingAssignments[0]!.tier).toBe(2)
    }
  })
})

describe('removeRoleFromTier', () => {
  it('refuses invalid tier indices', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
    })
    expect(removeRoleFromTier(doc, 5, 'melody').ok).toBe(false)
  })

  it('drops mix entries when the role has no notes', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [], mix: { melody: 0.5 } }],
    })
    const removed = removeRoleFromTier(doc, 0, 'melody')
    expect(removed.ok).toBe(true)
    if (removed.ok) {
      expect(removed.document.tiers[0]!.mix.melody).toBeUndefined()
    }
  })

  it('removes notes and mix when the role is in use', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [
        {
          notes: [{ bar: 1, beat: 1, role: 'melody', midi: 60, duration: 4 }],
          mix: { melody: 0.5, kick: 0.3 },
        },
      ],
    })
    const removed = removeRoleFromTier(doc, 0, 'melody')
    expect(removed.ok).toBe(true)
    if (removed.ok) {
      expect(removed.document.tiers[0]!.notes).toHaveLength(0)
      expect(removed.document.tiers[0]!.mix.melody).toBeUndefined()
      expect(removed.document.tiers[0]!.mix.kick).toBe(0.3)
    }
  })
})
