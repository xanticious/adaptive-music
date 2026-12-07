import { describe, expect, it } from 'vitest'
import {
  clampMidi,
  durationAtLeastOne,
  noteStartTickForSpan,
  notesOverlap,
  notesShareStart,
} from './notes'

const span = (overrides: Partial<Parameters<typeof notesOverlap>[0]> = {}) => ({
  bar: 1,
  beat: 1,
  sixteenth: 0,
  duration: 4,
  role: 'melody',
  midi: 60,
  ...overrides,
})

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

describe('notesShareStart', () => {
  it('returns null when starts differ or the set is empty', () => {
    expect(notesShareStart([])).toBeNull()
    expect(notesShareStart([span(), span({ beat: 2 })])).toBeNull()
    expect(notesShareStart([span(), span({ midi: 64 })])).toEqual({
      bar: 1,
      beat: 1,
      sixteenth: 0,
    })
  })
})

describe('notesOverlap', () => {
  it('returns false for different roles', () => {
    expect(notesOverlap(span(), span({ role: 'bass' }), '4/4')).toBe(false)
  })

  it('detects overlapping spans on the same role', () => {
    expect(notesOverlap(span({ duration: 8 }), span({ beat: 2, duration: 4 }), '4/4')).toBe(true)
    expect(notesOverlap(span({ duration: 4 }), span({ beat: 2, duration: 4 }), '4/4')).toBe(false)
  })
})

describe('noteStartTickForSpan', () => {
  it('delegates to song timing', () => {
    expect(noteStartTickForSpan(span(), '4/4')).toBe(0)
    expect(noteStartTickForSpan(span({ bar: 2, beat: 1 }), '4/4')).toBe(16)
  })
})
