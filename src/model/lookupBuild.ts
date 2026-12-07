import { formatBarBeatKey } from '../audio/songTiming'
import { formatAssignmentBarBeat } from './ids'
import type { SongLookupIndex } from './lookup'
import { resolveEndingId, resolveInterludeId } from './lookup'
import type { SongDocument } from './types'

function pairKey(fromTier: number, toTier: number): string {
  return `${fromTier}->${toTier}`
}

function endingTierKey(tier: number, bar: number, beat: number): string {
  return `${tier}@${formatBarBeatKey(bar, beat)}`
}

export function buildLookupIndex(doc: SongDocument): SongLookupIndex {
  const interludeExact = new Map<string, string>()
  const interludePair = new Map<string, string>()
  for (const row of doc.transitions) {
    if (row.fromTier === row.toTier) continue
    const pk = pairKey(row.fromTier, row.toTier)
    if (row.at) {
      interludeExact.set(`${pk}@${formatAssignmentBarBeat(row.at)}`, row.interludeId)
    } else {
      interludePair.set(pk, row.interludeId)
    }
  }

  const endingTierAt = new Map<string, string>()
  const endingAnyTierAt = new Map<string, string>()
  for (const row of doc.endingAssignments) {
    const pos = formatAssignmentBarBeat(row.at)
    if (row.tier !== undefined) {
      endingTierAt.set(endingTierKey(row.tier, row.at.bar, row.at.beat), row.endingId)
    } else {
      endingAnyTierAt.set(pos, row.endingId)
    }
  }

  return {
    interludeExact,
    interludePair,
    interludeByFromTier: { ...doc.interludeDefaults.byFromTier },
    interludeSongDefault: doc.interludeDefaults.song,
    endingTierAt,
    endingAnyTierAt,
    endingFallback: doc.endingFallback,
  }
}

export function resolveInterlude(
  doc: SongDocument,
  fromTier: number,
  toTier: number,
  bar: number,
  beat: number
): string {
  return resolveInterludeId(buildLookupIndex(doc), fromTier, toTier, bar, beat)
}

export function resolveEnding(doc: SongDocument, tier: number, bar: number, beat: number): string {
  return resolveEndingId(buildLookupIndex(doc), tier, bar, beat)
}
