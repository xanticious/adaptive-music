import { midiToNoteName } from '../audio/scales'
import { clampMidi } from './notes'
import { chordSymbolForMidis, pitchClassName, type LeadChordQuality } from './leadSheet'

export type ChordLetter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'
export type ChordAccidental = 'sharp' | 'natural' | 'flat'
export type ChordQualityUi = 'major' | 'minor' | 'maj7' | 'dim'
export type VoicingLayout = 'triadClose' | 'triadSpread' | 'tetraClose'
export type SpreadAnchor = 'root' | 'second' | 'third'
export type VoicingInversion = 1 | 2 | 3

export type OctaveRange = {
  id: string
  low: number
  high: number
}

export const CLOSE_OCTAVE_RANGES: OctaveRange[] = [
  { id: 'A1-C2', low: 33, high: 48 },
  { id: 'C2-C3', low: 48, high: 60 },
  { id: 'C3-C4', low: 60, high: 72 },
  { id: 'C4-C5', low: 72, high: 84 },
]

export const SPREAD_OCTAVE_RANGES: OctaveRange[] = [
  { id: 'A1-C3', low: 33, high: 60 },
  { id: 'C2-C4', low: 48, high: 72 },
  { id: 'C3-C5', low: 60, high: 84 },
  { id: 'A1-C4', low: 33, high: 72 },
]

export type LeadSheetChordDraft = {
  cellStartTick: number
  textInput: string
  letter: ChordLetter
  accidental: ChordAccidental
  quality: ChordQualityUi
  extensions: number[]
  overPc: number | null
  voicingLayout: VoicingLayout
  voicingInversion: VoicingInversion
  spreadAnchor: SpreadAnchor
  octaveRangeId: string
  midis: number[]
  selectedMidi: number | null
}

const LETTER_PC: Record<ChordLetter, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

const QUALITY_INTERVALS: Record<ChordQualityUi, readonly number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  maj7: [0, 4, 7, 11],
  dim: [0, 3, 6],
}

const UI_TO_LEAD_QUALITY: Record<ChordQualityUi, LeadChordQuality> = {
  major: 'major',
  minor: 'minor',
  maj7: 'major7',
  dim: 'diminished',
}

function normalizePc(pc: number): number {
  return ((pc % 12) + 12) % 12
}

export function rootPcFromDraft(draft: LeadSheetChordDraft): number {
  let pc = LETTER_PC[draft.letter]
  if (draft.accidental === 'sharp') pc += 1
  if (draft.accidental === 'flat') pc -= 1
  return normalizePc(pc)
}

export function pitchClassesFromDraft(draft: LeadSheetChordDraft): number[] {
  const root = rootPcFromDraft(draft)
  const pcs = new Set<number>()
  for (const i of QUALITY_INTERVALS[draft.quality]) {
    pcs.add(normalizePc(root + i))
  }
  for (const ext of draft.extensions) {
    pcs.add(normalizePc(root + ext))
  }
  return [...pcs].sort((a, b) => a - b)
}

function bassPcFromMidis(midis: readonly number[]): number | null {
  if (midis.length === 0) return null
  let low = midis[0]!
  for (const m of midis) if (m < low) low = m
  return normalizePc(low)
}

export function symbolPreviewFromDraft(keyLabel: string, draft: LeadSheetChordDraft): string {
  if (draft.midis.length > 0) {
    const derived = chordSymbolForMidis(keyLabel, draft.midis)
    if (derived) return derived
  }
  const root = rootPcFromDraft(draft)
  const rootName =
    draft.accidental === 'sharp'
      ? `${draft.letter}#`
      : draft.accidental === 'flat'
        ? `${draft.letter}b`
        : draft.letter
  const suffix =
    draft.quality === 'major'
      ? ''
      : draft.quality === 'minor'
        ? 'm'
        : draft.quality === 'maj7'
          ? 'maj7'
          : 'dim'
  let symbol = `${rootName}${suffix}`
  if (draft.overPc !== null && draft.overPc !== root) {
    symbol += `/${pitchClassName(keyLabel, draft.overPc)}`
  }
  return symbol
}

export function defaultChordDraft(cellStartTick: number): LeadSheetChordDraft {
  const draft: LeadSheetChordDraft = {
    cellStartTick,
    textInput: 'C',
    letter: 'C',
    accidental: 'natural',
    quality: 'major',
    extensions: [],
    overPc: null,
    voicingLayout: 'triadClose',
    voicingInversion: 1,
    spreadAnchor: 'root',
    octaveRangeId: CLOSE_OCTAVE_RANGES[2]!.id,
    midis: [],
    selectedMidi: null,
  }
  return { ...draft, midis: computeVoicingMidis(draft) }
}

function intervalsForDraft(draft: LeadSheetChordDraft): number[] {
  const root = rootPcFromDraft(draft)
  const pcs = pitchClassesFromDraft(draft)
  return pcs.map((pc) => normalizePc(pc - root)).sort((a, b) => a - b)
}

function octaveRangeForDraft(draft: LeadSheetChordDraft): OctaveRange {
  const list = draft.voicingLayout === 'triadSpread' ? SPREAD_OCTAVE_RANGES : CLOSE_OCTAVE_RANGES
  const found = list.find((r) => r.id === draft.octaveRangeId)
  return found ?? list[0]!
}

function lowestMidiForPc(pc: number, low: number, high: number): number {
  let m = low
  while (m <= high && normalizePc(m) !== pc) m += 1
  if (m <= high) return m
  m = high
  while (m >= low && normalizePc(m) !== pc) m -= 1
  return clampMidi(m)
}

function rotateIntervals(intervals: readonly number[], inversion: VoicingInversion): number[] {
  const steps = inversion - 1
  const copy = [...intervals]
  for (let i = 0; i < steps; i++) {
    const first = copy.shift()!
    copy.push(first + 12)
  }
  return copy
}

export function computeVoicingMidis(draft: LeadSheetChordDraft): number[] {
  const root = rootPcFromDraft(draft)
  const intervals = intervalsForDraft(draft)
  if (intervals.length === 0) return []
  const range = octaveRangeForDraft(draft)
  const layout =
    intervals.length >= 4 && draft.voicingLayout !== 'triadSpread'
      ? 'tetraClose'
      : draft.voicingLayout

  const rotated = rotateIntervals(intervals, layout === 'triadSpread' ? 1 : draft.voicingInversion)

  if (layout === 'triadSpread') {
    const anchorIndex = draft.spreadAnchor === 'root' ? 0 : draft.spreadAnchor === 'second' ? 1 : 2
    const anchorInterval = rotated[Math.min(anchorIndex, rotated.length - 1)]!
    const anchorPc = normalizePc(root + anchorInterval)
    const bass = lowestMidiForPc(anchorPc, range.low, range.high)
    const span = range.high - range.low
    const midis: number[] = []
    for (let i = 0; i < rotated.length; i++) {
      const pc = normalizePc(root + rotated[i]!)
      const ratio = rotated.length <= 1 ? 0 : i / (rotated.length - 1)
      let target = bass + Math.round(ratio * span)
      while (normalizePc(target) !== pc && target <= range.high) target += 1
      while (normalizePc(target) !== pc && target >= range.low) target -= 1
      target = clampMidi(Math.max(range.low, Math.min(range.high, target)))
      midis.push(target)
    }
    return [...new Set(midis)].sort((a, b) => a - b)
  }

  const bassPc = normalizePc(root + rotated[0]!)
  let bass = lowestMidiForPc(bassPc, range.low, range.high)
  const midis: number[] = [bass]
  for (let i = 1; i < rotated.length; i++) {
    const pc = normalizePc(root + rotated[i]!)
    let next = bass + 1
    while (next <= range.high && normalizePc(next) !== pc) next += 1
    if (next > range.high) next = bass + 12
    while (next <= range.high && normalizePc(next) !== pc) next += 1
    if (next > range.high) next = lowestMidiForPc(pc, range.low, range.high)
    midis.push(clampMidi(next))
    bass = next
  }
  return [...new Set(midis)].sort((a, b) => a - b)
}

export function overOptionsForDraft(
  keyLabel: string,
  draft: LeadSheetChordDraft
): { pc: number; label: string }[] {
  const pcs = pitchClassesFromDraft(draft)
  return pcs.map((pc) => ({ pc, label: pitchClassName(keyLabel, pc) }))
}

export function applyOverFromLowest(draft: LeadSheetChordDraft): LeadSheetChordDraft {
  const bass = bassPcFromMidis(draft.midis)
  const root = rootPcFromDraft(draft)
  const overPc = bass !== null && bass !== root ? bass : null
  return { ...draft, overPc }
}

export function shiftDraftMidi(
  draft: LeadSheetChordDraft,
  midi: number,
  direction: -1 | 1
): LeadSheetChordDraft {
  const delta = direction * 12
  const midis = draft.midis.map((m) => (m === midi ? clampMidi(m + delta) : m))
  const next = { ...draft, midis: [...new Set(midis)].sort((a, b) => a - b) }
  return applyOverFromLowest(next)
}

const TEXT_RE =
  /^([A-Ga-g])(#|b)?(maj7|m7|m|dim|maj|min|minor|major|7)?(?:([+\d]+))?(?:\/([A-Ga-g])(#|b)?)?$/

export function parseChordTextInput(text: string): Partial<LeadSheetChordDraft> | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  const m = TEXT_RE.exec(trimmed)
  if (!m) return null
  const letter = m[1]!.toUpperCase() as ChordLetter
  const acc = m[2]
  const qual = m[3]?.toLowerCase() ?? ''
  const slashLetter = m[5]
  const slashAcc = m[6]
  let accidental: ChordAccidental = 'natural'
  if (acc === '#') accidental = 'sharp'
  if (acc === 'b') accidental = 'flat'
  let quality: ChordQualityUi = 'major'
  if (qual === 'm' || qual === 'min' || qual === 'minor') quality = 'minor'
  else if (qual === 'maj7') quality = 'maj7'
  else if (qual === 'dim') quality = 'dim'
  let overPc: number | null = null
  if (slashLetter) {
    let pc = LETTER_PC[slashLetter.toUpperCase() as ChordLetter]
    if (slashAcc === '#') pc += 1
    if (slashAcc === 'b') pc -= 1
    overPc = normalizePc(pc)
  }
  return {
    textInput: trimmed,
    letter,
    accidental,
    quality,
    overPc,
  }
}

export function draftFromMidis(
  keyLabel: string,
  cellStartTick: number,
  midis: readonly number[]
): LeadSheetChordDraft {
  let draft = defaultChordDraft(cellStartTick)
  if (midis.length === 0) return draft
  const symbol = chordSymbolForMidis(keyLabel, midis) ?? 'C'
  const parsed = parseChordTextInput(symbol.replace('maj7', 'maj7').split('/')[0] ?? symbol)
  if (parsed) {
    draft = { ...draft, ...parsed, textInput: symbol }
  }
  const bass = bassPcFromMidis(midis)
  const root = rootPcFromDraft(draft)
  if (bass !== null && bass !== root) draft = { ...draft, overPc: bass }
  draft = { ...draft, midis: [...midis].sort((a, b) => a - b) }
  if (draft.midis.length >= 4) {
    draft = { ...draft, voicingLayout: 'tetraClose' }
  }
  return draft
}

const HARMONIC_KEYS = new Set([
  'textInput',
  'letter',
  'accidental',
  'quality',
  'extensions',
  'overPc',
  'voicingLayout',
  'voicingInversion',
  'spreadAnchor',
  'octaveRangeId',
])

export function patchLeadSheetChordDraft(
  keyLabel: string,
  draft: LeadSheetChordDraft,
  patch: Partial<LeadSheetChordDraft>
): LeadSheetChordDraft {
  let next: LeadSheetChordDraft = { ...draft, ...patch }
  if (patch.voicingLayout === 'triadSpread') {
    const range = SPREAD_OCTAVE_RANGES.some((r) => r.id === next.octaveRangeId)
      ? next.octaveRangeId
      : SPREAD_OCTAVE_RANGES[0]!.id
    next = { ...next, octaveRangeId: range }
  }
  if (patch.voicingLayout === 'triadClose' || patch.voicingLayout === 'tetraClose') {
    const range = CLOSE_OCTAVE_RANGES.some((r) => r.id === next.octaveRangeId)
      ? next.octaveRangeId
      : CLOSE_OCTAVE_RANGES[0]!.id
    next = { ...next, octaveRangeId: range }
  }

  let recompute = false
  for (const key of Object.keys(patch)) {
    if (HARMONIC_KEYS.has(key)) recompute = true
  }

  if (patch.textInput !== undefined && patch.textInput !== draft.textInput) {
    const parsed = parseChordTextInput(patch.textInput)
    if (parsed) next = { ...next, ...parsed, textInput: patch.textInput }
    recompute = true
  }

  if (!recompute && patch.midis === undefined && patch.selectedMidi !== undefined) {
    return next
  }

  if (recompute) {
    if (next.overPc !== null && !pitchClassesFromDraft(next).includes(next.overPc)) {
      next = { ...next, overPc: null }
    }
    next = { ...next, midis: computeVoicingMidis(next) }
    if (next.overPc !== null) {
      next = applySlashBass(next, next.overPc)
    } else {
      next = applyOverFromLowest(next)
    }
    next = { ...next, textInput: symbolPreviewFromDraft(keyLabel, next) }
  }
  return next
}

function applySlashBass(draft: LeadSheetChordDraft, overPc: number): LeadSheetChordDraft {
  if (draft.midis.length === 0) return draft
  const samePc = draft.midis.filter((m) => normalizePc(m) === overPc)
  const bass = samePc.length > 0 ? Math.min(...samePc) : lowestMidiForPc(overPc, 36, 84)
  const others = draft.midis.filter((m) => normalizePc(m) !== overPc)
  const midis = [clampMidi(bass), ...others].sort((a, b) => a - b)
  return { ...draft, midis: [...new Set(midis)].sort((a, b) => a - b), overPc }
}

export function midiStaffLabel(midi: number): string {
  return midiToNoteName(midi)
}

export function qualityToLeadChord(quality: ChordQualityUi): LeadChordQuality {
  return UI_TO_LEAD_QUALITY[quality]
}
