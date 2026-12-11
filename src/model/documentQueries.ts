import { isScoreVoice, soundfontInstrumentName } from '../audio/instrumentNames'
import type { ScoreVoice } from '../audio/patterns'
import { readPartNotes, parsePartRef } from './partResolve'
import { clipContainerTicks, noteStartTick, tierContainerTicks } from './timing'
import type { ClipId, SongDocument } from './types'

export function documentHasAnyNotes(doc: SongDocument): boolean {
  if (doc.tiers.some((tier) => tier.notes.length > 0)) return true
  if (Object.values(doc.interludes).some((clip) => clip.notes.length > 0)) return true
  if (Object.values(doc.endings).some((clip) => clip.notes.length > 0)) return true
  return false
}

export function loopLengthChangeNeedsConfirm(doc: SongDocument, loopLengthBars: number): boolean {
  const nextBars = Math.max(1, Math.round(loopLengthBars))
  if (nextBars >= doc.loopLengthBars) return false
  const containerTicks = tierContainerTicks(doc.timeSignature, nextBars)
  return doc.tiers.some((tier) =>
    tier.notes.some((note) => noteStartTick(note, doc.timeSignature) >= containerTicks)
  )
}

export function clipLengthChangeNeedsConfirm(
  doc: SongDocument,
  library: 'interludes' | 'endings',
  clipId: ClipId,
  lengthBeats: number
): boolean {
  const clip = doc[library][clipId]
  if (!clip) return false
  const beats = Math.max(1, lengthBeats)
  if (beats >= clip.lengthBeats) return false
  const containerTicks = clipContainerTicks(doc.timeSignature, beats)
  return clip.notes.some((note) => noteStartTick(note, doc.timeSignature) >= containerTicks)
}

export function interludeClipUsageCount(doc: SongDocument, clipId: ClipId): number {
  let count = doc.transitions.filter((row) => row.interludeId === clipId).length
  if (doc.interludeDefaults.song === clipId) count += 1
  for (const value of Object.values(doc.interludeDefaults.byFromTier)) {
    if (value === clipId) count += 1
  }
  return count
}

export function endingClipUsageCount(doc: SongDocument, clipId: ClipId): number {
  let count = doc.endingAssignments.filter((row) => row.endingId === clipId).length
  if (doc.endingFallback === clipId) count += 1
  return count
}

export function partLabel(doc: SongDocument, partId: string): string | null {
  if (partId.startsWith('tier:')) {
    const n = Number(partId.slice('tier:'.length))
    if (!Number.isInteger(n) || n < 1) return null
    return doc.tiers[n - 1]?.name ?? null
  }
  if (partId.startsWith('interlude:')) {
    const id = partId.slice('interlude:'.length)
    return doc.interludes[id]?.name ?? null
  }
  if (partId.startsWith('ending:')) {
    const id = partId.slice('ending:'.length)
    return doc.endings[id]?.name ?? null
  }
  return null
}

export function partExists(doc: SongDocument, partId: string): boolean {
  return partLabel(doc, partId) !== null
}

export function tierEditingRoles(doc: SongDocument, tierIndex: number): ScoreVoice[] {
  const tier = doc.tiers[tierIndex]
  if (!tier) return []
  const active = new Set<ScoreVoice>()
  for (const key of Object.keys(tier.mix)) {
    if (isScoreVoice(key)) active.add(key)
  }
  for (const note of tier.notes) {
    if (isScoreVoice(note.role)) active.add(note.role)
  }
  return [...active].sort((a, b) =>
    soundfontInstrumentName(a).localeCompare(soundfontInstrumentName(b), undefined, {
      sensitivity: 'base',
    })
  )
}

export function partEditingRoles(doc: SongDocument, partId: string): ScoreVoice[] {
  if (partId.startsWith('tier:')) {
    const tierNumber = Number(partId.slice('tier:'.length))
    if (!Number.isInteger(tierNumber) || tierNumber < 1) return []
    return tierEditingRoles(doc, tierNumber - 1)
  }
  const ref = parsePartRef(partId)
  if (!ref) return []
  const notes = readPartNotes(doc, ref)
  if (!notes) return []
  const active = new Set<ScoreVoice>()
  for (const note of notes) {
    if (isScoreVoice(note.role)) active.add(note.role)
  }
  return [...active].sort((a, b) =>
    soundfontInstrumentName(a).localeCompare(soundfontInstrumentName(b), undefined, {
      sensitivity: 'base',
    })
  )
}

export function endingAssignmentPlayLabel(doc: SongDocument, assignmentId: string): string | null {
  const row = doc.endingAssignments.find((entry) => entry.id === assignmentId)
  if (!row) return null
  const tierPart = row.tier !== undefined ? `Tier ${row.tier}` : 'Any tier'
  const clipName = doc.endings[row.endingId]?.name ?? row.endingId
  return `${tierPart} at ${row.at.bar}.${row.at.beat} · ${clipName}`
}
