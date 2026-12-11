import { describe, expect, it } from 'vitest'
import { keyboardLayoutForBase, keyboardCanvasWidth } from './qwertyPianoLayout'

describe('qwertyPianoLayout', () => {
  it('lays out mapped keys with positive width', () => {
    const layout = keyboardLayoutForBase(60)
    expect(layout.length).toBeGreaterThan(10)
    expect(keyboardCanvasWidth(layout)).toBeGreaterThan(100)
    const midis = new Set(layout.map((k) => k.midi))
    expect(midis.size).toBe(layout.length)
  })
})
