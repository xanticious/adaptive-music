import { INSTRUMENT_ROLES, type InstrumentRole, type ScoreVoice } from '../audio/patterns'
import { isScoreVoice } from '../audio/instrumentNames'
import { isDiatonicInKey } from './pitchStep'
import type { Note } from './types'

const PREVIEW_ROLE_PRIORITY: InstrumentRole[] = ['melody', 'harmony', 'bass']

export type StaffClef = 'treble' | 'bass'

export function medianMidi(notes: readonly Note[]): number {
  if (notes.length === 0) return 60
  const sorted = notes.map((n) => n.midi).sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return sorted[mid]!
  return Math.round((sorted[mid - 1]! + sorted[mid]!) / 2)
}

export function clefForNotes(notes: readonly Note[]): StaffClef {
  return medianMidi(notes) < 60 ? 'bass' : 'treble'
}

export function rolesForPreview(notes: readonly Note[]): ScoreVoice[] {
  const withNotes = new Set<ScoreVoice>()
  for (const n of notes) {
    if (isScoreVoice(n.role)) withNotes.add(n.role)
  }
  const ordered: ScoreVoice[] = []
  for (const role of PREVIEW_ROLE_PRIORITY) {
    if (withNotes.has(role)) ordered.push(role)
  }
  for (const role of INSTRUMENT_ROLES) {
    if (withNotes.has(role) && !ordered.includes(role)) ordered.push(role)
  }
  for (const role of withNotes) {
    if (!ordered.includes(role)) ordered.push(role)
  }
  return ordered
}

export function accidentalForMidi(keyLabel: string, midi: number): string | null {
  if (isDiatonicInKey(keyLabel, midi)) return null
  const pc = ((midi % 12) + 12) % 12
  const sharpNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
  const name = sharpNames[pc]!
  if (name.includes('#')) return '♯'
  return '♭'
}

export function staffReferenceMidi(clef: StaffClef): number {
  return clef === 'treble' ? 64 : 43
}
