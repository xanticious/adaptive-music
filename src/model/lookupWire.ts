import type { SongFileJson } from '../audio/songSchema'
import { formatBarBeatKey } from '../audio/songTiming'
import { parseBarBeatKey } from './ids'
import type { SongLookupIndex } from './lookup'

function pairKey(fromTier: number, toTier: number): string {
  return `${fromTier}->${toTier}`
}

function endingTierKey(tier: number, bar: number, beat: number): string {
  return `${tier}@${formatBarBeatKey(bar, beat)}`
}

export function buildLookupFromSongFile(raw: SongFileJson): SongLookupIndex {
  const interludeExact = new Map<string, string>()
  const interludePair = new Map<string, string>()
  const pairsWithExact = new Set<string>()
  for (const t of raw.transitions ?? []) {
    if (t.from === t.to) continue
    const pk = pairKey(t.from, t.to)
    if (t.at) {
      pairsWithExact.add(pk)
      interludeExact.set(`${pk}@${t.at}`, t.interlude)
    } else {
      interludePair.set(pk, t.interlude)
    }
  }

  const maxTier = Math.max(1, raw.tiers.length)
  for (let from = 1; from <= maxTier; from++) {
    for (let to = 1; to <= maxTier; to++) {
      if (from === to) continue
      const pk = pairKey(from, to)
      if (!interludePair.has(pk) && !pairsWithExact.has(pk)) {
        interludePair.set(pk, 'default')
      }
    }
  }

  const byFromTier: Record<number, string> = {}
  if (raw.interludeDefaults?.byFromTier) {
    for (const [k, v] of Object.entries(raw.interludeDefaults.byFromTier)) {
      const tier = Number(k)
      if (Number.isFinite(tier)) byFromTier[tier] = v
    }
  }
  const songDefault = raw.interludeDefaults?.song ?? 'default'

  const endingTierAt = new Map<string, string>()
  const endingAnyTierAt = new Map<string, string>()
  let endingFallback = '*'

  if (raw.endingAssignments !== undefined) {
    endingFallback = raw.endingFallback ?? '*'
    for (const row of raw.endingAssignments) {
      const pos = parseBarBeatKey(row.at)
      if (!pos) continue
      if (row.tier !== undefined) {
        endingTierAt.set(endingTierKey(row.tier, pos.bar, pos.beat), row.ending)
      } else {
        endingAnyTierAt.set(formatBarBeatKey(pos.bar, pos.beat), row.ending)
      }
    }
  } else {
    for (const key of Object.keys(raw.endings ?? {})) {
      const pos = parseBarBeatKey(key)
      if (pos) {
        endingAnyTierAt.set(formatBarBeatKey(pos.bar, pos.beat), key)
      } else if (key === '*') {
        endingFallback = '*'
      }
    }
  }

  return {
    interludeExact,
    interludePair,
    interludeByFromTier: byFromTier,
    interludeSongDefault: songDefault,
    endingTierAt,
    endingAnyTierAt,
    endingFallback,
  }
}
