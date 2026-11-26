import type { Mood } from './types'
import { moodScaleType } from './moodConfig'

const INTERVALS = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  scary: [0, 1, 3, 5, 7, 8, 11], // Phrygian + raised 7 for tension
} as const

const ROOT_MIDI = 57 // A3 — game-friendly center

export function degreeToMidi(mood: Mood, degree: number, octaveOffset = 0): number {
  const kind = moodScaleType(mood)
  const intervals = INTERVALS[kind]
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
