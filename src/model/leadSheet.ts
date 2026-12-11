import { parseKey } from '../audio/scales'
import { ticksPerBar } from '../audio/songTiming'
import type { ScoreVoice } from '../audio/patterns'
import { isDiatonicInKey } from './pitchStep'
import { noteStartTick } from './timing'
import type { Note } from './types'

export type LeadSheetColumnWidth = 1 | 2 | 4

export type LeadChordQuality =
  | 'major'
  | 'minor'
  | 'dominant7'
  | 'major7'
  | 'minor7'
  | 'diminished'
  | 'halfDiminished7'
  | 'diminished7'

export type LeadSheetPaletteEntry = {
  label: string
  rootPc: number
  quality: LeadChordQuality
}

export type LeadSheetCell =
  | { kind: 'empty' }
  | { kind: 'ambiguous' }
  | {
      kind: 'symbol'
      symbol: string
      startTick: number
      duration: number
      midis: number[]
    }

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

const FLAT_KEY_ROOTS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb'])

const FLAT_SPELL: Record<string, string> = {
  C: 'C',
  'C#': 'Db',
  D: 'D',
  'D#': 'Eb',
  E: 'E',
  F: 'F',
  'F#': 'Gb',
  G: 'G',
  'G#': 'Ab',
  A: 'A',
  'A#': 'Bb',
  B: 'B',
}

const QUALITY_INTERVALS: Record<LeadChordQuality, readonly number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  dominant7: [0, 4, 7, 10],
  major7: [0, 4, 7, 11],
  minor7: [0, 3, 7, 10],
  halfDiminished7: [0, 3, 6, 10],
  diminished7: [0, 3, 6, 9],
}

const QUALITY_SUFFIX: Record<LeadChordQuality, string> = {
  major: '',
  minor: 'm',
  diminished: 'dim',
  dominant7: '7',
  major7: 'maj7',
  minor7: 'm7',
  halfDiminished7: 'm7b5',
  diminished7: 'dim7',
}

function normalizePc(pc: number): number {
  return ((pc % 12) + 12) % 12
}

function pitchClassesFromMidis(midis: readonly number[]): number[] {
  const pcs = new Set<number>()
  for (const m of midis) pcs.add(normalizePc(m))
  return [...pcs].sort((a, b) => a - b)
}

function intervalsFromRoot(pcs: readonly number[], root: number): number[] {
  return pcs.map((pc) => normalizePc(pc - root)).sort((a, b) => a - b)
}

function setsEqual(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

function preferFlatSpelling(keyLabel: string): boolean {
  const rootToken = keyLabel.trim().split(/\s+/)[0] ?? 'C'
  if (rootToken.includes('b')) return true
  return FLAT_KEY_ROOTS.has(rootToken)
}

export function pitchClassName(keyLabel: string, pc: number): string {
  const sharp = NOTE_NAMES[normalizePc(pc)]!
  if (!preferFlatSpelling(keyLabel)) return sharp
  return FLAT_SPELL[sharp] ?? sharp
}

type ChordMatch = { rootPc: number; quality: LeadChordQuality }

function matchChordFromPitchClasses(pcs: readonly number[]): ChordMatch[] {
  if (pcs.length === 0) return []
  const matches: ChordMatch[] = []
  for (let root = 0; root < 12; root++) {
    for (const quality of Object.keys(QUALITY_INTERVALS) as LeadChordQuality[]) {
      const template = QUALITY_INTERVALS[quality]
      const rotated = intervalsFromRoot(pcs, root)
      if (setsEqual(rotated, template)) {
        matches.push({ rootPc: root, quality })
      }
    }
  }
  return matches
}

function bassPc(midis: readonly number[]): number {
  let lowest = midis[0]!
  for (const m of midis) {
    if (m < lowest) lowest = m
  }
  return normalizePc(lowest)
}

function semitoneDistance(fromPc: number, toPc: number): number {
  const d = normalizePc(toPc - fromPc)
  return d <= 6 ? d : 12 - d
}

function scoreChordMatch(
  keyLabel: string,
  match: ChordMatch,
  bassPitchClass: number,
  pcs: readonly number[]
): number {
  let score = 0
  const rootNamePc = match.rootPc
  if (isDiatonicInKey(keyLabel, 60 + rootNamePc)) score += 4
  for (const pc of pcs) {
    if (isDiatonicInKey(keyLabel, 60 + pc)) score += 1
  }
  score -= semitoneDistance(bassPitchClass, match.rootPc)
  return score
}

function pickBestMatch(
  keyLabel: string,
  matches: readonly ChordMatch[],
  bassPitchClass: number,
  pcs: readonly number[]
): ChordMatch | null {
  if (matches.length === 0) return null
  let best = matches[0]!
  let bestScore = scoreChordMatch(keyLabel, best, bassPitchClass, pcs)
  for (let i = 1; i < matches.length; i++) {
    const candidate = matches[i]!
    const score = scoreChordMatch(keyLabel, candidate, bassPitchClass, pcs)
    if (score > bestScore) {
      best = candidate
      bestScore = score
    }
  }
  return best
}

export function chordSymbolForMidis(keyLabel: string, midis: readonly number[]): string | null {
  if (midis.length === 0) return null
  const pcs = pitchClassesFromMidis(midis)
  const matches = matchChordFromPitchClasses(pcs)
  const bass = bassPc(midis)
  const best = pickBestMatch(keyLabel, matches, bass, pcs)
  if (!best) return null
  const rootName = pitchClassName(keyLabel, best.rootPc)
  const suffix = QUALITY_SUFFIX[best.quality]
  let symbol = `${rootName}${suffix}`
  if (bass !== best.rootPc) {
    symbol += `/${pitchClassName(keyLabel, bass)}`
  }
  return symbol
}

export function analyzeChordNotes(
  keyLabel: string,
  notes: readonly Note[],
  timeSignature: string
): LeadSheetCell {
  if (notes.length === 0) return { kind: 'empty' }
  const start0 = noteStartTick(notes[0]!, timeSignature)
  const duration0 = notes[0]!.duration
  for (const n of notes) {
    if (noteStartTick(n, timeSignature) !== start0 || n.duration !== duration0) {
      return { kind: 'ambiguous' }
    }
  }
  const midis = notes.map((n) => n.midi).sort((a, b) => a - b)
  const symbol = chordSymbolForMidis(keyLabel, midis)
  if (!symbol) return { kind: 'ambiguous' }
  return {
    kind: 'symbol',
    symbol,
    startTick: start0,
    duration: duration0,
    midis,
  }
}

export function notesStartingInCell(
  roleNotes: readonly Note[],
  cellStartTick: number,
  columnWidth: LeadSheetColumnWidth,
  timeSignature: string
): Note[] {
  const end = cellStartTick + columnWidth
  const found: Note[] = []
  for (const n of roleNotes) {
    const t = noteStartTick(n, timeSignature)
    if (t >= cellStartTick && t < end) found.push(n)
  }
  return found
}

export function leadSheetCellAt(
  keyLabel: string,
  roleNotes: readonly Note[],
  cellStartTick: number,
  columnWidth: LeadSheetColumnWidth,
  timeSignature: string
): LeadSheetCell {
  const inCell = notesStartingInCell(roleNotes, cellStartTick, columnWidth, timeSignature)
  if (inCell.length === 0) return { kind: 'empty' }
  const starts = new Set(inCell.map((n) => noteStartTick(n, timeSignature)))
  if (starts.size !== 1) return { kind: 'ambiguous' }
  const durations = new Set(inCell.map((n) => n.duration))
  if (durations.size !== 1) return { kind: 'ambiguous' }
  const analyzed = analyzeChordNotes(keyLabel, inCell, timeSignature)
  if (analyzed.kind !== 'symbol') return analyzed
  return {
    ...analyzed,
    startTick: cellStartTick,
  }
}

export function leadSheetCellCount(
  containerTicks: number,
  columnWidth: LeadSheetColumnWidth
): number {
  if (containerTicks <= 0) return 0
  return Math.ceil(containerTicks / columnWidth)
}

export function cellStartTick(index: number, columnWidth: LeadSheetColumnWidth): number {
  return index * columnWidth
}

export function beatLabelForCell(cellStartTick: number, barTicks: number): string {
  const beatTicks = barTicks / 4
  const bar = Math.floor(cellStartTick / barTicks) + 1
  const tickInBar = cellStartTick % barTicks
  const beat = Math.floor(tickInBar / beatTicks) + 1
  if (cellStartTick % beatTicks === 0) return `${bar}:${beat}`
  return ''
}

export function leadSheetBarTicks(timeSignature: string): number {
  return ticksPerBar(timeSignature)
}

export function closeVoicingMidis(
  rootPc: number,
  quality: LeadChordQuality,
  centerMidi = 60
): number[] {
  const intervals = QUALITY_INTERVALS[quality]
  const target = normalizePc(rootPc)
  let bass = centerMidi
  while (normalizePc(bass) !== target && bass > 0) bass -= 1
  if (normalizePc(bass) !== target) {
    bass = centerMidi
    while (normalizePc(bass) !== target && bass < 127) bass += 1
  }
  if (normalizePc(bass) !== target) bass = 48 + target
  while (bass > 72) bass -= 12
  while (bass < 48) bass += 12
  const midis: number[] = []
  for (const interval of intervals) {
    let m = bass + interval
    while (m > 127) m -= 12
    midis.push(m)
  }
  return [...new Set(midis)].sort((a, b) => a - b)
}

export function paletteForKey(keyLabel: string): LeadSheetPaletteEntry[] {
  const key = parseKey(keyLabel)
  const steps = key.mode === 'minor' ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]
  const rootPc = key.rootMidi % 12
  const qualities: LeadChordQuality[] = [
    'major',
    'minor',
    'dominant7',
    'major7',
    'minor7',
    'diminished',
  ]
  const entries: LeadSheetPaletteEntry[] = []
  for (const step of steps) {
    const pc = normalizePc(rootPc + step)
    const rootName = pitchClassName(keyLabel, pc)
    for (const quality of qualities) {
      const suffix = QUALITY_SUFFIX[quality]
      entries.push({
        label: `${rootName}${suffix}`,
        rootPc: pc,
        quality,
      })
    }
  }
  return entries
}

export function defaultRoleForLeadSheet(
  partHasAnyNotes: boolean,
  harmonyHasNotes: boolean,
  current: ScoreVoice
): ScoreVoice {
  if (!partHasAnyNotes || harmonyHasNotes) return 'harmony'
  return current
}

export function voicingMidisFromCell(cell: LeadSheetCell): number[] {
  if (cell.kind !== 'symbol') return []
  return [...cell.midis]
}
