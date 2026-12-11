import type { ScoreVoice } from '../audio/patterns'
import { isScoreVoice } from '../audio/instrumentNames'
import { DEFAULT_BY_ROLE } from '../audio/tierMix'
import type { EditResult, MixInstrument, SongDocument, Tier } from './types'

export function updateTier(
  doc: SongDocument,
  tierIndex: number,
  patch: Partial<Pick<Tier, 'name' | 'description' | 'items' | 'mix'>>
): EditResult {
  const tier = doc.tiers[tierIndex]
  if (!tier) return { ok: false, document: doc, error: 'Invalid tier' }
  const tiers = [...doc.tiers]
  tiers[tierIndex] = {
    ...tier,
    name: patch.name !== undefined ? patch.name : tier.name,
    description: patch.description !== undefined ? patch.description : tier.description,
    items: patch.items !== undefined ? [...patch.items] : tier.items,
    mix: patch.mix !== undefined ? { ...patch.mix } : tier.mix,
  }
  return { ok: true, document: { ...doc, tiers } }
}

export function setTierMixValue(
  doc: SongDocument,
  tierIndex: number,
  instrument: MixInstrument,
  value: number
): EditResult {
  const tier = doc.tiers[tierIndex]
  if (!tier) return { ok: false, document: doc, error: 'Invalid tier' }
  const linear = Math.max(0, Math.min(1, value))
  const mix = { ...tier.mix, [instrument]: linear }
  return updateTier(doc, tierIndex, { mix })
}

export function addRoleToTier(doc: SongDocument, tierIndex: number, role: ScoreVoice): EditResult {
  const tier = doc.tiers[tierIndex]
  if (!tier) return { ok: false, document: doc, error: 'Invalid tier' }
  if (!isScoreVoice(role)) return { ok: false, document: doc, error: 'Invalid instrument' }
  if (tier.mix[role] !== undefined || tier.notes.some((n) => n.role === role)) {
    return { ok: true, document: doc }
  }
  const mix = { ...tier.mix, [role]: DEFAULT_BY_ROLE[role as keyof typeof DEFAULT_BY_ROLE] ?? 0.5 }
  return updateTier(doc, tierIndex, { mix })
}

export function addTier(doc: SongDocument): EditResult {
  const n = doc.tiers.length + 1
  return {
    ok: true,
    document: {
      ...doc,
      tiers: [
        ...doc.tiers,
        {
          name: `Tier ${n}`,
          description: '',
          items: [],
          notes: [],
          mix: {},
        },
      ],
    },
  }
}

function remapTierRefs(tier: number, removed: number): number | null {
  if (tier === removed) return null
  if (tier > removed) return tier - 1
  return tier
}

export function removeTier(doc: SongDocument, tierIndex: number): EditResult {
  const removed = tierIndex + 1
  if (doc.tiers.length <= 1) {
    return { ok: false, document: doc, error: 'Cannot remove the only tier' }
  }
  const tiers = doc.tiers.filter((_, i) => i !== tierIndex)
  const transitions = doc.transitions
    .map((row) => {
      const fromTier = remapTierRefs(row.fromTier, removed)
      const toTier = remapTierRefs(row.toTier, removed)
      if (fromTier === null || toTier === null || fromTier === toTier) return null
      return { ...row, fromTier, toTier }
    })
    .filter((row): row is (typeof doc.transitions)[0] => row !== null)

  const byFromTier: Record<number, string> = {}
  for (const [k, v] of Object.entries(doc.interludeDefaults.byFromTier)) {
    const tier = Number(k)
    const mapped = remapTierRefs(tier, removed)
    if (mapped !== null) byFromTier[mapped] = v
  }

  const endingAssignments = doc.endingAssignments
    .map((row) => {
      if (row.tier === undefined) return row
      const mapped = remapTierRefs(row.tier, removed)
      if (mapped === null) return { ...row, tier: undefined }
      return { ...row, tier: mapped }
    })
    .filter((row) => row.tier === undefined || row.tier >= 1)

  return {
    ok: true,
    document: {
      ...doc,
      tiers,
      transitions,
      interludeDefaults: { ...doc.interludeDefaults, byFromTier },
      endingAssignments,
    },
  }
}

export function removeRoleFromTier(
  doc: SongDocument,
  tierIndex: number,
  role: ScoreVoice
): EditResult {
  const tier = doc.tiers[tierIndex]
  if (!tier) return { ok: false, document: doc, error: 'Invalid tier' }
  const hasNotes = tier.notes.some((n) => n.role === role)
  if (hasNotes) {
    const notes = tier.notes.filter((n) => n.role !== role)
    const mix = { ...tier.mix }
    delete mix[role]
    const tiers = [...doc.tiers]
    tiers[tierIndex] = { ...tier, notes, mix }
    return { ok: true, document: { ...doc, tiers } }
  }
  const mix = { ...tier.mix }
  delete mix[role]
  const tiers = [...doc.tiers]
  tiers[tierIndex] = { ...tier, mix }
  return { ok: true, document: { ...doc, tiers } }
}
