import { assign, setup } from 'xstate'
import type { ScoreVoice } from '../audio/patterns'
import { MAX_TEMPO, MIN_TEMPO } from '../audio/types'
import type { Quantization } from '../model/qwertyPianoQuant'
import { PIANO_OCTAVE_BASE_DEFAULT, shiftPianoOctaveBase } from '../model/tape'

export type QwertyPianoMachineEvent =
  | { type: 'setInstrument'; role: ScoreVoice }
  | { type: 'setTempo'; bpm: number }
  | { type: 'setTimeSignature'; timeSignature: string }
  | { type: 'setQuantization'; quantization: Quantization }
  | { type: 'setOctaveBase'; base: number }
  | { type: 'octaveDown' }
  | { type: 'octaveUp' }
  | { type: 'keyPress'; midi: number }
  | { type: 'keyRelease'; midi: number }
  | { type: 'clearPressed' }
  | { type: 'audio.loading' }
  | { type: 'audio.ready'; statusLine: string }
  | { type: 'audio.error'; message: string }

export type QwertyPianoAudioGate = 'needsClick' | 'loading' | 'ready' | 'error'

export type QwertyPianoMachineContext = {
  role: ScoreVoice
  tempo: number
  timeSignature: string
  quantization: Quantization
  octaveBase: number
  pressedMidis: number[]
  audioGate: QwertyPianoAudioGate
  audioStatusLine: string | null
}

function toggleMidi(list: number[], midi: number, down: boolean): number[] {
  const set = new Set(list)
  if (down) set.add(midi)
  else set.delete(midi)
  return [...set].sort((a, b) => a - b)
}

export const qwertyPianoMachine = setup({
  types: {} as {
    context: QwertyPianoMachineContext
    events: QwertyPianoMachineEvent
  },
  actions: {
    setInstrument: assign(({ event }) => {
      if (event.type !== 'setInstrument') return {}
      return { role: event.role }
    }),
    setTempo: assign(({ event }) => {
      if (event.type !== 'setTempo') return {}
      const bpm = Math.round(event.bpm)
      return { tempo: Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, bpm)) }
    }),
    setTimeSignature: assign(({ event }) => {
      if (event.type !== 'setTimeSignature') return {}
      return { timeSignature: event.timeSignature }
    }),
    setQuantization: assign(({ event }) => {
      if (event.type !== 'setQuantization') return {}
      return { quantization: event.quantization }
    }),
    setOctaveBase: assign(({ event }) => {
      if (event.type !== 'setOctaveBase') return {}
      return { octaveBase: event.base }
    }),
    octaveDown: assign(({ context }) => ({
      octaveBase: shiftPianoOctaveBase(context.octaveBase, -12),
    })),
    octaveUp: assign(({ context }) => ({
      octaveBase: shiftPianoOctaveBase(context.octaveBase, 12),
    })),
    keyPress: assign(({ event, context }) => {
      if (event.type !== 'keyPress') return {}
      return { pressedMidis: toggleMidi(context.pressedMidis, event.midi, true) }
    }),
    keyRelease: assign(({ event, context }) => {
      if (event.type !== 'keyRelease') return {}
      return { pressedMidis: toggleMidi(context.pressedMidis, event.midi, false) }
    }),
    clearPressed: assign({ pressedMidis: [] }),
    audioLoading: assign({
      audioGate: 'loading' as QwertyPianoAudioGate,
      audioStatusLine: 'Starting audio…',
    }),
    audioReady: assign(({ event }) => {
      if (event.type !== 'audio.ready') return {}
      return {
        audioGate: 'ready' as QwertyPianoAudioGate,
        audioStatusLine: event.statusLine,
      }
    }),
    audioError: assign(({ event }) => {
      if (event.type !== 'audio.error') return {}
      return {
        audioGate: 'error' as QwertyPianoAudioGate,
        audioStatusLine: event.message,
      }
    }),
  },
}).createMachine({
  id: 'qwertyPiano',
  context: () => ({
    role: 'melody',
    tempo: 60,
    timeSignature: '4/4',
    quantization: 'quarter' as Quantization,
    octaveBase: PIANO_OCTAVE_BASE_DEFAULT,
    pressedMidis: [],
    audioGate: 'needsClick',
    audioStatusLine: null,
  }),
  on: {
    setInstrument: { actions: 'setInstrument' },
    setTempo: { actions: 'setTempo' },
    setTimeSignature: { actions: 'setTimeSignature' },
    setQuantization: { actions: 'setQuantization' },
    setOctaveBase: { actions: 'setOctaveBase' },
    octaveDown: { actions: 'octaveDown' },
    octaveUp: { actions: 'octaveUp' },
    keyPress: { actions: 'keyPress' },
    keyRelease: { actions: 'keyRelease' },
    clearPressed: { actions: 'clearPressed' },
    'audio.loading': { actions: 'audioLoading' },
    'audio.ready': { actions: 'audioReady' },
    'audio.error': { actions: 'audioError' },
  },
})
