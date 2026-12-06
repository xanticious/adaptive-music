import { describe, expect, it } from 'vitest'
import { endingSlotTaken, interludeSlotTaken } from './assignmentsSlot'

describe('interludeSlotTaken', () => {
  it('detects duplicate any-beat slot', () => {
    const rows = [{ fromTier: 1, toTier: 2, interludeId: 'a' }]
    expect(interludeSlotTaken(rows, { fromTier: 1, toTier: 2 })).toBe(true)
    expect(interludeSlotTaken(rows, { fromTier: 1, toTier: 3 })).toBe(false)
  })

  it('treats beat-specific slots separately', () => {
    const rows = [{ fromTier: 1, toTier: 2, at: { bar: 4, beat: 1 } }]
    expect(interludeSlotTaken(rows, { fromTier: 1, toTier: 2, at: { bar: 4, beat: 1 } })).toBe(
      true
    )
    expect(interludeSlotTaken(rows, { fromTier: 1, toTier: 2 })).toBe(false)
  })
})

describe('endingSlotTaken', () => {
  it('detects duplicate tier and position', () => {
    const rows = [{ tier: 2, at: { bar: 3, beat: 3 }, endingId: 'x' }]
    expect(endingSlotTaken(rows, { tier: 2, at: { bar: 3, beat: 3 } })).toBe(true)
    expect(endingSlotTaken(rows, { at: { bar: 3, beat: 3 } })).toBe(false)
  })
})