import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import { setLoopLengthBars, setTimeSignature } from './metadataEdit'
import { resizeNotesOnTier } from './notesEdit'

describe('setTimeSignature', () => {
  it('wipes notes when meter changes', () => {
    const doc = importSong({
      name: 'M',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [{ bar: 1, beat: 1, sixteenth: 0, role: 'melody', midi: 60, duration: 4 }] }],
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