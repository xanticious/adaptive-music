export const MOODS = [
  'Major · calm',
  'Major · excited',
  'Minor · sad',
  'Minor · scary',
] as const

export type Mood = (typeof MOODS)[number]

export const LAYER_LABELS = [
  '0 — silence',
  '1 — heart rate monitor',
  '2 — ambient pad',
  '3 — melody (synth)',
  '4 — basic percussion',
  '5 — percussion + fills',
  '6 — simple harmony',
  '7 — bass & strings',
  '8 — tutti',
] as const

export const MIN_LAYERS = 0
export const MAX_LAYERS = 8
export const MIN_TEMPO = 48
export const MAX_TEMPO = 172
export const DEFAULT_TEMPO = 108

export type SfxId = 1 | 2 | 3 | 4 | 5

export const SFX_LABELS: Record<SfxId, string> = {
  1: 'Coin pickup',
  2: 'Take damage',
  3: 'Jump',
  4: 'Item / checkpoint',
  5: 'Low health warning',
}