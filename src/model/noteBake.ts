import type { ParsedKey } from '../audio/scales'
import { degreeToMidi, parseKey, parsePitchToMidi } from '../audio/scales'
import type { NoteEventJson } from '../audio/songSchema'
import type { Note } from './types'

export function noteEventToMidi(raw: NoteEventJson, key: ParsedKey): number {
  if (raw.midi !== undefined) return clampMidi(raw.midi)
  if (raw.pitch !== undefined) {
    const parsed = parsePitchToMidi(raw.pitch)
    if (parsed !== null) return clampMidi(parsed)
  }
  if (raw.degree !== undefined) {
    return clampMidi(degreeToMidi(key, raw.degree, raw.octave ?? 0))
  }
  return 60
}

export function noteEventToDocumentNote(raw: NoteEventJson, key: ParsedKey): Note {
  return {
    bar: raw.bar,
    beat: raw.beat ?? 1,
    sixteenth: raw.sixteenth ?? 0,
    role: raw.role,
    midi: noteEventToMidi(raw, key),
    duration: Math.max(1, raw.duration),
    gain: raw.gain,
  }
}

export function clampMidi(midi: number): number {
  return Math.max(0, Math.min(127, Math.round(midi)))
}

export function parseDocumentKey(key: string): ParsedKey {
  return parseKey(key)
}