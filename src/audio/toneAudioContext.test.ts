import { describe, expect, it } from 'vitest'
import { isUsableAudioContext } from './toneAudioContext'

describe('toneAudioContext', () => {
  it('rejects Tone dummy rawContext placeholder', () => {
    expect(isUsableAudioContext({})).toBe(false)
  })

  it('rejects wrapper objects that are not native instances', () => {
    const ctx = {
      state: 'running',
      audioWorklet: {},
      resume: () => Promise.resolve(),
      close: () => Promise.resolve(),
    }
    expect(isUsableAudioContext(ctx)).toBe(false)
  })
})
