import type { InstrumentRole } from './patterns'
import type { CompiledSong, CompiledTier } from './songCompile'

export type MixInstrument = InstrumentRole | 'pad' | 'heartbeat'

export const DEFAULT_MASTER_VOLUME = 0.85
export const DEFAULT_SFX_VOLUME = 0.33

export const DEFAULT_BY_ROLE: Partial<Record<MixInstrument, number>> = {
  melody: 0.55,
  kick: 0.75,
  hat: 0.35,
  snare: 0.55,
  harmony: 0.45,
  bass: 0.5,
  tutti: 0.4,
  strings_pad: 0.4,
  cello: 0.35,
  horns: 0.35,
  organ: 0.3,
  synth_lead: 0.4,
  woodwinds: 0.35,
  sax: 0.4,
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

export type TierVolumeMap = Record<number, Partial<Record<MixInstrument, number>>>

export function defaultTierVolumesForSong(song: CompiledSong): TierVolumeMap {
  const map: TierVolumeMap = {}
  for (const tier of song.tiers) {
    map[tier.index] = {}
    for (const role of tier.roles) {
      map[tier.index]![role] = tier.mix[role] ?? DEFAULT_BY_ROLE[role] ?? 0.5
    }
    for (const [inst, val] of Object.entries(tier.mix)) {
      map[tier.index]![inst as MixInstrument] = val
    }
  }
  return map
}

export function mixInstrumentsForCompiledTier(tier: CompiledTier): MixInstrument[] {
  return [...tier.roles]
}

export function volumeFor(
  tierVolumes: TierVolumeMap,
  tier: number,
  instrument: MixInstrument
): number {
  return tierVolumes[tier]?.[instrument] ?? DEFAULT_BY_ROLE[instrument] ?? 0.5
}

export function interludeMixGain(
  tierVolumes: TierVolumeMap,
  fromTier: number,
  toTier: number,
  role: MixInstrument,
  noteGain = 0.5
): number {
  const fromVol = volumeFor(tierVolumes, fromTier, role)
  const toVol = volumeFor(tierVolumes, toTier, role)
  return noteGain * Math.max(fromVol, toVol)
}
