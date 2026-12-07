import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import {
  clipLengthChangeNeedsConfirm,
  documentHasAnyNotes,
  endingClipUsageCount,
  interludeClipUsageCount,
  loopLengthChangeNeedsConfirm,
  partExists,
  partLabel,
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
    expect(documentHasAnyNotes({ ...doc, tiers: [{ notes: [] }] })).toBe(true)
  })
})
