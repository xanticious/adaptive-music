import { parseKey } from '../audio/scales'
import { clampMidi } from './notes'

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11] as const
const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10] as const

function diatonicPitchClasses(mode: 'major' | 'minor'): readonly number[] {
  return mode === 'minor' ? MINOR_STEPS : MAJOR_STEPS
}

function diatonicPitchesNear(keyLabel: string, midi: number): number[] {
  const key = parseKey(keyLabel)
  const steps = diatonicPitchClasses(key.mode)
  const root = key.rootMidi % 12
  const centerOctave = Math.floor(midi / 12)
  const unique = new Set<number>()
  for (let o = centerOctave - 2; o <= centerOctave + 2; o++) {
    const octaveBase = o * 12
    for (const step of steps) {
      const pc = (root + step) % 12
      const pitch = octaveBase + pc
      if (pitch >= 0 && pitch <= 127) unique.add(pitch)
    }
  }
  return [...unique].sort((a, b) => a - b)
}

export function diatonicStepMidi(keyLabel: string, midi: number, direction: -1 | 1): number {
  const pitches = diatonicPitchesNear(keyLabel, midi)
  let anchor = 0
  for (let i = 0; i < pitches.length; i++) {
    if (pitches[i]! <= midi) anchor = i
  }
  const next = anchor + direction
  if (next < 0) return clampMidi(pitches[0]!)
  if (next >= pitches.length) return clampMidi(pitches[pitches.length - 1]!)
  return clampMidi(pitches[next]!)
}

export function chromaticStepMidi(midi: number, direction: -1 | 1): number {
  return clampMidi(midi + direction)
}

export function nearestDiatonicMidi(keyLabel: string, midi: number): number {
  const pitches = diatonicPitchesNear(keyLabel, midi)
  if (pitches.length === 0) return clampMidi(midi)
  let best = pitches[0]!
  let bestDist = Math.abs(midi - best)
  for (const p of pitches) {
    const dist = Math.abs(midi - p)
    if (dist < bestDist) {
      best = p
      bestDist = dist
    }
  }
  return clampMidi(best)
}

export function isDiatonicInKey(keyLabel: string, midi: number): boolean {
  const pitches = diatonicPitchesNear(keyLabel, midi)
  return pitches.some((p) => p === clampMidi(midi))
}
