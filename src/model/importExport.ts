import type { NoteEventJson, SongFileJson, SongTierJson } from '../audio/songSchema'
import { noteEventToDocumentNote, parseDocumentKey } from './noteBake'
import { newAssignmentId, parseBarBeatKey, uniqueClipId } from './ids'
import type { Clip, InterludeAssignment, SongDocument, Tier } from './types'

const SYNTHETIC_DEFAULT_INTERLUDE_ID = 'default'
const SYNTHETIC_FALLBACK_ENDING_ID = '*'

function defaultInterludeNotes(): NoteEventJson[] {
  return [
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
  ]
}

function defaultEndingNotes(): NoteEventJson[] {
  return [
    { bar: 1, beat: 1, role: 'bass', degree: 0, octave: -2, duration: 8, gain: 0.5 },
    { bar: 1, beat: 1, role: 'melody', degree: 0, octave: 1, duration: 8, gain: 0.42 },
    { bar: 1, beat: 2, role: 'harmony', degree: 0, octave: 0, duration: 4, gain: 0.38 },
  ]
}

function tierFromJson(tier: SongTierJson, key: ReturnType<typeof parseDocumentKey>): Tier {
  return {
    name: tier.name ?? 'Tier',
    description: tier.description ?? '',
    items: tier.items ? [...tier.items] : [],
    notes: tier.notes.map((n) => noteEventToDocumentNote(n, key)),
    mix: { ...(tier.mix ?? {}) },
  }
}

function isLegacyFile(raw: SongFileJson): boolean {
  return raw.endingAssignments === undefined
}

function importInterludes(
  raw: SongFileJson,
  key: ReturnType<typeof parseDocumentKey>
): Record<string, Clip> {
  const interludes: Record<string, Clip> = {}
  const source = raw.interludes ?? {}
  const hasDefault = Object.prototype.hasOwnProperty.call(source, SYNTHETIC_DEFAULT_INTERLUDE_ID)
  if (!hasDefault && isLegacyFile(raw)) {
    interludes[SYNTHETIC_DEFAULT_INTERLUDE_ID] = {
      id: SYNTHETIC_DEFAULT_INTERLUDE_ID,
      name: 'Default fill',
      lengthBeats: 1,
      notes: defaultInterludeNotes().map((n) => noteEventToDocumentNote(n, key)),
    }
  }
  for (const [id, il] of Object.entries(source)) {
    interludes[id] = {
      id,
      name: il.name ?? id,
      lengthBeats: il.lengthBeats,
      notes: il.notes.map((n) => noteEventToDocumentNote(n, key)),
    }
  }
  if (!interludes[SYNTHETIC_DEFAULT_INTERLUDE_ID] && isLegacyFile(raw)) {
    interludes[SYNTHETIC_DEFAULT_INTERLUDE_ID] = {
      id: SYNTHETIC_DEFAULT_INTERLUDE_ID,
      name: 'Default fill',
      lengthBeats: 1,
      notes: defaultInterludeNotes().map((n) => noteEventToDocumentNote(n, key)),
    }
  }
  return interludes
}

function songDefaultInterludeId(interludes: Record<string, Clip>): string {
  if (interludes[SYNTHETIC_DEFAULT_INTERLUDE_ID]) return SYNTHETIC_DEFAULT_INTERLUDE_ID
  const first = Object.keys(interludes)[0]
  return first ?? SYNTHETIC_DEFAULT_INTERLUDE_ID
}

export function importSong(raw: SongFileJson): SongDocument {
  const key = parseDocumentKey(raw.key)
  const interludes = importInterludes(raw, key)

  const endings: Record<string, Clip> = {}
  let endingFallback = SYNTHETIC_FALLBACK_ENDING_ID
  const endingAssignments: SongDocument['endingAssignments'] = []

  if (isLegacyFile(raw)) {
    const endingSource: Record<
      string,
      { lengthBeats: number; notes: NoteEventJson[]; name?: string }
    > = {
      [SYNTHETIC_FALLBACK_ENDING_ID]: {
        lengthBeats: 2,
        notes: defaultEndingNotes(),
        name: 'Default ending',
      },
      ...(raw.endings ?? {}),
    }
    for (const [endingKey, end] of Object.entries(endingSource)) {
      const id = endingKey
      if (endingKey === SYNTHETIC_FALLBACK_ENDING_ID) {
        endingFallback = SYNTHETIC_FALLBACK_ENDING_ID
      }
      endings[id] = {
        id,
        name: end.name ?? (endingKey === '*' ? 'Default ending' : `Ending ${endingKey}`),
        lengthBeats: end.lengthBeats,
        notes: end.notes.map((n) => noteEventToDocumentNote(n, key)),
      }
      const pos = parseBarBeatKey(endingKey)
      if (pos && endingKey !== SYNTHETIC_FALLBACK_ENDING_ID) {
        endingAssignments.push({
          id: newAssignmentId(),
          at: pos,
          endingId: id,
        })
      }
    }
    if (!endings[SYNTHETIC_FALLBACK_ENDING_ID]) {
      endings[SYNTHETIC_FALLBACK_ENDING_ID] = {
        id: SYNTHETIC_FALLBACK_ENDING_ID,
        name: 'Default ending',
        lengthBeats: 2,
        notes: defaultEndingNotes().map((n) => noteEventToDocumentNote(n, key)),
      }
      endingFallback = SYNTHETIC_FALLBACK_ENDING_ID
    }
  } else {
    for (const [id, end] of Object.entries(raw.endings ?? {})) {
      endings[id] = {
        id,
        name: end.name ?? id,
        lengthBeats: end.lengthBeats,
        notes: end.notes.map((n) => noteEventToDocumentNote(n, key)),
      }
    }
    endingFallback = raw.endingFallback ?? SYNTHETIC_FALLBACK_ENDING_ID
    if (!endings[endingFallback]) {
      endings[endingFallback] = {
        id: endingFallback,
        name: 'Default ending',
        lengthBeats: 2,
        notes: defaultEndingNotes().map((n) => noteEventToDocumentNote(n, key)),
      }
    }
    for (const row of raw.endingAssignments ?? []) {
      const pos = parseBarBeatKey(row.at)
      if (!pos) continue
      endingAssignments.push({
        id: newAssignmentId(),
        tier: row.tier,
        at: pos,
        endingId: row.ending,
      })
    }
  }

  const transitions: InterludeAssignment[] = []
  const explicit = raw.transitions ?? []
  const seenPairSlots = new Set<string>()
  for (const t of explicit) {
    const at = t.at ? parseBarBeatKey(t.at) : null
    const slot = at !== null ? `${t.from}->${t.to}@${t.at}` : `${t.from}->${t.to}`
    if (seenPairSlots.has(slot)) continue
    seenPairSlots.add(slot)
    const row: InterludeAssignment = {
      id: newAssignmentId(),
      fromTier: t.from,
      toTier: t.to,
      interludeId: t.interlude,
    }
    if (at) row.at = at
    transitions.push(row)
  }

  const defaultsSource = raw.interludeDefaults
  const byFromTier: Record<number, string> = {}
  if (defaultsSource?.byFromTier) {
    for (const [k, v] of Object.entries(defaultsSource.byFromTier)) {
      const tier = Number(k)
      if (Number.isFinite(tier)) byFromTier[tier] = v
    }
  }

  const tiers = raw.tiers.length > 0 ? raw.tiers.map((t) => tierFromJson(t, key)) : [emptyTier(1)]

  return {
    name: raw.name.trim() || 'Untitled song',
    description: raw.description?.trim() ?? '',
    key: raw.key,
    timeSignature: raw.timeSignature,
    loopLengthBars: Math.max(1, raw.loopLengthBars),
    tiers,
    interludes,
    interludeDefaults: {
      song: defaultsSource?.song ?? songDefaultInterludeId(interludes),
      byFromTier,
    },
    transitions,
    endings,
    endingAssignments,
    endingFallback,
  }
}

function emptyTier(n: number): Tier {
  return {
    name: `Tier ${n}`,
    description: '',
    items: [],
    notes: [],
    mix: {},
  }
}

export function newSongDocument(): SongDocument {
  const key = parseDocumentKey('C Major')
  return {
    name: 'Untitled song',
    description: '',
    key: 'C Major',
    timeSignature: '4/4',
    loopLengthBars: 8,
    tiers: [emptyTier(1)],
    interludes: {
      default: {
        id: 'default',
        name: 'Default fill',
        lengthBeats: 1,
        notes: defaultInterludeNotes().map((n) => noteEventToDocumentNote(n, key)),
      },
    },
    interludeDefaults: { song: 'default', byFromTier: {} },
    transitions: [],
    endings: {
      'default-ending': {
        id: 'default-ending',
        name: 'Default ending',
        lengthBeats: 2,
        notes: defaultEndingNotes().map((n) => noteEventToDocumentNote(n, key)),
      },
    },
    endingAssignments: [],
    endingFallback: 'default-ending',
  }
}

function noteToJson(note: SongDocument['tiers'][0]['notes'][0]): NoteEventJson {
  return {
    bar: note.bar,
    beat: note.beat,
    sixteenth: note.sixteenth,
    role: note.role,
    midi: note.midi,
    duration: note.duration,
    gain: note.gain,
  }
}

function userEditedEndings(doc: SongDocument): boolean {
  if (doc.endingAssignments.length > 0) return true
  const fallback = doc.endings[doc.endingFallback]
  if (!fallback) return false
  if (fallback.notes.length > 0) return true
  return Object.keys(doc.endings).length > 1
}

export function exportSong(doc: SongDocument): SongFileJson {
  const writeEndings = userEditedEndings(doc)

  const raw: SongFileJson = {
    name: doc.name,
    description: doc.description || undefined,
    key: doc.key,
    timeSignature: doc.timeSignature,
    loopLengthBars: doc.loopLengthBars,
    tiers: doc.tiers.map((tier) => ({
      name: tier.name,
      description: tier.description || undefined,
      items: tier.items.length ? tier.items : undefined,
      notes: tier.notes.map(noteToJson),
      mix: Object.keys(tier.mix).length ? tier.mix : undefined,
    })),
    interludes: Object.fromEntries(
      Object.entries(doc.interludes).map(([id, clip]) => [
        id,
        {
          name: clip.name,
          lengthBeats: clip.lengthBeats,
          notes: clip.notes.map(noteToJson),
        },
      ])
    ),
    interludeDefaults: {
      song: doc.interludeDefaults.song,
      byFromTier: Object.fromEntries(
        Object.entries(doc.interludeDefaults.byFromTier).map(([k, v]) => [String(k), v])
      ),
    },
    transitions: doc.transitions.map((t) => ({
      from: t.fromTier,
      to: t.toTier,
      interlude: t.interludeId,
      at: t.at ? `${t.at.bar}.${t.at.beat}` : undefined,
    })),
  }

  if (writeEndings) {
    raw.endings = Object.fromEntries(
      Object.entries(doc.endings).map(([id, clip]) => [
        id,
        {
          name: clip.name,
          lengthBeats: clip.lengthBeats,
          notes: clip.notes.map(noteToJson),
        },
      ])
    )
    raw.endingAssignments = doc.endingAssignments.map((row) => ({
      tier: row.tier,
      at: `${row.at.bar}.${row.at.beat}`,
      ending: row.endingId,
    }))
    raw.endingFallback = doc.endingFallback
  }

  return raw
}

export function duplicateClipName(name: string): string {
  const ids = new Set<string>()
  return uniqueClipId(`${name} copy`, ids)
}
