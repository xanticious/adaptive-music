import type { Mood } from './types'
import { degreeToMidi } from './scales'
import type { ScheduledNote } from './patterns'

const TICKS_PER_BAR = 16

function tick(bar: number, sixteenth: number): number {
  return (bar - 1) * TICKS_PER_BAR + sixteenth
}

/** One-bar bridge toward the queued mood — scalar run + suspended swell. */
export function buildInterludePattern(from: Mood, to: Mood): ScheduledNote[] {
  const notes: ScheduledNote[] = []
  const fromRoot = degreeToMidi(from, 0, -1)
  const toRoot = degreeToMidi(to, 0, -1)
  const mid = Math.round((fromRoot + toRoot) / 2)

  for (let i = 0; i < 8; i++) {
    const midi = i < 4 ? fromRoot + i : mid + (i - 4)
    notes.push({
      tick: i * 2,
      minLayer: 0,
      role: 'melody',
      absoluteMidi: midi,
      duration: 0.35,
      gain: 0.35,
      interludeOnly: true,
    })
  }

  notes.push({
    tick: tick(1, 0),
    minLayer: 0,
    role: 'harmony',
    absoluteMidi: mid,
    duration: 3.5,
    gain: 0.2,
    interludeOnly: true,
  })
  notes.push({
    tick: tick(1, 8),
    minLayer: 0,
    role: 'melody',
    absoluteMidi: toRoot,
    duration: 1.2,
    gain: 0.45,
    interludeOnly: true,
  })
  notes.push({
    tick: tick(1, 12),
    minLayer: 0,
    role: 'tutti',
    absoluteMidi: toRoot,
    duration: 0.25,
    gain: 0.55,
    interludeOnly: true,
  })

  return notes
}