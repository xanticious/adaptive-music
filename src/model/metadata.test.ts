import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import {
  noteStartsBeforeContainer,
  tierNotesAfterMeterWipe,
  trimNotesInContainer,
} from './metadata'
import { setLoopLengthBars, setTimeSignature } from './metadataEdit'
import { resizeNotesOnTier } from './notesEdit'

describe('metadata container helpers', () => {
  it('noteStartsBeforeContainer compares against container ticks', () => {
    const inside = { bar: 1, beat: 1, sixteenth: 0, duration: 4 }
    const outside = { bar: 2, beat: 1, sixteenth: 0, duration: 4 }
    expect(noteStartsBeforeContainer(inside, 16, '4/4')).toBe(true)
    expect(noteStartsBeforeContainer(outside, 16, '4/4')).toBe(false)
  })

  it('tierNotesAfterMeterWipe removes every note', () => {
    expect(tierNotesAfterMeterWipe([{ bar: 1, beat: 1, sixteenth: 0, duration: 4 }])).toEqual([])
  })

  it('trimNotesInContainer keeps, truncates, or drops notes', () => {
    const keep = [{ bar: 1, beat: 1, sixteenth: 0, duration: 4 }]
    expect(trimNotesInContainer(keep, 16, '4/4')).toEqual(keep)

    const truncate = [{ bar: 1, beat: 1, sixteenth: 0, duration: 20 }]
    const shortened = trimNotesInContainer(truncate, 16, '4/4')
    expect(shortened).toHaveLength(1)
    expect(shortened[0]!.duration).toBe(16)

    const drop = [{ bar: 2, beat: 1, sixteenth: 0, duration: 4 }]
    expect(trimNotesInContainer(drop, 16, '4/4')).toHaveLength(0)

    const zeroLength = [{ bar: 1, beat: 1, sixteenth: 0, duration: 1 }]
    expect(trimNotesInContainer(zeroLength, 0, '4/4')).toHaveLength(0)
  })
})

describe('setTimeSignature', () => {
  it('wipes notes when meter changes', () => {
    const doc = importSong({
      name: 'M',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [
        { notes: [{ bar: 1, beat: 1, sixteenth: 0, role: 'melody', midi: 60, duration: 4 }] },
      ],
    })
    const result = setTimeSignature(doc, '3/4')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.document.tiers[0]!.notes).toHaveLength(0)
      expect(result.document.timeSignature).toBe('3/4')
      expect(result.document.tiers.length).toBe(doc.tiers.length)
    }
  })
})

describe('setLoopLengthBars', () => {
  it('drops notes that start past the new end', () => {
    const doc = importSong({
      name: 'L',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 8,
      tiers: [
        {
          notes: [
            { bar: 1, beat: 1, sixteenth: 0, role: 'melody', midi: 60, duration: 4 },
            { bar: 8, beat: 1, sixteenth: 0, role: 'melody', midi: 62, duration: 4 },
            { bar: 9, beat: 1, sixteenth: 0, role: 'melody', midi: 64, duration: 4 },
          ],
        },
      ],
    })
    const result = setLoopLengthBars(doc, 4)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.document.tiers[0]!.notes).toHaveLength(1)
      expect(result.document.tiers[0]!.notes[0]!.midi).toBe(60)
    }
  })
})

describe('chord resize', () => {
  it('refuses overlaps', () => {
    const doc = importSong({
      name: 'C',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 2,
      tiers: [
        {
          notes: [
            { bar: 1, beat: 1, sixteenth: 0, role: 'melody', midi: 60, duration: 8 },
            { bar: 1, beat: 1, sixteenth: 0, role: 'melody', midi: 64, duration: 8 },
            { bar: 1, beat: 2, sixteenth: 0, role: 'melody', midi: 62, duration: 4 },
          ],
        },
      ],
    })
    const tier = doc.tiers[0]!
    const chord = tier.notes.filter((n) => n.midi === 60 || n.midi === 64)
    const fail = resizeNotesOnTier(doc, 0, chord, 4)
    expect(fail.ok).toBe(false)
    expect(fail.document).toBe(doc)
  })

  it('resizes every chord member together', () => {
    const doc = importSong({
      name: 'C',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 2,
      tiers: [
        {
          notes: [
            { bar: 1, beat: 1, sixteenth: 0, role: 'melody', midi: 60, duration: 4 },
            { bar: 1, beat: 1, sixteenth: 0, role: 'melody', midi: 64, duration: 4 },
          ],
        },
      ],
    })
    const tier = doc.tiers[0]!
    const chord = [...tier.notes]
    const ok = resizeNotesOnTier(doc, 0, chord, 2)
    expect(ok.ok).toBe(true)
    if (ok.ok) {
      expect(ok.document.tiers[0]!.notes.every((n) => n.duration === 6)).toBe(true)
    }
  })
})
