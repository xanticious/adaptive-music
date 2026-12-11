import { describe, expect, it } from 'vitest'
import { sharedAdaptiveEngine } from './engineHost'

describe('engineHost', () => {
  it('exposes one shared engine', () => {
    expect(sharedAdaptiveEngine.isAudioInitialized).toBe(false)
  })
})
