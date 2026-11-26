import type { Mood } from './types'
import { degreeToMidi } from './scales'
import { getMoodProfile } from './moodConfig'

export type InstrumentRole =
  | 'melody'
  | 'kick'
  | 'hat'
  | 'snare'
  | 'harmony'
  | 'bass'
  | 'tutti'

export interface ScheduledNote {
  tick: number
  minLayer: number
  role: InstrumentRole
  degree?: number
  octaveOffset?: number
  absoluteMidi?: number
  duration: number
  gain?: number
  interludeOnly?: boolean
}

const TICKS_PER_BAR = 16
const BARS = 8
export const LOOP_TICKS = TICKS_PER_BAR * BARS
export const TICKS_PER_BAR_CONST = TICKS_PER_BAR

function barBeat(bar: number, sixteenth: number): number {
  return (bar - 1) * TICKS_PER_BAR + sixteenth
}

export function buildLoopPattern(mood: Mood): ScheduledNote[] {
  const notes: ScheduledNote[] = []
  const profile = getMoodProfile(mood)
  const excited = mood === 'Major · excited'
  const scary = mood === 'Minor · scary'

  const calmMelody = [
    [2, 4, 2, 1, 0, 1, 2, 4],
    [4, 2, 1, 0, 1, 2, 1, 0],
    [2, 4, 5, 4, 2, 1, 0, 1],
    [0, 1, 2, 4, 2, 1, 0, 0],
  ]
  const excitedMelody = [
    [0, 2, 4, 2, 4, 5, 4, 6],
    [4, 6, 4, 2, 1, 2, 4, 2],
    [2, 4, 5, 6, 5, 4, 2, 4],
    [0, 2, 4, 5, 4, 2, 0, 2],
  ]
  const sadMelody = [
    [0, 1, 0, 2, 1, 0, 1, 0],
    [2, 1, 0, 1, 3, 2, 1, 0],
    [0, 2, 3, 2, 1, 0, 1, 2],
    [3, 2, 1, 0, 1, 0, 1, 0],
  ]
  const scaryMelody = [
    [0, 1, 0, 1, 4, 3, 1, 0],
    [1, 4, 3, 1, 0, 1, 0, 1],
    [0, 1, 3, 4, 3, 1, 0, 1],
    [4, 3, 1, 0, 1, 0, 1, 4],
  ]

  const pick = excited
    ? excitedMelody
    : scary
      ? scaryMelody
      : mood === 'Minor · sad'
        ? sadMelody
        : calmMelody

  pick.forEach((degrees, barIdx) => {
    degrees.forEach((deg, i) => {
      if (profile.melodyDensity < 0.55 && i % 2 === 1) return
      notes.push({
        tick: barBeat(barIdx + 1, i * 2),
        minLayer: 3,
        role: 'melody',
        degree: deg,
        octaveOffset: 1,
        duration: excited ? 0.22 : 0.38,
        gain: excited ? 0.42 : 0.38,
      })
    })
  })

  for (let bar = 1; bar <= BARS; bar++) {
    notes.push({
      tick: barBeat(bar, 0),
      minLayer: 4,
      role: 'kick',
      degree: 0,
      duration: 0.12,
      gain: 0.75,
    })
    notes.push({
      tick: barBeat(bar, 8),
      minLayer: 4,
      role: 'kick',
      degree: 0,
      duration: 0.12,
      gain: excited ? 0.7 : 0.55,
    })
    if (excited || scary) {
      notes.push({
        tick: barBeat(bar, 10),
        minLayer: 4,
        role: 'kick',
        degree: 0,
        duration: 0.1,
        gain: 0.45,
      })
    }
    notes.push({
      tick: barBeat(bar, 4),
      minLayer: 4,
      role: 'hat',
      degree: 0,
      duration: 0.04,
      gain: 0.22,
    })
    notes.push({
      tick: barBeat(bar, 12),
      minLayer: 4,
      role: 'hat',
      degree: 0,
      duration: 0.04,
      gain: 0.22,
    })
  }

  for (let bar = 1; bar <= BARS; bar++) {
    notes.push({
      tick: barBeat(bar, 4),
      minLayer: 5,
      role: 'snare',
      degree: 0,
      duration: 0.08,
      gain: 0.45,
    })
    if (bar % 2 === 0) {
      notes.push({
        tick: barBeat(bar, 14),
        minLayer: 5,
        role: 'snare',
        degree: 0,
        duration: 0.06,
        gain: 0.35,
      })
      notes.push({
        tick: barBeat(bar, 15),
        minLayer: 5,
        role: 'snare',
        degree: 0,
        duration: 0.05,
        gain: 0.3,
      })
    }
    if (excited) {
      for (let s = 2; s < 16; s += 4) {
        notes.push({
          tick: barBeat(bar, s),
          minLayer: 5,
          role: 'hat',
          degree: 0,
          duration: 0.03,
          gain: 0.18,
        })
      }
    }
  }

  profile.progression.forEach((chord, barIdx) => {
    chord.forEach((deg, ci) => {
      notes.push({
        tick: barBeat(barIdx + 1, ci === 0 ? 0 : 8),
        minLayer: 6,
        role: 'harmony',
        degree: deg,
        octaveOffset: 0,
        duration: scary ? 0.55 : 0.85,
        gain: 0.28,
      })
    })
  })

  for (let bar = 1; bar <= BARS; bar++) {
    const rootDeg = profile.progression[(bar - 1) % profile.progression.length]![0]!
    notes.push({
      tick: barBeat(bar, 0),
      minLayer: 7,
      role: 'bass',
      degree: rootDeg,
      octaveOffset: -2,
      duration: 3.6,
      gain: 0.55,
    })
    notes.push({
      tick: barBeat(bar, 8),
      minLayer: 7,
      role: 'bass',
      degree: (rootDeg + 2) % 7,
      octaveOffset: -2,
      duration: 1.8,
      gain: 0.45,
    })
    notes.push({
      tick: barBeat(bar, 0),
      minLayer: 7,
      role: 'harmony',
      degree: rootDeg,
      octaveOffset: -1,
      duration: 3.8,
      gain: 0.22,
    })
  }

  for (let bar = 1; bar <= BARS; bar++) {
    if (bar === 4 || bar === 8) {
      notes.push({
        tick: barBeat(bar, 0),
        minLayer: 8,
        role: 'tutti',
        degree: 0,
        octaveOffset: 0,
        duration: 0.4,
        gain: 0.6,
      })
      notes.push({
        tick: barBeat(bar, 8),
        minLayer: 8,
        role: 'tutti',
        degree: 4,
        octaveOffset: 0,
        duration: 0.35,
        gain: 0.5,
      })
    }
  }

  return notes
}

export function resolveNotePitch(mood: Mood, note: ScheduledNote): number {
  if (note.absoluteMidi !== undefined) return note.absoluteMidi
  return degreeToMidi(mood, note.degree ?? 0, note.octaveOffset ?? 0)
}