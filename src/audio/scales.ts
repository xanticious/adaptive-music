export type ScaleMode = 'major' | 'minor'

export interface ParsedKey {
  rootMidi: number
  mode: ScaleMode
  label: string
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

const INTERVALS: Record<ScaleMode, readonly number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
}

const ENHARMONIC: Record<string, string> = {
  Db: 'C#',
  Eb: 'D#',
  Gb: 'F#',
  Ab: 'G#',
  Bb: 'A#',
}

export function parseKey(keySignature: string): ParsedKey {
  const trimmed = keySignature.trim()
  const parts = trimmed.split(/\s+/)
  let rootName = parts[0] ?? 'C'
  if (ENHARMONIC[rootName]) rootName = ENHARMONIC[rootName]!
  const modeWord = (parts[1] ?? 'Major').toLowerCase()
  const mode: ScaleMode = modeWord.startsWith('min') ? 'minor' : 'major'
  const idx = NOTE_NAMES.indexOf(rootName as (typeof NOTE_NAMES)[number])
  const rootMidi = idx >= 0 ? 48 + idx : 48
  return { rootMidi, mode, label: trimmed }
}

export function degreeToMidi(key: ParsedKey, degree: number, octaveOffset = 0): number {
  const intervals = INTERVALS[key.mode]
  const wrap = ((degree % 7) + 7) % 7
  const octaves = Math.floor(degree / 7) + octaveOffset
  return key.rootMidi + intervals[wrap]! + octaves * 12
}

export function chordSemitonesForKey(key: ParsedKey): [number, number, number] {
  if (key.mode === 'minor') return [0, 3, 7]
  return [0, 4, 7]
}

/** @deprecated use chordSemitonesForKey — kept for soundfont tutti calls during migration */
export function chordSemitonesForSong(_songName: string): [number, number, number] {
  return [0, 4, 7]
}

export function parsePitchToMidi(pitch: string): number | null {
  const m = /^([A-Ga-g])([#b]?)(-?\d+)$/.exec(pitch.trim())
  if (!m) return null
  const letter = m[1]!.toUpperCase()
  const acc = m[2] ?? ''
  const octave = Number(m[3])
  let name = letter
  if (acc === '#') name += '#'
  if (acc === 'b') {
    const flatMap: Record<string, string> = {
      C: 'B',
      D: 'C#',
      E: 'D#',
      F: 'E',
      G: 'F#',
      A: 'G#',
      B: 'A#',
    }
    const sharp = flatMap[letter]
    if (!sharp) return null
    name = sharp
  }
  const idx = NOTE_NAMES.indexOf(name as (typeof NOTE_NAMES)[number])
  if (idx < 0) return null
  return (octave + 1) * 12 + idx
}

export function midiToNoteName(midi: number): string {
  const name = NOTE_NAMES[midi % 12]!
  const octave = Math.floor(midi / 12) - 1
  return `${name}${octave}`
}