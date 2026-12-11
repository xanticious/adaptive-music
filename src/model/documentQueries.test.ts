import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import {
  clipLengthChangeNeedsConfirm,
  documentHasAnyNotes,
  endingAssignmentPlayLabel,
  endingClipUsageCount,
  interludeClipUsageCount,
  loopLengthChangeNeedsConfirm,
  partEditingRoles,
  partExists,
  partLabel,
  tierEditingRoles,
} from './documentQueries'

describe('documentQueries', () => {
  it('detects notes across tiers and clips', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [{ bar: 1, beat: 1, role: 'melody', midi: 60, duration: 1 }] }],
    })
    expect(documentHasAnyNotes(doc)).toBe(true)
  })

  it('lists tier roles from mix and notes only', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [
        {
          mix: { melody: 0.5, bass: 0.4 },
          notes: [{ bar: 1, beat: 1, role: 'harmony', midi: 60, duration: 1 }],
        },
      ],
    })
    expect(tierEditingRoles(doc, 0)).toEqual(['bass', 'melody', 'harmony'])
    expect(partEditingRoles(doc, 'tier:1')).toEqual(['bass', 'melody', 'harmony'])
    const emptyClipDoc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
      interludes: { fill: { lengthBeats: 1, notes: [] } },
    })
    expect(partEditingRoles(emptyClipDoc, 'interlude:fill')).toEqual([])
  })

  it('counts clip usage and resolves part labels', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ name: 'Melody tier', notes: [] }, { notes: [] }],
      interludes: { a: { lengthBeats: 1, notes: [] } },
      transitions: [{ from: 1, to: 2, interlude: 'a' }],
    })
    expect(interludeClipUsageCount(doc, 'default')).toBeGreaterThanOrEqual(1)
    expect(partLabel(doc, 'tier:1')).toBe('Melody tier')
    expect(endingClipUsageCount(doc, doc.endingFallback)).toBe(1)
    expect(partExists(doc, 'tier:1')).toBe(true)
    expect(partLabel(doc, 'interlude:a')).toBeTruthy()
  })

  it('detects destructive length changes', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [{ bar: 4, beat: 1, role: 'melody', midi: 60, duration: 1 }] }],
      interludes: {
        clip: {
          lengthBeats: 4,
          notes: [{ bar: 4, beat: 1, role: 'melody', midi: 60, duration: 1 }],
        },
      },
    })
    expect(loopLengthChangeNeedsConfirm(doc, 2)).toBe(true)
    expect(clipLengthChangeNeedsConfirm(doc, 'interludes', 'clip', 2)).toBe(true)
    const tier = doc.tiers[0]
    if (!tier) throw new Error('missing tier')
    expect(documentHasAnyNotes({ ...doc, tiers: [{ ...tier, notes: [] }] })).toBe(true)
  })

  it('formats ending assignment play labels', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }, { notes: [] }],
      endings: { hit: { name: 'Orchestra Hit', lengthBeats: 2, notes: [] } },
      endingAssignments: [{ tier: 3, at: '3.3', ending: 'hit' }],
    })
    const row = doc.endingAssignments[0]
    if (!row) throw new Error('missing assignment')
    expect(endingAssignmentPlayLabel(doc, row.id)).toBe('Tier 3 at 3.3 · Orchestra Hit')
  })
})
