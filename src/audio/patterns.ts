import type { Mood } from './types'
import { degreeToMidi } from './scales'

export type InstrumentRole =
  | 'bed'
  | 'melody'
  | 'timpani'
  | 'cymbal'
  | 'harmony'
  | 'strings'
  | 'brass'

export interface ScheduledNote {
  /** Sixteenth-note index within the 8-bar loop (32 sixteenths per bar × 8 bars). */
  tick: number
  minLayer: number
  role: InstrumentRole
  /** Scale degree for mood-aware pitch */
  degree: number
  octaveOffset?: number
  duration: number
  gain?: number
}

const TICKS_PER_BAR = 16
const BARS = 8
export const LOOP_TICKS = TICKS_PER_BAR * BARS

function barBeat(bar: number, sixteenth: number): number {
  return (bar - 1) * TICKS_PER_BAR + sixteenth
}

/** Procedural orchestral sketch — replace or extend with MIDI layers later. */
export function buildLoopPattern(_mood: Mood): ScheduledNote[] {
  const notes: ScheduledNote[] = []

  // Layer 1: sustained bed (whole-bar pulses)
  for (let bar = 1; bar <= BARS; bar++) {
    notes.push({
      tick: barBeat(bar, 0),
      minLayer: 1,
      role: 'bed',
      degree: 0,
      octaveOffset: -1,
      duration: 3.8,
      gain: 0.35,
    })
    notes.push({
      tick: barBeat(bar, 0),
      minLayer: 1,
      role: 'bed',
      degree: 2,
      octaveOffset: -1,
      duration: 3.8,
      gain: 0.28,
    })
  }

  // Layer 2: lyrical flute-ish line
  const melody = [
    [1, 0, 4, 2, 4, 5, 4, 2],
    [1, 0, 2, 4, 2, 1, 0, 2],
    [1, 2, 4, 5, 6, 5, 4, 2],
    [1, 0, 1, 2, 0, 4, 2, 0],
  ]
  melody.forEach((degrees, barIdx) => {
    degrees.forEach((deg, i) => {
      notes.push({
        tick: barBeat(barIdx + 1, i * 2),
        minLayer: 2,
        role: 'melody',
        degree: deg,
        octaveOffset: 1,
        duration: 0.45,
        gain: 0.55,
      })
    })
  })

  // Layer 3: sparse timpani on 1 and 3
  for (let bar = 1; bar <= BARS; bar++) {
    notes.push({
      tick: barBeat(bar, 0),
      minLayer: 3,
      role: 'timpani',
      degree: 0,
      octaveOffset: -2,
      duration: 0.35,
      gain: 0.7,
    })
    if (bar % 2 === 1) {
      notes.push({
        tick: barBeat(bar, 8),
        minLayer: 3,
        role: 'timpani',
        degree: 0,
        octaveOffset: -2,
        duration: 0.3,
        gain: 0.55,
      })
    }
  }

  // Layer 4: cymbal swell + extra timpani fills
  for (let bar = 2; bar <= BARS; bar += 2) {
    notes.push({
      tick: barBeat(bar, 0),
      minLayer: 4,
      role: 'cymbal',
      degree: 0,
      duration: 2.5,
      gain: 0.25,
    })
  }
  for (let bar = 1; bar <= BARS; bar++) {
    notes.push({
      tick: barBeat(bar, 14),
      minLayer: 4,
      role: 'timpani',
      degree: 0,
      octaveOffset: -2,
      duration: 0.2,
      gain: 0.4,
    })
  }

  // Layer 5: horn harmony pads (chord roots)
  const harmonyBars = [1, 3, 5, 7]
  const chords = [
    [0, 2, 4],
    [4, 6, 1],
    [5, 0, 2],
    [2, 4, 6],
  ]
  harmonyBars.forEach((bar, ci) => {
    chords[ci]!.forEach((deg) => {
      notes.push({
        tick: barBeat(bar, 0),
        minLayer: 5,
        role: 'harmony',
        degree: deg,
        octaveOffset: 0,
        duration: 3.5,
        gain: 0.32,
      })
    })
  })

  // Layer 6: richer string harmony + countermelody fragments
  for (let bar = 1; bar <= BARS; bar++) {
    notes.push({
      tick: barBeat(bar, 0),
      minLayer: 6,
      role: 'strings',
      degree: 4,
      octaveOffset: 0,
      duration: 3.6,
      gain: 0.38,
    })
    notes.push({
      tick: barBeat(bar, 8),
      minLayer: 6,
      role: 'strings',
      degree: 2,
      octaveOffset: 1,
      duration: 0.5,
      gain: 0.42,
    })
  }

  // Layer 7: brass accents + tutti hits
  for (let bar = 1; bar <= BARS; bar++) {
    if (bar === 5 || bar === 8) {
      notes.push({
        tick: barBeat(bar, 0),
        minLayer: 7,
        role: 'brass',
        degree: 0,
        octaveOffset: 0,
        duration: 1.2,
        gain: 0.5,
      })
      notes.push({
        tick: barBeat(bar, 0),
        minLayer: 7,
        role: 'brass',
        degree: 2,
        octaveOffset: 0,
        duration: 1.2,
        gain: 0.45,
      })
      notes.push({
        tick: barBeat(bar, 8),
        minLayer: 7,
        role: 'cymbal',
        degree: 0,
        duration: 1.5,
        gain: 0.35,
      })
    }
  }

  return notes
}

export function resolveNotePitch(
  mood: Mood,
  note: ScheduledNote
): number {
  return degreeToMidi(mood, note.degree, note.octaveOffset ?? 0)
}