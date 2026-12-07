import type { CompiledSong, CompiledTier } from './songCompile'
import { MIN_TIER } from './types'

export function tierThermometerFillPercent(tier: number, maxTier: number): number {
  return (Math.max(MIN_TIER, Math.min(maxTier, tier)) / maxTier) * 100
}

export function tierShortTitle(tier: CompiledTier | undefined): string {
  if (!tier) return 'Tier'
  return tier.name
}

export interface TierContentDiff {
  added: { id: string; label: string }[]
  removed: { id: string; label: string }[]
  changed: { from: { id: string; label: string }; to: { id: string; label: string } }[]
}

export function diffTierContent(song: CompiledSong, tierIndex: number): TierContentDiff {
  const current = song.tiers[tierIndex - 1]?.items ?? []
  const prev = tierIndex > MIN_TIER ? (song.tiers[tierIndex - 2]?.items ?? []) : []
  const curMap = new Map(current.map((i) => [i.id, i]))
  const prevMap = new Map(prev.map((i) => [i.id, i]))

  const added = current.filter((i) => !prevMap.has(i.id))
  const removed = prev.filter((i) => !curMap.has(i.id))
  const changed: TierContentDiff['changed'] = []
  for (const item of current) {
    const prior = prevMap.get(item.id)
    if (prior && prior.label !== item.label) {
      changed.push({ from: prior, to: item })
    }
  }
  return { added, removed, changed }
}
