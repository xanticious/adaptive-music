import type { Mood } from './types'

/** Scale degrees (semitone offsets from tonic) for one octave + recurrence. */
const MOOD_INTERVALS: Record<Mood, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  'natural minor': [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  'harmonic minor': [0, 2, 3, 5, 7, 8, 11],
}

/** MIDI note numbers for a key center (default orchestral-friendly D minor / F major area). */
const ROOT_MIDI = 50 // D3

export function degreeToMidi(mood: Mood, degree: number, octaveOffset = 0): number {
  const intervals = MOOD_INTERVALS[mood]
  const wrap = ((degree % 7) + 7) % 7
  const octaves = Math.floor(degree / 7) + octaveOffset
  return ROOT_MIDI + intervals[wrap]! + octaves * 12
}

export function midiToNoteName(midi: number): string {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
  const name = names[midi % 12]!
  const octave = Math.floor(midi / 12) - 1
  return `${name}${octave}`
}