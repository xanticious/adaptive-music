import { describe, expect, it } from 'vitest'
import { quantGridSeconds, quantizedNoteDurationSec } from './qwertyPianoQuant'

describe('qwertyPianoQuant', () => {
  it('uses quarter note as one beat at tempo', () => {
    expect(quantGridSeconds(60, 'quarter')).toBe(1)
    expect(quantGridSeconds(60, 'sixteenth')).toBeCloseTo(0.25)
    expect(quantGridSeconds(120, 'quarter')).toBe(0.5)
  })

  it('extends release to the next grid line', () => {
    const grid = 0.25
    const note = quantizedNoteDurationSec(0.1, 0.15, grid)
    expect(note.startSec).toBe(0)
    expect(note.durationSec).toBe(0.25)

    const longer = quantizedNoteDurationSec(0.1, 0.55, grid)
    expect(longer.startSec).toBe(0)
    expect(longer.durationSec).toBeCloseTo(0.75)
  })
})
