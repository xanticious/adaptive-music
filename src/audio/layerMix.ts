import { LAYER_LABELS } from './types'

/** Layer indices with audio (1–8). Layer 0 is silence. */
export type MixLayer = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

/** Default mix trim relative to the original prototype balance. */
export const DEFAULT_LAYER_VOLUMES: Record<MixLayer, number> = {
  1: 0.65, // heartbeat
  2: 0.5, // pad (½)
  3: 0.5, // melody (½)
  4: 0.75, // basic percussion
  5: 0.75, // percussion + fills
  6: 0.4, // harmony
  7: 0.2, // bass & strings
  8: 0.35, // tutti
}

export const DEFAULT_MASTER_VOLUME = 0.85

/** Gameplay one-shots sit under the score (≈⅓ linear). */
export const DEFAULT_SFX_VOLUME = 0.33

export const MIX_LAYER_LABELS = LAYER_LABELS.slice(1)

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

export function defaultLayerVolumeArray(): number[] {
  const arr = [0, ...([1, 2, 3, 4, 5, 6, 7, 8] as MixLayer[]).map((i) => DEFAULT_LAYER_VOLUMES[i])]
  return arr
}