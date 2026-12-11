import * as Tone from 'tone'
import { WorkletSynthesizer } from 'spessasynth_lib'
import workletProcessorUrl from 'spessasynth_lib/dist/spessasynth_processor.min.js?url'
import { generalUserSoundfontUrl, isSoundfontBinary } from './soundfontAsset'
import { gmProgramForVoice, ROLE_DRUM_NOTE, ROLE_GM_PROGRAM } from './instrumentNames'
import type { InstrumentRole, ScoreVoice } from './patterns'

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

const DRUM_NOTE = ROLE_DRUM_NOTE

export const SOUNDFONT_URL = generalUserSoundfontUrl()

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

    const audioContext = Tone.getContext().rawContext as AudioContext
    if (!(audioContext instanceof globalThis.AudioContext)) {
      throw new Error('Soundfont init requires a native AudioContext on Tone')
    }
    if (!audioContext.audioWorklet) {
      throw new Error('AudioWorklet is only available on https or localhost')
    }
    await audioContext.audioWorklet.addModule(workletProcessorUrl)

    const synth = new WorkletSynthesizer(audioContext)
    await synth.isReady
    this.synth = synth

    this.outputGain = masterDestination
    const destNode = masterDestination.input
    if (
      destNode === undefined ||
      typeof destNode !== 'object' ||
      typeof (destNode as AudioNode).connect !== 'function'
    ) {
      throw new Error('Master gain has no audio node input')
    }
    synth.connect(destNode as AudioNode)

    for (const [ch, program] of [
      [MELODY_CHANNEL, ROLE_GM_PROGRAM.melody],
      [BASS_CHANNEL, ROLE_GM_PROGRAM.bass],
      [HARMONY_CHANNEL, ROLE_GM_PROGRAM.harmony],
      [PAD_CHANNEL, ROLE_GM_PROGRAM.strings_pad],
      [CELLO_CHANNEL, ROLE_GM_PROGRAM.cello],
      [HORNS_CHANNEL, ROLE_GM_PROGRAM.horns],
      [ORGAN_CHANNEL, ROLE_GM_PROGRAM.organ],
      [LEAD_CHANNEL, ROLE_GM_PROGRAM.synth_lead],
      [WOOD_CHANNEL, ROLE_GM_PROGRAM.woodwinds],
      [TUTTI_CHANNEL, ROLE_GM_PROGRAM.tutti],
    ] as const) {
      if (program !== undefined) synth.programChange(ch, program)
    }

    try {
      const res = await fetch(generalUserSoundfontUrl())
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${generalUserSoundfontUrl()}`)
      const buf = await res.arrayBuffer()
      if (!isSoundfontBinary(buf)) {
        throw new Error(
          'Response was not a .sf2 file (got HTML?). Put GeneralUser-GS.sf2 in data/soundfonts/'
        )
      }
      await synth.soundBankManager.addSoundBank(buf, 'generaluser')
      this.ready = true
      this.loadError = null
    } catch (e) {
      this.loadError = `GeneralUser GS missing — run npm run fetch:soundfont or add data/soundfonts/GeneralUser-GS.sf2 (${String(e)})`
      console.warn(this.loadError)
    }
  }

  setMasterLinear(linear: number): void {
    this.outputGain?.gain.rampTo(linear, 0.05)
  }

  private ensureProgramNumber(channel: number, program: number): void {
    if (!this.synth || channel === DRUM_CHANNEL) return
    const key = channel * 128 + program
    if (this.programsSet.has(key)) return
    this.synth.programChange(channel, program)
    this.programsSet.add(key)
  }

  private ensureProgramForVoice(channel: number, voice: ScoreVoice): void {
    const program = gmProgramForVoice(voice)
    if (program === null) return
    this.ensureProgramNumber(channel, program)
  }

  playRole(
    role: ScoreVoice,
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
      this.ensureProgramForVoice(TUTTI_CHANNEL, role)
      const steps = chordSemitones
      for (const semi of steps) {
        const n = chordRootMidi + semi
        this.synth.noteOn(TUTTI_CHANNEL, n, velocity, { time })
        this.synth.noteOff(TUTTI_CHANNEL, n, { time: time + durationSec })
      }
      return
    }

    this.ensureProgramForVoice(channel, role)
    this.synth.noteOn(channel, midi, velocity, { time })
    this.synth.noteOff(channel, midi, { time: time + durationSec })
  }

  startRoleNote(role: ScoreVoice, midi: number, linearGain: number, time: number): void {
    if (!this.synth || !this.ready) return
    const velocity = Math.max(1, Math.min(127, Math.round(linearGain * 127)))
    const channel = ROLE_CHANNEL[role] ?? MELODY_CHANNEL

    if (role === 'kick' || role === 'hat' || role === 'snare') {
      const drum = DRUM_NOTE[role]!
      this.synth.noteOn(DRUM_CHANNEL, drum, velocity, { time })
      return
    }

    this.ensureProgramForVoice(channel, role)
    this.synth.noteOn(channel, midi, velocity, { time })
  }

  stopRoleNote(role: ScoreVoice, midi: number, time: number): void {
    if (!this.synth || !this.ready) return
    const channel = ROLE_CHANNEL[role] ?? MELODY_CHANNEL

    if (role === 'kick' || role === 'hat' || role === 'snare') {
      const drum = DRUM_NOTE[role]!
      this.synth.noteOff(DRUM_CHANNEL, drum, { time })
      return
    }

    this.synth.noteOff(channel, midi, { time })
  }
}
