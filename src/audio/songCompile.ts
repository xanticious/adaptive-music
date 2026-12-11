import { soundfontInstrumentName } from './instrumentNames'
import type { ScoreVoice, ScheduledNote } from './patterns'
import {
  chordSemitonesForKey,
  degreeToMidi,
  parseKey,
  parsePitchToMidi,
  type ParsedKey,
} from './scales'
import type {
  EndingJson,
  InterludeJson,
  NoteEventJson,
  SongFileJson,
  SongTierJson,
} from './songSchema'
import { barBeatToTick, beatsToTicks, ticksPerBar } from './songTiming'
import type { MixInstrument } from './tierMix'
import { resolveEndingId, resolveInterludeId, type SongLookupIndex } from '../model/lookup'
import { buildLookupFromSongFile } from '../model/lookupWire'

export interface CompiledTier {
  index: number
  name: string
  description: string
  layer: ScheduledNote[]
  pattern: ScheduledNote[]
  items: { id: string; label: string }[]
  mix: Partial<Record<MixInstrument, number>>
  roles: Set<ScoreVoice>
}

export interface CompiledInterlude {
  id: string
  name: string
  lengthTicks: number
  notes: ScheduledNote[]
}

export interface CompiledEnding {
  key: string
  lengthTicks: number
  notes: ScheduledNote[]
}

export interface CompiledSong {
  name: string
  description: string
  key: ParsedKey
  timeSignature: string
  barTicks: number
  loopLengthBars: number
  loopTicks: number
  tiers: CompiledTier[]
  maxTier: number
  interludes: Map<string, CompiledInterlude>
  endings: Map<string, CompiledEnding>
  lookup: SongLookupIndex
  chordSemitones: [number, number, number]
}

function bakeNoteMidi(raw: NoteEventJson, key: ParsedKey): number | null {
  if (raw.midi !== undefined) return Math.max(0, Math.min(127, Math.round(raw.midi)))
  if (raw.pitch !== undefined) {
    const parsed = parsePitchToMidi(raw.pitch)
    if (parsed !== null) return parsed
  }
  if (raw.degree !== undefined) {
    return degreeToMidi(key, raw.degree, raw.octave ?? 0)
  }
  return null
}

function compileNote(
  raw: NoteEventJson,
  key: ParsedKey,
  barTicks: number,
  loopTicks: number
): ScheduledNote {
  const tick = barBeatToTick(raw.bar, raw.beat ?? 1, raw.sixteenth ?? 0, barTicks) % loopTicks
  const note: ScheduledNote = {
    tick,
    role: raw.role,
    duration: raw.duration,
    gain: raw.gain,
  }
  const midi = bakeNoteMidi(raw, key)
  if (midi !== null) note.absoluteMidi = midi
  return note
}

function compileNotes(
  list: NoteEventJson[],
  key: ParsedKey,
  barTicks: number,
  loopTicks: number
): ScheduledNote[] {
  return list.map((n) => compileNote(n, key, barTicks, loopTicks))
}

function tierItems(tier: SongTierJson, roles: Set<ScoreVoice>): { id: string; label: string }[] {
  if (tier.items?.length) {
    return tier.items.map((label, i) => ({ id: `item-${i}`, label }))
  }
  return [...roles].map((role) => ({ id: role, label: soundfontInstrumentName(role) }))
}

function defaultInterlude(): InterludeJson {
  return {
    name: 'Default fill',
    lengthBeats: 1,
    notes: [
      { bar: 1, beat: 1, role: 'snare', duration: 1, gain: 0.45, degree: 0 },
      {
        bar: 1,
        beat: 1,
        sixteenth: 2,
        role: 'melody',
        degree: 2,
        octave: 1,
        duration: 2,
        gain: 0.35,
      },
    ],
  }
}

function defaultEnding(): EndingJson {
  return {
    lengthBeats: 2,
    notes: [
      { bar: 1, beat: 1, role: 'bass', degree: 0, octave: -2, duration: 8, gain: 0.5 },
      { bar: 1, beat: 1, role: 'melody', degree: 0, octave: 1, duration: 8, gain: 0.42 },
      { bar: 1, beat: 2, role: 'harmony', degree: 0, octave: 0, duration: 4, gain: 0.38 },
    ],
  }
}

export function compileSong(raw: SongFileJson): CompiledSong {
  const key = parseKey(raw.key)
  const barTicks = ticksPerBar(raw.timeSignature)
  const loopLengthBars = Math.max(1, raw.loopLengthBars)
  const loopTicks = barTicks * loopLengthBars
  const lookup = buildLookupFromSongFile(raw)

  const interludeSource: Record<string, InterludeJson> = {
    default: defaultInterlude(),
    ...raw.interludes,
  }

  const interludes = new Map<string, CompiledInterlude>()
  for (const [id, il] of Object.entries(interludeSource)) {
    interludes.set(id, {
      id,
      name: il.name ?? id,
      lengthTicks: beatsToTicks(il.lengthBeats),
      notes: compileNotes(il.notes, key, barTicks, loopTicks).map((n) => ({
        ...n,
        interludeOnly: true,
      })),
    })
  }

  const endingSource: Record<string, EndingJson> = {
    '*': defaultEnding(),
    ...raw.endings,
  }
  const endings = new Map<string, CompiledEnding>()
  for (const [id, end] of Object.entries(endingSource)) {
    endings.set(id, {
      key: id,
      lengthTicks: beatsToTicks(end.lengthBeats),
      notes: compileNotes(end.notes, key, barTicks, loopTicks).map((n) => ({
        ...n,
        interludeOnly: true,
      })),
    })
  }

  const tiers: CompiledTier[] = raw.tiers.map((tier, idx) => {
    const pattern = compileNotes(tier.notes, key, barTicks, loopTicks)
    const roles = new Set(pattern.map((n) => n.role))
    return {
      index: idx + 1,
      name: tier.name ?? `Tier ${idx + 1}`,
      description: tier.description ?? '',
      layer: pattern,
      pattern,
      items: tierItems(tier, roles),
      mix: tier.mix ?? {},
      roles,
    }
  })

  if (tiers.length === 0) {
    tiers.push({
      index: 1,
      name: 'Tier 1',
      description: '',
      layer: [],
      pattern: [],
      items: [],
      mix: {},
      roles: new Set(),
    })
  }

  return {
    name: raw.name.trim() || 'Untitled song',
    description: raw.description?.trim() ?? '',
    key,
    timeSignature: raw.timeSignature,
    barTicks,
    loopLengthBars,
    loopTicks,
    tiers,
    maxTier: tiers.length,
    interludes,
    endings,
    lookup,
    chordSemitones: chordSemitonesForKey(key),
  }
}

export function resolveTransitionInterlude(
  song: CompiledSong,
  fromTier: number,
  toTier: number,
  bar: number,
  beat: number
): CompiledInterlude {
  const id = resolveInterludeId(song.lookup, fromTier, toTier, bar, beat)
  return song.interludes.get(id) ?? song.interludes.get('default')!
}

export function resolveEnding(
  song: CompiledSong,
  tier: number,
  bar: number,
  beat: number
): CompiledEnding {
  const id = resolveEndingId(song.lookup, tier, bar, beat)
  const found = song.endings.get(id)
  if (found) return found
  const wildcard = song.endings.get('*')
  if (wildcard) return wildcard
  const first = song.endings.values().next().value
  return first!
}

export function resolveNoteMidi(song: CompiledSong, note: ScheduledNote): number {
  if (note.absoluteMidi !== undefined) return note.absoluteMidi
  return degreeToMidi(song.key, note.degree ?? 0, note.octaveOffset ?? 0)
}
