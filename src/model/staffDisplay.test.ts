import { describe, expect, it } from 'vitest'
import { accidentalForMidi, clefForNotes, medianMidi, rolesForPreview } from './staffDisplay'
import type { Note } from './types'

const note = (role: Note['role'], midi: number): Note => ({
  bar: 1,
  beat: 1,
  sixteenth: 0,
  role,
  midi,
  duration: 4,
})

describe('staffDisplay', () => {
  it('orders preview roles melody harmony bass first', () => {
    const roles = rolesForPreview([
      note('kick', 36),
      note('bass', 40),
      note('harmony', 60),
      note('melody', 72),
    ])
    expect(roles.slice(0, 3)).toEqual(['melody', 'harmony', 'bass'])
    expect(roles).toContain('kick')
  })

  it('chooses bass clef from median midi', () => {
    expect(clefForNotes([note('melody', 48), note('melody', 52)])).toBe('bass')
    expect(clefForNotes([note('melody', 72)])).toBe('treble')
  })

  it('marks non-diatonic pitches with accidentals', () => {
    expect(accidentalForMidi('C Major', 61)).toBe('♯')
    expect(accidentalForMidi('C Major', 60)).toBeNull()
  })

  it('median midi', () => {
    expect(medianMidi([note('melody', 60), note('melody', 64)])).toBe(62)
  })
})
