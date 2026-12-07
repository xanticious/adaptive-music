export type SongId = string

export const MIN_TIER = 1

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
