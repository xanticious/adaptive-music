import type { InstrumentRole } from '../audio/patterns'
import { barBeatToTick, tickToBarBeat } from '../audio/songTiming'
import { ticksPerBar } from '../audio/songTiming'
import { clampMidi, durationAtLeastOne, notesOverlap, notesShareStart } from './notes'
import { chromaticStepMidi, diatonicStepMidi } from './pitchStep'
import {
  parsePartRef,
  partContainerTicks,
  readPartNotes,
  writePartNotes,
  type PartRef,
} from './partResolve'
import { noteStartTick } from './timing'
import type { EditResult, Note, SongDocument } from './types'

export function noteKey(n: Note): string {
  return `${n.role}@${n.bar}.${n.beat}.${n.sixteenth}:${n.midi}`
}

export function notesForKeys(notes: Note[], keys: readonly string[]): Note[] {
  const wanted = new Set(keys)
  return notes.filter((n) => wanted.has(noteKey(n)))
}

export function chordGroupInNotes(
  notes: Note[],
  role: InstrumentRole,
  at: { bar: number; beat: number; sixteenth: number }
): Note[] {
  const group: Note[] = []
  for (const n of notes) {
    if (n.role === role && n.bar === at.bar && n.beat === at.beat && n.sixteenth === at.sixteenth) {
      group.push(n)
    }
  }
  return group
}

function withPartNotes(doc: SongDocument, ref: PartRef, notes: Note[]): EditResult {
  const next = writePartNotes(doc, ref, notes)
  if (!next) return { ok: false, document: doc, error: 'Invalid part' }
  return { ok: true, document: next }
}

function resizeGroupOnNotes(
  doc: SongDocument,
  ref: PartRef,
  notes: Note[],
  selection: Note[],
  deltaDuration: number
): EditResult {
  if (selection.length === 0) return { ok: false, document: doc, error: 'Nothing selected' }
  const role = selection[0]!.role
  const start = notesShareStart(selection)
  if (!start) return { ok: false, document: doc, error: 'Chord members must share a start' }
  const duration0 = selection[0]!.duration
  for (const n of selection) {
    if (n.duration !== duration0) {
      return { ok: false, document: doc, error: 'Chord members must share duration' }
    }
  }
  const newDuration = duration0 + deltaDuration
  if (newDuration < 1) return { ok: false, document: doc, error: 'Duration too short' }

  const group = chordGroupInNotes(notes, role, start)
  const groupSet = new Set<string>()
  for (const n of group) groupSet.add(noteKey(n))

  const containerTicks = partContainerTicks(doc, ref)
  if (containerTicks === null) return { ok: false, document: doc, error: 'Invalid part' }
  const startTick = noteStartTick(start, doc.timeSignature)
  if (startTick + newDuration > containerTicks) {
    return { ok: false, document: doc, error: 'Past end of part' }
  }

  for (const n of group) {
    const probe = { ...n, duration: newDuration }
    for (const other of notes) {
      if (groupSet.has(noteKey(other))) continue
      if (notesOverlap(probe, other, doc.timeSignature)) {
        return { ok: false, document: doc, error: 'Would overlap' }
      }
    }
  }

  const nextNotes: Note[] = []
  for (const n of notes) {
    if (!groupSet.has(noteKey(n))) nextNotes.push(n)
    else nextNotes.push({ ...n, duration: newDuration })
  }
  return withPartNotes(doc, ref, nextNotes)
}

export function resizeNotesOnPart(
  doc: SongDocument,
  partId: string,
  selection: Note[],
  deltaDuration: number
): EditResult {
  const ref = parsePartRef(partId)
  if (!ref) return { ok: false, document: doc, error: 'Invalid part' }
  const notes = readPartNotes(doc, ref)
  if (!notes) return { ok: false, document: doc, error: 'Invalid part' }
  return resizeGroupOnNotes(doc, ref, notes, selection, deltaDuration)
}

export function deleteNotesOnPart(
  doc: SongDocument,
  partId: string,
  selection: Note[]
): EditResult {
  if (selection.length === 0) return { ok: false, document: doc, error: 'Nothing selected' }
  const ref = parsePartRef(partId)
  if (!ref) return { ok: false, document: doc, error: 'Invalid part' }
  const notes = readPartNotes(doc, ref)
  if (!notes) return { ok: false, document: doc, error: 'Invalid part' }
  const remove = new Set(selection.map((n) => noteKey(n)))
  const nextNotes = notes.filter((n) => !remove.has(noteKey(n)))
  return withPartNotes(doc, ref, nextNotes)
}

function tickToPosition(
  tick: number,
  timeSignature: string,
  containerTicks: number
): { bar: number; beat: number; sixteenth: number } {
  const barTicks = ticksPerBar(timeSignature)
  const { bar, beat, sixteenth } = tickToBarBeat(tick, containerTicks, barTicks)
  return { bar, beat, sixteenth }
}

export function moveNotesOnPart(
  doc: SongDocument,
  partId: string,
  selection: Note[],
  deltaTicks: number
): EditResult {
  if (selection.length === 0) return { ok: false, document: doc, error: 'Nothing selected' }
  if (deltaTicks === 0) return { ok: true, document: doc }
  const ref = parsePartRef(partId)
  if (!ref) return { ok: false, document: doc, error: 'Invalid part' }
  const notes = readPartNotes(doc, ref)
  if (!notes) return { ok: false, document: doc, error: 'Invalid part' }
  const containerTicks = partContainerTicks(doc, ref)
  if (containerTicks === null) return { ok: false, document: doc, error: 'Invalid part' }

  const movedKeys = new Set(selection.map((n) => noteKey(n)))

  const probes: Note[] = []
  for (const n of selection) {
    const startTick = noteStartTick(n, doc.timeSignature)
    const endTick = startTick + n.duration
    const newStart = startTick + deltaTicks
    const newEnd = endTick + deltaTicks
    if (newStart < 0 || newEnd > containerTicks) {
      return { ok: false, document: doc, error: 'Past end of part' }
    }
    const pos = tickToPosition(newStart, doc.timeSignature, containerTicks)
    probes.push({ ...n, ...pos })
  }

  for (const probe of probes) {
    for (const other of notes) {
      if (movedKeys.has(noteKey(other))) continue
      if (notesOverlap(probe, other, doc.timeSignature)) {
        return { ok: false, document: doc, error: 'Would overlap' }
      }
    }
  }
  for (let i = 0; i < probes.length; i++) {
    for (let j = i + 1; j < probes.length; j++) {
      if (notesOverlap(probes[i]!, probes[j]!, doc.timeSignature)) {
        return { ok: false, document: doc, error: 'Would overlap' }
      }
    }
  }

  const probeByKey = new Map<string, Note>()
  for (let i = 0; i < selection.length; i++) {
    probeByKey.set(noteKey(selection[i]!), probes[i]!)
  }

  const nextNotes = notes.map((n) => {
    const replacement = probeByKey.get(noteKey(n))
    return replacement ?? n
  })
  return withPartNotes(doc, ref, nextNotes)
}

export function transposeNotesOnPart(
  doc: SongDocument,
  partId: string,
  selection: Note[],
  mode: 'diatonic' | 'chromatic',
  direction: -1 | 1
): EditResult {
  if (selection.length === 0) return { ok: false, document: doc, error: 'Nothing selected' }
  const ref = parsePartRef(partId)
  if (!ref) return { ok: false, document: doc, error: 'Invalid part' }
  const notes = readPartNotes(doc, ref)
  if (!notes) return { ok: false, document: doc, error: 'Invalid part' }

  const selectedKeys = new Set(selection.map((n) => noteKey(n)))
  const nextNotes = notes.map((n) => {
    if (!selectedKeys.has(noteKey(n))) return n
    const nextMidi =
      mode === 'diatonic'
        ? diatonicStepMidi(doc.key, n.midi, direction)
        : chromaticStepMidi(n.midi, direction)
    return { ...n, midi: nextMidi }
  })
  return withPartNotes(doc, ref, nextNotes)
}

export function insertNoteOnPart(doc: SongDocument, partId: string, note: Note): EditResult {
  const ref = parsePartRef(partId)
  if (!ref) return { ok: false, document: doc, error: 'Invalid part' }
  const notes = readPartNotes(doc, ref)
  if (!notes) return { ok: false, document: doc, error: 'Invalid part' }
  const containerTicks = partContainerTicks(doc, ref)
  if (containerTicks === null) return { ok: false, document: doc, error: 'Invalid part' }

  const normalized: Note = {
    ...note,
    midi: clampMidi(note.midi),
    duration: durationAtLeastOne(note.duration),
  }
  const startTick = noteStartTick(normalized, doc.timeSignature)
  if (startTick + normalized.duration > containerTicks) {
    return { ok: false, document: doc, error: 'Past end of part' }
  }
  for (const other of notes) {
    if (notesOverlap(normalized, other, doc.timeSignature)) {
      return { ok: false, document: doc, error: 'Would overlap' }
    }
  }
  return withPartNotes(doc, ref, [...notes, normalized])
}

export function partNotesForRole(doc: SongDocument, partId: string, role: InstrumentRole): Note[] {
  const ref = parsePartRef(partId)
  if (!ref) return []
  const notes = readPartNotes(doc, ref)
  if (!notes) return []
  return notes.filter((n) => n.role === role)
}

export function partRoleHasNotes(doc: SongDocument, partId: string, role: InstrumentRole): boolean {
  return partNotesForRole(doc, partId, role).length > 0
}

export function pianoRollMidiBounds(
  doc: SongDocument,
  partId: string,
  role: InstrumentRole
): { min: number; max: number } {
  const ref = parsePartRef(partId)
  const roleNotes = partNotesForRole(doc, partId, role)
  const partNotes = ref ? readPartNotes(doc, ref) : null
  const allMidis = (partNotes ?? []).map((n) => n.midi)
  const baseMin = allMidis.length > 0 ? Math.min(...allMidis) : 60
  const baseMax = allMidis.length > 0 ? Math.max(...allMidis) : 72
  const margin = 7
  let min = Math.min(baseMin, ...roleNotes.map((n) => n.midi)) - margin
  let max = Math.max(baseMax, ...roleNotes.map((n) => n.midi)) + margin
  min = Math.max(0, min)
  max = Math.min(127, max)
  if (min > max) return { min: 60, max: 72 }
  return { min, max }
}

export function positionFromTick(
  tick: number,
  timeSignature: string,
  containerTicks: number
): { bar: number; beat: number; sixteenth: number } | null {
  if (tick < 0 || tick >= containerTicks) return null
  const barTicks = ticksPerBar(timeSignature)
  const { bar, beat, sixteenth } = tickToBarBeat(tick, containerTicks, barTicks)
  return { bar, beat, sixteenth: sixteenth ?? 0 }
}

export function tickFromPosition(
  pos: { bar: number; beat: number; sixteenth: number },
  timeSignature: string
): number {
  const barTicks = ticksPerBar(timeSignature)
  return barBeatToTick(pos.bar, pos.beat, pos.sixteenth, barTicks)
}

export function clearNotesSpanOnPart(
  doc: SongDocument,
  partId: string,
  role: InstrumentRole,
  startTick: number,
  spanDuration: number
): EditResult {
  if (spanDuration < 1) return { ok: false, document: doc, error: 'Invalid span' }
  const ref = parsePartRef(partId)
  if (!ref) return { ok: false, document: doc, error: 'Invalid part' }
  const notes = readPartNotes(doc, ref)
  if (!notes) return { ok: false, document: doc, error: 'Invalid part' }
  const spanEnd = startTick + spanDuration
  const nextNotes = notes.filter((n) => {
    if (n.role !== role) return true
    const nStart = noteStartTick(n, doc.timeSignature)
    const nEnd = nStart + n.duration
    return !(nStart < spanEnd && nEnd > startTick)
  })
  if (nextNotes.length === notes.length) return { ok: true, document: doc }
  return withPartNotes(doc, ref, nextNotes)
}

export function nudgeNotesOnPart(
  doc: SongDocument,
  partId: string,
  selection: Note[],
  deltaTicks: number,
  deltaMidi: number
): EditResult {
  if (selection.length === 0) return { ok: false, document: doc, error: 'Nothing selected' }
  if (deltaTicks === 0 && deltaMidi === 0) return { ok: true, document: doc }
  const ref = parsePartRef(partId)
  if (!ref) return { ok: false, document: doc, error: 'Invalid part' }
  const notes = readPartNotes(doc, ref)
  if (!notes) return { ok: false, document: doc, error: 'Invalid part' }
  const containerTicks = partContainerTicks(doc, ref)
  if (containerTicks === null) return { ok: false, document: doc, error: 'Invalid part' }

  const movedKeys = new Set(selection.map((n) => noteKey(n)))
  const probes: Note[] = []

  for (const n of selection) {
    const startTick = noteStartTick(n, doc.timeSignature)
    const newStart = startTick + deltaTicks
    const newEnd = newStart + n.duration
    if (newStart < 0 || newEnd > containerTicks) {
      return { ok: false, document: doc, error: 'Past end of part' }
    }
    const pos = tickToPosition(newStart, doc.timeSignature, containerTicks)
    const nextMidi = clampMidi(n.midi + deltaMidi)
    probes.push({ ...n, ...pos, midi: nextMidi })
  }

  for (const probe of probes) {
    for (const other of notes) {
      if (movedKeys.has(noteKey(other))) continue
      if (notesOverlap(probe, other, doc.timeSignature)) {
        return { ok: false, document: doc, error: 'Would overlap' }
      }
    }
  }
  for (let i = 0; i < probes.length; i++) {
    for (let j = i + 1; j < probes.length; j++) {
      if (notesOverlap(probes[i]!, probes[j]!, doc.timeSignature)) {
        return { ok: false, document: doc, error: 'Would overlap' }
      }
    }
  }

  const probeByKey = new Map<string, Note>()
  for (let i = 0; i < selection.length; i++) {
    probeByKey.set(noteKey(selection[i]!), probes[i]!)
  }

  const nextNotes = notes.map((n) => {
    const replacement = probeByKey.get(noteKey(n))
    return replacement ?? n
  })
  return withPartNotes(doc, ref, nextNotes)
}
