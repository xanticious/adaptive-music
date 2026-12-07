import { formatBarBeatKey } from '../audio/songTiming'

export interface SongLookupIndex {
  interludeExact: Map<string, string>
  interludePair: Map<string, string>
  interludeByFromTier: Record<number, string>
  interludeSongDefault: string
  endingTierAt: Map<string, string>
  endingAnyTierAt: Map<string, string>
  endingFallback: string
}

function pairKey(fromTier: number, toTier: number): string {
  return `${fromTier}->${toTier}`
}

function endingTierKey(tier: number, bar: number, beat: number): string {
  return `${tier}@${formatBarBeatKey(bar, beat)}`
}

//@ requires index.interludeSongDefault.length > 0
export function resolveInterludeId(
  index: SongLookupIndex,
  fromTier: number,
  toTier: number,
  bar: number,
  beat: number
): string {
  if (fromTier === toTier) return index.interludeSongDefault
  const pk = pairKey(fromTier, toTier)
  const atKey = `${pk}@${formatBarBeatKey(bar, beat)}`
  const exact = index.interludeExact.get(atKey)
  if (exact !== undefined) return exact
  const pair = index.interludePair.get(pk)
  if (pair !== undefined) return pair
  const fromDefault = index.interludeByFromTier[fromTier]
  if (fromDefault !== undefined) return fromDefault
  return index.interludeSongDefault
}

//@ requires index.endingFallback.length > 0
export function resolveEndingId(
  index: SongLookupIndex,
  tier: number,
  bar: number,
  beat: number
): string {
  const tierSpecific = index.endingTierAt.get(endingTierKey(tier, bar, beat))
  if (tierSpecific !== undefined) return tierSpecific
  const anyTier = index.endingAnyTierAt.get(formatBarBeatKey(bar, beat))
  if (anyTier !== undefined) return anyTier
  return index.endingFallback
}
