import { describe, expect, it } from 'vitest'
import { clampMidi, durationAtLeastOne, notesOverlap } from './notes'

describe('clampMidi', () => {
  it('clamps to 0..127', () => {
    expect(clampMidi(-5)).toBe(0)
    expect(clampMidi(200)).toBe(127)
    expect(clampMidi(64.4)).toBe(64)
  })
})

describe('durationAtLeastOne', () => {
  it('never returns below 1', () => {
    expect(durationAtLeastOne(0)).toBe(1)
    expect(durationAtLeastOne(4)).toBe(4)
  })
})

describe('notesOverlap', () => {
  it('returns false for different roles', () => {
    const a = { bar: 1, beat: 1, sixteenth: 0, duration: 4, role: 'a', midi: 60 }
    const b = { bar: 1, beat: 1, sixteenth: 0, duration: 4, role: 'b', midi: 60 }
    expect(notesOverlap(a, b, '4/4')).toBe(false)
  })
})