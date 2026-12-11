//@ backend dafny
import { ticksPerBar } from '../audio/songTiming'
import { parseKey } from '../audio/scales'
import { isScoreVoice } from '../audio/instrumentNames'
import type { ScoreVoice } from '../audio/patterns'
import { clampMidi, durationAtLeastOne, noteStartTickForSpan, type SpanNote } from './notes'
import { positionFromTick } from './partNotesEdit'
import type { Note } from './types'

export type AbcParseError = {
  line: number
  message: string
}

export type AbcVoiceParseOk = {
  ok: true
  role: string
  notes: Note[]
}

export type AbcVoiceParseResult = AbcVoiceParseOk | { ok: false; error: AbcParseError }

export type AbcVoicesParseResult =
  { ok: true; voices: { role: ScoreVoice; notes: Note[] }[] } | { ok: false; error: AbcParseError }

const PITCH_CLASS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

export function songKeyToAbcK(keyLabel: string): string {
  const parsed = parseKey(keyLabel)
  const names = ['C', '^C', 'D', '^D', 'E', 'F', '^F', 'G', '^G', 'A', '^A', 'B'] as const
  const pc = parsed.rootMidi % 12
  const root = names[pc] ?? 'C'
  if (parsed.mode === 'minor') return `${root}m`
  return root
}

export function printAbcHeader(title: string, meter: string, keyLabel: string): string {
  const safeTitle = title.trim().length > 0 ? title.trim() : 'Untitled'
  return [`X:1`, `T:${safeTitle}`, `M:${meter}`, `L:1/16`, `K:${songKeyToAbcK(keyLabel)}`].join(
    '\n'
  )
}

const NATURAL_PC: readonly { letter: string; pc: number }[] = [
  { letter: 'C', pc: 0 },
  { letter: 'D', pc: 2 },
  { letter: 'E', pc: 4 },
  { letter: 'F', pc: 5 },
  { letter: 'G', pc: 7 },
  { letter: 'A', pc: 9 },
  { letter: 'B', pc: 11 },
]

function midiToAbcPitch(midi: number): string {
  const pc = ((midi % 12) + 12) % 12
  let letter = 'C'
  let acc = ''
  for (let i = 0; i < NATURAL_PC.length; i++) {
    const entry = NATURAL_PC[i]!
    if (entry.pc === pc) {
      letter = entry.letter
      acc = ''
      break
    }
    const next = NATURAL_PC[i + 1]
    if (next !== undefined && pc > entry.pc && pc < next.pc) {
      letter = entry.letter
      acc = '^'
      break
    }
    if (next === undefined && pc === 10) {
      letter = 'A'
      acc = '^'
      break
    }
  }
  const sciOctave = Math.floor(midi / 12) - 1
  let body = acc === '^' ? `^${letter}` : acc === '_' ? `_${letter}` : letter
  if (sciOctave >= 5) {
    let out = body.toLowerCase()
    for (let o = 5; o < sciOctave; o++) out += "'"
    return out
  }
  if (sciOctave === 4) return body.toLowerCase()
  if (sciOctave === 3) return body
  let out = body
  for (let o = sciOctave; o < 3; o++) out += ','
  return out
}

function formatDurationSixteenths(duration: number): string {
  const d = durationAtLeastOne(duration)
  if (d === 1) return ''
  return String(d)
}

type PrintEvent =
  | { kind: 'rest'; start: number; duration: number }
  | { kind: 'chord'; start: number; duration: number; midis: number[] }

function collectVoiceEvents(notes: readonly SpanNote[], timeSignature: string): PrintEvent[] {
  const sorted = [...notes].sort(
    (a, b) => noteStartTickForSpan(a, timeSignature) - noteStartTickForSpan(b, timeSignature)
  )
  const byStart = new Map<number, SpanNote[]>()
  for (const n of sorted) {
    const t = noteStartTickForSpan(n, timeSignature)
    const group = byStart.get(t) ?? []
    group.push(n)
    byStart.set(t, group)
  }
  const starts = [...byStart.keys()].sort((a, b) => a - b)
  const events: PrintEvent[] = []
  let cursor = 0
  for (const start of starts) {
    const group = byStart.get(start)!
    const duration0 = group[0]!.duration
    let okGroup = true
    for (const n of group) {
      if (n.duration !== duration0) {
        okGroup = false
        break
      }
    }
    if (!okGroup) continue
    if (start > cursor) {
      events.push({ kind: 'rest', start: cursor, duration: start - cursor })
    }
    const midis = group.map((n) => n.midi).sort((a, b) => a - b)
    events.push({ kind: 'chord', start, duration: duration0, midis })
    cursor = start + duration0
  }
  return events
}

export function printAbcVoiceBody(
  notes: readonly SpanNote[],
  timeSignature: string,
  _containerTicks: number
): string {
  const events = collectVoiceEvents(notes, timeSignature)
  const barTicks = ticksPerBar(timeSignature)
  let cursor = 0
  let out = ''
  const append = (token: string) => {
    if (out.length > 0) out += ' '
    out += token
  }
  const maybeBarline = () => {
    if (cursor > 0 && cursor % barTicks === 0) append('|')
  }
  for (const ev of events) {
    if (ev.start > cursor) {
      append(`z${formatDurationSixteenths(ev.start - cursor)}`)
      cursor = ev.start
    }
    if (ev.kind === 'rest') {
      append(`z${formatDurationSixteenths(ev.duration)}`)
    } else if (ev.midis.length === 1) {
      append(`${midiToAbcPitch(ev.midis[0]!)}${formatDurationSixteenths(ev.duration)}`)
    } else {
      const body = ev.midis.map((m) => midiToAbcPitch(m)).join('')
      append(`[${body}]${formatDurationSixteenths(ev.duration)}`)
    }
    cursor = ev.start + ev.duration
    maybeBarline()
  }
  return out.trim()
}

export function printAbcVoicesSection(
  roles: readonly ScoreVoice[],
  readRoleNotes: (role: ScoreVoice) => readonly SpanNote[],
  timeSignature: string,
  containerTicks: number
): string {
  const lines: string[] = []
  for (const role of roles) {
    const body = printAbcVoiceBody(readRoleNotes(role), timeSignature, containerTicks)
    lines.push(`V:${role} ${body}`.trimEnd())
  }
  return lines.join('\n')
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9'
}

function parseDuration(
  text: string,
  index: number,
  defaultUnit: number
): { duration: number; next: number } | { error: string } {
  let i = index
  let numer = defaultUnit
  let denom = 1
  if (i < text.length && isDigit(text[i]!)) {
    let n = 0
    while (i < text.length && isDigit(text[i]!)) {
      n = n * 10 + Number(text[i])
      i++
    }
    numer = n * defaultUnit
  }
  if (i < text.length && text[i] === '/') {
    i++
    if (i >= text.length || !isDigit(text[i]!)) return { error: 'Expected duration divisor' }
    let d = 0
    while (i < text.length && isDigit(text[i]!)) {
      d = d * 10 + Number(text[i])
      i++
    }
    if (d < 1) return { error: 'Invalid duration divisor' }
    denom = d
  }
  const raw = numer / denom
  const duration = durationAtLeastOne(Math.round(raw))
  return { duration, next: i }
}

function accidentalDelta(ch: string): number | null {
  if (ch === '^') return 1
  if (ch === '_') return -1
  if (ch === '=') return 0
  return null
}

function parseAbcPitch(
  text: string,
  index: number
): { midi: number; next: number } | { error: string } {
  let i = index
  let acc = 0
  while (i < text.length) {
    const d = accidentalDelta(text[i]!)
    if (d === null) break
    if (d === 0) acc = 0
    else acc += d
    i++
  }
  if (i >= text.length) return { error: 'Expected pitch' }
  const ch = text[i]!
  const upper = ch.toUpperCase()
  if (!'CDEFGAB'.includes(upper)) return { error: `Unexpected character "${ch}"` }
  const isUpper = ch === upper
  i++
  let octaveShift = 0
  while (i < text.length && (text[i] === "'" || text[i] === ',')) {
    if (text[i] === "'") octaveShift++
    else octaveShift--
    i++
  }
  const pcBase = PITCH_CLASS[upper]
  if (pcBase === undefined) return { error: 'Bad pitch letter' }
  let pc = pcBase + acc
  while (pc < 0) pc += 12
  while (pc > 11) pc -= 12
  let sciOctave = isUpper ? 3 : 4
  sciOctave += octaveShift
  const midi = clampMidi((sciOctave + 1) * 12 + pc)
  return { midi, next: i }
}

function skipSpace(text: string, index: number): number {
  let i = index
  while (i < text.length && (text[i] === ' ' || text[i] === '\t')) i++
  return i
}

function rejectFeatures(text: string): AbcParseError | null {
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (ch === '{') return { line: 1, message: 'Grace notes are not supported' }
    if (ch === '(' && i + 1 < text.length && isDigit(text[i + 1]!)) {
      return { line: 1, message: 'Tuplets are not supported' }
    }
    if (text.startsWith('K:', i) && i > 0) {
      const prev = text[i - 1]
      if (prev === '\n' || i === 0)
        return { line: 1, message: 'Inline key change is not supported' }
    }
  }
  return null
}

export function parseAbcVoiceBody(
  role: ScoreVoice,
  body: string,
  timeSignature: string,
  containerTicks: number,
  lineOffset: number
): AbcVoiceParseResult {
  const featureError = rejectFeatures(body)
  if (featureError) return { ok: false, error: { ...featureError, line: lineOffset } }
  const defaultUnit = 1
  let tick = 0
  let i = 0
  const out: Note[] = []
  const barTicks = ticksPerBar(timeSignature)

  const advance = (duration: number) => {
    if (tick + duration > containerTicks) {
      throw new Error('Past end of part')
    }
    tick += duration
  }

  const makeNote = (midi: number, duration: number) => {
    const pos = positionFromTick(tick, timeSignature, containerTicks)
    if (!pos) throw new Error('Past end of part')
    out.push({
      bar: pos.bar,
      beat: pos.beat,
      sixteenth: pos.sixteenth,
      role,
      midi: clampMidi(midi),
      duration,
    })
    advance(duration)
  }

  try {
    while (i < body.length) {
      i = skipSpace(body, i)
      if (i >= body.length) break
      const ch = body[i]!
      if (ch === '|') {
        i++
        const nextBarTick = Math.ceil(tick / barTicks) * barTicks
        if (nextBarTick > tick) tick = Math.min(nextBarTick, containerTicks)
        continue
      }
      if (ch === 'z' || ch === 'Z') {
        i++
        const durParsed = parseDuration(body, i, defaultUnit)
        if ('error' in durParsed)
          return { ok: false, error: { line: lineOffset, message: durParsed.error } }
        i = durParsed.next
        advance(durParsed.duration)
        continue
      }
      if (ch === '[') {
        i++
        const midis: number[] = []
        while (i < body.length && body[i] !== ']') {
          i = skipSpace(body, i)
          if (body[i] === ']') break
          const pitch = parseAbcPitch(body, i)
          if ('error' in pitch)
            return { ok: false, error: { line: lineOffset, message: pitch.error } }
          midis.push(pitch.midi)
          i = pitch.next
        }
        if (i >= body.length || body[i] !== ']') {
          return { ok: false, error: { line: lineOffset, message: 'Unclosed chord' } }
        }
        i++
        const durParsed = parseDuration(body, i, defaultUnit)
        if ('error' in durParsed)
          return { ok: false, error: { line: lineOffset, message: durParsed.error } }
        i = durParsed.next
        const duration = durParsed.duration
        for (const midi of midis) makeNote(midi, duration)
        continue
      }
      const pitch = parseAbcPitch(body, i)
      if ('error' in pitch) return { ok: false, error: { line: lineOffset, message: pitch.error } }
      i = pitch.next
      const durParsed = parseDuration(body, i, defaultUnit)
      if ('error' in durParsed)
        return { ok: false, error: { line: lineOffset, message: durParsed.error } }
      i = durParsed.next
      makeNote(pitch.midi, durParsed.duration)
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Parse failed'
    return { ok: false, error: { line: lineOffset, message } }
  }

  return { ok: true, role, notes: out }
}

export function parseAbcVoicesText(
  text: string,
  timeSignature: string,
  containerTicks: number,
  allowedRoles: readonly ScoreVoice[]
): AbcVoicesParseResult {
  const allowed = new Set<string>(allowedRoles)
  const voices: { role: ScoreVoice; notes: Note[] }[] = []
  const lines = text.split('\n')
  let lineNo = 0
  for (const rawLine of lines) {
    lineNo++
    const line = rawLine.trim()
    if (line.length === 0) continue
    if (!line.startsWith('V:')) {
      return { ok: false, error: { line: lineNo, message: 'Voice lines must start with V:' } }
    }
    const afterTag = line.slice(2).trimStart()
    const spaceIdx = afterTag.indexOf(' ')
    const roleName = (spaceIdx < 0 ? afterTag : afterTag.slice(0, spaceIdx)).trim()
    if (roleName.length === 0) {
      return { ok: false, error: { line: lineNo, message: 'Missing voice id' } }
    }
    if (!allowed.has(roleName)) {
      return { ok: false, error: { line: lineNo, message: `Unknown voice "${roleName}"` } }
    }
    const body = spaceIdx < 0 ? '' : afterTag.slice(spaceIdx + 1).trim()
    const parsed = parseAbcVoiceBody(
      roleName as ScoreVoice,
      body,
      timeSignature,
      containerTicks,
      lineNo
    )
    if (parsed.ok === false) return { ok: false, error: parsed.error }
    if (!isScoreVoice(roleName)) {
      return { ok: false, error: { line: lineNo, message: `Unknown voice "${roleName}"` } }
    }
    voices.push({ role: roleName, notes: parsed.notes })
  }
  if (voices.length === 0) {
    return { ok: false, error: { line: 1, message: 'No voices in ABC text' } }
  }
  return { ok: true, voices }
}

export function spanNotesFromRoleNotes(notes: readonly Note[]): SpanNote[] {
  return notes.map((n) => ({
    bar: n.bar,
    beat: n.beat,
    sixteenth: n.sixteenth,
    duration: n.duration,
    role: n.role,
    midi: n.midi,
  }))
}

//@ verify
export function abcNotesEquivalent(
  a: readonly SpanNote[],
  b: readonly SpanNote[],
  timeSignature: string
): boolean {
  if (a.length !== b.length) return false
  const used: boolean[] = []
  for (let j = 0; j < b.length; j++) used.push(false)
  for (const note of a) {
    let found = false
    for (let j = 0; j < b.length; j++) {
      if (used[j]) continue
      const other = b[j]!
      if (
        noteStartTickForSpan(note, timeSignature) === noteStartTickForSpan(other, timeSignature) &&
        note.duration === other.duration &&
        note.midi === other.midi &&
        note.role === other.role
      ) {
        used[j] = true
        found = true
        break
      }
    }
    if (!found) return false
  }
  return true
}

export function abcPrintParseVoiceIdentity(
  role: string,
  notes: readonly SpanNote[],
  timeSignature: string,
  containerTicks: number
): Note[] | null {
  const body = printAbcVoiceBody(notes, timeSignature, containerTicks)
  const parsed = parseAbcVoiceBody(role as ScoreVoice, body, timeSignature, containerTicks, 1)
  if (!parsed.ok) return null
  const roundTrip = spanNotesFromRoleNotes(parsed.notes)
  if (!abcNotesEquivalent(notes, roundTrip, timeSignature)) return null
  return parsed.notes
}

export function abcVoicesIncludedRoles(
  rolesOnPart: readonly ScoreVoice[],
  selectedRole: ScoreVoice,
  hasNotes: (role: ScoreVoice) => boolean
): ScoreVoice[] {
  const out: ScoreVoice[] = []
  const seen = new Set<string>()
  const add = (role: ScoreVoice) => {
    if (seen.has(role)) return
    seen.add(role)
    out.push(role)
  }
  for (const role of rolesOnPart) {
    if (hasNotes(role)) add(role)
  }
  add(selectedRole)
  return out
}

export function noteListsMatchPartNotes(
  original: readonly Note[],
  next: readonly Note[],
  roles: readonly ScoreVoice[],
  timeSignature: string
): boolean {
  for (const role of roles) {
    const a = original.filter((n) => n.role === role)
    const b = next.filter((n) => n.role === role)
    if (!abcNotesEquivalent(spanNotesFromRoleNotes(a), spanNotesFromRoleNotes(b), timeSignature)) {
      return false
    }
  }
  return true
}
