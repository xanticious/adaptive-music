import { pianoMidiForQwertyKey, PIANO_OCTAVE_BASE_DEFAULT } from './tape'

export type KeyboardKeySpec = {
  keyLabel: string
  midi: number
  isBlack: boolean
  x: number
  width: number
}

const WHITE_W = 28
const BLACK_W = 18
const BLACK_H_RATIO = 0.62

function isBlackKey(midi: number): boolean {
  const pc = midi % 12
  return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10
}

const QWERTY_LABELS = [
  'q',
  '2',
  'w',
  '3',
  'e',
  'r',
  '5',
  't',
  '6',
  'y',
  '7',
  'u',
  'i',
  '9',
  'o',
  '0',
  'p',
] as const

export function keyboardLayoutForBase(
  octaveBase: number = PIANO_OCTAVE_BASE_DEFAULT
): KeyboardKeySpec[] {
  const midis = QWERTY_LABELS.map((label) => pianoMidiForQwertyKey(label, octaveBase)).filter(
    (m): m is number => m !== null
  )
  const minMidi = Math.min(...midis)
  const maxMidi = Math.max(...midis)
  let whiteIndex = 0
  const whiteX = new Map<number, number>()
  for (let m = minMidi; m <= maxMidi; m++) {
    if (!isBlackKey(m)) {
      whiteX.set(m, whiteIndex * WHITE_W)
      whiteIndex++
    }
  }
  const keys: KeyboardKeySpec[] = []
  for (const label of QWERTY_LABELS) {
    const midi = pianoMidiForQwertyKey(label, octaveBase)
    if (midi === null) continue
    const black = isBlackKey(midi)
    const x = black ? (whiteX.get(midi - 1) ?? 0) + WHITE_W - BLACK_W / 2 : (whiteX.get(midi) ?? 0)
    keys.push({
      keyLabel: label,
      midi,
      isBlack: black,
      x,
      width: black ? BLACK_W : WHITE_W,
    })
  }
  return keys
}

export function keyboardCanvasWidth(layout: KeyboardKeySpec[]): number {
  if (layout.length === 0) return 0
  const whites = layout.filter((k) => !k.isBlack)
  if (whites.length === 0) return 0
  const last = whites.reduce((a, b) => (a.x > b.x ? a : b))
  return last.x + WHITE_W + 4
}

export const KEYBOARD_HEIGHT = 120
export const KEYBOARD_BLACK_HEIGHT = KEYBOARD_HEIGHT * BLACK_H_RATIO

export function midiToQwertyLabel(midi: number, octaveBase: number): string | null {
  for (const label of QWERTY_LABELS) {
    if (pianoMidiForQwertyKey(label, octaveBase) === midi) return label
  }
  return null
}
