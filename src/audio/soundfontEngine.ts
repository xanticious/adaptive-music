import * as Tone from 'tone'
import { WorkletSynthesizer } from 'spessasynth_lib'
import workletProcessorUrl from 'spessasynth_lib/dist/spessasynth_processor.min.js?url'
import type { InstrumentRole } from './patterns'

/** General MIDI programs (GeneralUser GS). */
const GM_PROGRAM: Partial<Record<InstrumentRole, number>> = {
  melody: 80,
  bass: 33,
  harmony: 48,
  strings_pad: 48,
  cello: 42,
  horns: 61,
  organ: 19,
  synth_lead: 81,
  woodwinds: 73,
  sax: 65,
  tutti: 61,
}

const MELODY_CHANNEL = 0
const BASS_CHANNEL = 1
const HARMONY_CHANNEL = 2
const PAD_CHANNEL = 3
const CELLO_CHANNEL = 4
const HORNS_CHANNEL = 5
const ORGAN_CHANNEL = 6
const LEAD_CHANNEL = 7
const WOOD_CHANNEL = 8
const DRUM_CHANNEL = 9
const TUTTI_CHANNEL = 10

const ROLE_CHANNEL: Partial<Record<InstrumentRole, number>> = {
  melody: MELODY_CHANNEL,
  bass: BASS_CHANNEL,
  harmony: HARMONY_CHANNEL,
  strings_pad: PAD_CHANNEL,
  cello: CELLO_CHANNEL,
  horns: HORNS_CHANNEL,
  organ: ORGAN_CHANNEL,
  synth_lead: LEAD_CHANNEL,
  woodwinds: WOOD_CHANNEL,
  sax: WOOD_CHANNEL,
  tutti: TUTTI_CHANNEL,
  kick: DRUM_CHANNEL,
  hat: DRUM_CHANNEL,
  snare: DRUM_CHANNEL,
}

const DRUM_NOTE: Partial<Record<InstrumentRole, number>> = {
  kick: 36,
  snare: 38,
  hat: 42,
}

export const SOUNDFONT_URL = '/data/soundfonts/GeneralUser-GS.sf2'

function nativeAudioContext(): AudioContext {
  const toneContext = Tone.getContext()
  const raw = toneContext.rawContext
  if (raw instanceof AudioContext) return raw
  throw new Error(
    'Tone.js does not have a live AudioContext yet — call init from a Start click after Tone.getContext()'
  )
}

export class SoundfontEngine {
  private synth: WorkletSynthesizer | null = null
  private outputGain: Tone.Gain | null = null
  private ready = false
  private loadError: string | null = null
  private programsSet = new Set<number>()

  get isReady(): boolean {
    return this.ready
  }

  get statusMessage(): string {
    if (this.ready) return 'GeneralUser GS loaded'
    if (this.loadError) return this.loadError
    return 'Soundfont not loaded (using synth fallback)'
  }

  async init(masterDestination: Tone.Gain): Promise<void> {
    if (this.synth) return

    const toneContext = Tone.getContext()
    const audioContext = nativeAudioContext()

    await toneContext.addAudioWorkletModule(workletProcessorUrl)

    const synth = new WorkletSynthesizer(audioContext)
    await synth.isReady
    this.synth = synth

    this.outputGain = masterDestination
    const destNode = masterDestination.input
    if (!(destNode instanceof AudioNode)) {
      throw new Error('Master gain has no native AudioNode input')
    }
    synth.connect(destNode)

    for (const [ch, program] of [
      [MELODY_CHANNEL, GM_PROGRAM.melody],
      [BASS_CHANNEL, GM_PROGRAM.bass],
      [HARMONY_CHANNEL, GM_PROGRAM.harmony],
      [PAD_CHANNEL, GM_PROGRAM.strings_pad],
      [CELLO_CHANNEL, GM_PROGRAM.cello],
      [HORNS_CHANNEL, GM_PROGRAM.horns],
      [ORGAN_CHANNEL, GM_PROGRAM.organ],
      [LEAD_CHANNEL, GM_PROGRAM.synth_lead],
      [WOOD_CHANNEL, GM_PROGRAM.woodwinds],
      [TUTTI_CHANNEL, GM_PROGRAM.tutti],
    ] as const) {
      if (program !== undefined) synth.programChange(ch, program)
    }

    try {
      const res = await fetch(SOUNDFONT_URL)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const buf = await res.arrayBuffer()
      await synth.soundBankManager.addSoundBank(buf, 'generaluser')
      this.ready = true
      this.loadError = null
    } catch (e) {
      this.loadError = `GeneralUser GS missing — place GeneralUser-GS.sf2 in data/soundfonts/ (${String(e)})`
      console.warn(this.loadError)
    }
  }

  setMasterLinear(linear: number): void {
    this.outputGain?.gain.rampTo(linear, 0.05)
  }

  private ensureProgram(channel: number, role: InstrumentRole): void {
    if (!this.synth || channel === DRUM_CHANNEL) return
    const program = GM_PROGRAM[role]
    if (program === undefined) return
    const key = channel * 128 + program
    if (this.programsSet.has(key)) return
    this.synth.programChange(channel, program)
    this.programsSet.add(key)
  }

  playRole(
    role: InstrumentRole,
    midi: number,
    durationSec: number,
    linearGain: number,
    time: number,
    chordSemitones: [number, number, number],
    chordRootMidi?: number
  ): void {
    if (!this.synth || !this.ready) return
    const velocity = Math.max(1, Math.min(127, Math.round(linearGain * 127)))
    const channel = ROLE_CHANNEL[role] ?? MELODY_CHANNEL

    if (role === 'kick' || role === 'hat' || role === 'snare') {
      const drum = DRUM_NOTE[role]!
      this.synth.noteOn(DRUM_CHANNEL, drum, velocity, { time })
      this.synth.noteOff(DRUM_CHANNEL, drum, { time: time + durationSec })
      return
    }

    if (role === 'tutti' && chordRootMidi !== undefined) {
      this.ensureProgram(TUTTI_CHANNEL, role)
      const steps = chordSemitones
      for (const semi of steps) {
        const n = chordRootMidi + semi
        this.synth.noteOn(TUTTI_CHANNEL, n, velocity, { time })
        this.synth.noteOff(TUTTI_CHANNEL, n, { time: time + durationSec })
      }
      return
    }

    this.ensureProgram(channel, role)
    this.synth.noteOn(channel, midi, velocity, { time })
    this.synth.noteOff(channel, midi, { time: time + durationSec })
  }
}