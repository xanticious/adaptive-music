import { describe, expect, it } from 'vitest'
import { nextGridBoundary } from './qwertyPianoBeatClock'

describe('qwertyPianoBeatClock', () => {
  it('finds the next grid line after phase origin', () => {
    expect(nextGridBoundary(0.1, 0.25, 0)).toBe(0.25)
    expect(nextGridBoundary(0.25, 0.25, 0)).toBe(0.5)
    expect(nextGridBoundary(0.26, 0.25, 0)).toBe(0.5)
  })
})
