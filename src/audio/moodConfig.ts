import type { Mood } from './types'

export type ScaleKind = 'major' | 'minor' | 'scary'

export interface MoodProfile {
  energy: number
  padBrightness: number
  melodyDensity: number
  /** Chord roots as scale degrees, one per bar in the loop */
  progression: number[][]
}

const PROFILES: Record<Mood, MoodProfile> = {
  'Major · calm': {
    energy: 0.35,
    padBrightness: 0.4,
    melodyDensity: 0.5,
    progression: [
      [0, 2, 4],
      [0, 2, 4],
      [5, 7, 2],
      [0, 2, 4],
      [4, 6, 1],
      [0, 2, 4],
      [5, 7, 2],
      [0, 2, 4],
    ],
  },
  'Major · excited': {
    energy: 0.85,
    padBrightness: 0.65,
    melodyDensity: 1,
    progression: [
      [0, 2, 4],
      [4, 6, 1],
      [0, 2, 4],
      [5, 0, 2],
      [3, 5, 0],
      [4, 6, 1],
      [0, 2, 4],
      [5, 7, 2],
    ],
  },
  'Minor · sad': {
    energy: 0.3,
    padBrightness: 0.35,
    melodyDensity: 0.45,
    progression: [
      [0, 2, 4],
      [0, 2, 4],
      [3, 5, 0],
      [0, 2, 4],
      [4, 6, 1],
      [3, 5, 0],
      [0, 2, 4],
      [0, 2, 4],
    ],
  },
  'Minor · scary': {
    energy: 0.7,
    padBrightness: 0.55,
    melodyDensity: 0.65,
    progression: [
      [0, 1, 4],
      [0, 1, 4],
      [3, 5, 1],
      [0, 1, 4],
      [1, 4, 6],
      [0, 1, 4],
      [4, 6, 1],
      [0, 1, 4],
    ],
  },
}

export function moodScaleType(mood: Mood): ScaleKind {
  if (mood.startsWith('Major')) return 'major'
  if (mood === 'Minor · scary') return 'scary'
  return 'minor'
}

export function getMoodProfile(mood: Mood): MoodProfile {
  return PROFILES[mood]
}