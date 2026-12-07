import { describe, expect, it } from 'vitest'
import { endingAuditionSeekAt, formatEndingAuditionStatus } from './endingAudition'

describe('endingAuditionSeekAt', () => {
  it('starts one bar earlier at the same beat', () => {
    expect(endingAuditionSeekAt({ bar: 3, beat: 3 }, 3)).toEqual({ tier: 3, bar: 2, beat: 3 })
  })

  it('stays at bar 1 beat 1 when the assignment is in bar 1', () => {
    expect(endingAuditionSeekAt({ bar: 1, beat: 1 }, 2)).toEqual({ tier: 2, bar: 1, beat: 1 })
  })
})

describe('formatEndingAuditionStatus', () => {
  it('matches the song editor status line shape', () => {
    expect(
      formatEndingAuditionStatus({
        tier: 3,
        fromBar: 2,
        at: { bar: 3, beat: 3 },
        clipName: 'Orchestra Hit',
      })
    ).toBe('Tier 3 · from measure 2 · ending at 3.3 · Orchestra Hit')
  })
})
