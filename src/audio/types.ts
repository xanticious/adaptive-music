export const MOODS = [
  'major',
  'natural minor',
  'dorian',
  'phrygian',
  'lydian',
  'mixolydian',
  'harmonic minor',
] as const

export type Mood = (typeof MOODS)[number]

export const LAYER_LABELS = [
  '0 — silence',
  '1 — ambient bed',
  '2 — melody',
  '3 — basic percussion',
  '4 — percussion + fills',
  '5 — simple harmony',
  '6 — full harmony & strings',
  '7 — tutti orchestra',
] as const

export const MIN_LAYERS = 0
export const MAX_LAYERS = 7
export const MIN_TEMPO = 48
export const MAX_TEMPO = 160
export const DEFAULT_TEMPO = 92

export type SfxId = 1 | 2 | 3 | 4 | 5

export const SFX_LABELS: Record<SfxId, string> = {
  1: 'Timpani',
  2: 'Cymbal',
  3: 'Horn stab',
  4: 'Harp sweep',
  5: 'Low brass hit',
}