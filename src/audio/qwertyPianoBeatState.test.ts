import { describe, expect, it } from 'vitest'
import { beatPlaybackTransition } from './qwertyPianoBeatState'

describe('qwertyPianoBeatState', () => {
  it('starts engaged keys even if released before the beat', () => {
    const { nextPlaying, start, stop } = beatPlaybackTransition(
      new Set(),
      new Set(),
      new Set(['w']),
      new Set(['w'])
    )
    expect(stop).toEqual([])
    expect(start).toEqual(['w'])
    expect(nextPlaying).toEqual(new Set(['w']))
  })

  it('stops after a full beat when only released is set', () => {
    const { nextPlaying, start, stop } = beatPlaybackTransition(
      new Set(['w']),
      new Set(),
      new Set(['w']),
      new Set()
    )
    expect(start).toEqual([])
    expect(stop).toEqual(['w'])
    expect(nextPlaying).toEqual(new Set())
  })

  it('keeps sounding while held and does not restart', () => {
    const { nextPlaying, start, stop } = beatPlaybackTransition(
      new Set(['w', 'e']),
      new Set(['w', 'e']),
      new Set(),
      new Set()
    )
    expect(nextPlaying).toEqual(new Set(['w', 'e']))
    expect(start).toEqual([])
    expect(stop).toEqual([])
  })

  it('adds newly held keys without restarting existing ones', () => {
    const { nextPlaying, start, stop } = beatPlaybackTransition(
      new Set(['w']),
      new Set(['w', 'e']),
      new Set(),
      new Set(['e'])
    )
    expect(stop).toEqual([])
    expect(start).toEqual(['e'])
    expect(nextPlaying).toEqual(new Set(['w', 'e']))
  })
})
