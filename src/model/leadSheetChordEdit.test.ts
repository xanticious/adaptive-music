import { describe, expect, it } from 'vitest'
import {
  computeVoicingMidis,
  defaultChordDraft,
  parseChordTextInput,
  patchLeadSheetChordDraft,
  rootPcFromDraft,
  shiftDraftMidi,
  symbolPreviewFromDraft,
} from './leadSheetChordEdit'

describe('leadSheetChordEdit', () => {
  it('parses typed symbols', () => {
    expect(parseChordTextInput('Am')).toMatchObject({ letter: 'A', quality: 'minor' })
    expect(parseChordTextInput('F#maj7')).toMatchObject({
      letter: 'F',
      accidental: 'sharp',
      quality: 'maj7',
    })
    expect(parseChordTextInput('G/B')).toMatchObject({ letter: 'G', overPc: 11 })
  })

  it('builds a close major triad voicing', () => {
    const draft = defaultChordDraft(0)
    const midis = computeVoicingMidis(draft)
    expect(midis.length).toBe(3)
    expect(rootPcFromDraft(draft)).toBe(0)
  })

  it('shifts a note by octave', () => {
    const draft = { ...defaultChordDraft(0), midis: [60, 64, 67], selectedMidi: 60 }
    const next = shiftDraftMidi(draft, 60, 1)
    expect(next.midis).toContain(72)
  })

  it('updates symbol when quality changes', () => {
    const draft = defaultChordDraft(0)
    const next = patchLeadSheetChordDraft('C Major', draft, { quality: 'minor' })
    expect(symbolPreviewFromDraft('C Major', next)).toContain('Cm')
  })
})
