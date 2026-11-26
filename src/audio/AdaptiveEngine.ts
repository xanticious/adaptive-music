import * as Tone from 'tone'
import type { SfxId, Mood } from './types'
import { DEFAULT_TEMPO, MAX_LAYERS, MIN_LAYERS, MOODS } from './types'
import {
  buildLoopPattern,
  LOOP_TICKS,
  resolveNotePitch,
  TICKS_PER_BAR_CONST,
  type InstrumentRole,
  type ScheduledNote,
} from './patterns'
import { buildInterludePattern } from './interlude'
import { getMoodProfile } from './moodConfig'
import { degreeToMidi, midiToNoteName } from './scales'
import { playGameSfx, initGameSfx } from './gameSfx'
import {
  clamp01,
  defaultLayerVolumeArray,
  DEFAULT_MASTER_VOLUME,
  DEFAULT_SFX_VOLUME,
  type MixLayer,
} from './layerMix'

export type EngineState = {
  playing: boolean
  ready: boolean
  tempo: number
  layers: number
  mood: Mood
  moodIndex: number
  pendingMood: Mood | null
  interlude: boolean
  interludeTarget: Mood | null
  bar: number
  beat: number
  layerVolumes: number[]
  masterVolume: number
}

type SynthKit = {
  masterGain: Tone.Gain
  layerGains: Tone.Gain[]
  melody: Tone.Synth
  harmony: Tone.PolySynth
  bass: Tone.Synth
  tutti: Tone.PolySynth
  kick: Tone.MembraneSynth
  kickFill: Tone.MembraneSynth
  hat: Tone.MetalSynth
  hatFill: Tone.MetalSynth
  snare: Tone.NoiseSynth
  heartbeat: Tone.Synth
  pad: Tone.PolySynth
  padFade: Tone.Gain
  sfxGain: Tone.Gain
}

const BASE_DB: Record<InstrumentRole, number> = {
  melody: -10,
  kick: -6,
  hat: -22,
  snare: -12,
  harmony: -16,
  bass: -12,
  tutti: -18,
}

export class AdaptiveEngine {
  private kit: SynthKit | null = null
  private pattern: ScheduledNote[] = buildLoopPattern(MOODS[0])
  private interludePattern: ScheduledNote[] = []
  private scheduledEventIds: number[] = []
  private loopPosition = 0

  private activeMood: Mood = MOODS[0]
  private pendingMood: Mood | null = null
  private interludePhase: 'none' | 'playing' = 'none'
  private interludeFrom: Mood = MOODS[0]
  private interludeTo: Mood = MOODS[0]

  private padBarIndex = 0
  private lastLayers = 0

  state: EngineState = {
    playing: false,
    ready: false,
    tempo: DEFAULT_TEMPO,
    layers: 1,
    mood: MOODS[0],
    moodIndex: 0,
    pendingMood: null,
    interlude: false,
    interludeTarget: null,
    bar: 0,
    beat: 1,
    layerVolumes: defaultLayerVolumeArray(),
    masterVolume: DEFAULT_MASTER_VOLUME,
  }

  onStateChange?: (state: EngineState) => void

  private notify() {
    this.state.mood = this.activeMood
    this.state.pendingMood = this.pendingMood
    this.state.interlude = this.interludePhase === 'playing'
    this.state.interludeTarget =
      this.interludePhase === 'playing'
        ? this.interludeTo
        : this.pendingMood && this.pendingMood !== this.activeMood
          ? this.pendingMood
          : null
    this.onStateChange?.({ ...this.state, layerVolumes: [...this.state.layerVolumes] })
  }

  private mixLayerForNote(note: ScheduledNote): MixLayer {
    const layer = note.minLayer
    if (layer >= 1 && layer <= 8) return layer as MixLayer
    return 3
  }

  private noteLevelDb(note: ScheduledNote, role: InstrumentRole): number {
    const linear = (note.gain ?? 0.5) * (this.state.layerVolumes[this.mixLayerForNote(note)] ?? 1)
    const base = BASE_DB[role]
    return base + Tone.gainToDb(linear)
  }

  private createKit(): SynthKit {
    const masterGain = new Tone.Gain(this.state.masterVolume).toDestination()
    const layerGains = Array.from({ length: 9 }, () => new Tone.Gain(1))
    for (let i = 1; i <= 8; i++) {
      layerGains[i]!.gain.value = this.state.layerVolumes[i] ?? 1
      layerGains[i]!.connect(masterGain)
    }

    const sfxGain = new Tone.Gain(DEFAULT_SFX_VOLUME).connect(masterGain)
    initGameSfx(sfxGain)

    const padFade = new Tone.Gain(0)
    padFade.connect(layerGains[2]!)

    const pad = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 1.4, decay: 0.4, sustain: 0.85, release: 2.8 },
    }).connect(padFade)
    pad.volume.value = -14

    const melody = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.02, decay: 0.25, sustain: 0.15, release: 0.2 },
    }).connect(layerGains[3]!)
    melody.volume.value = BASE_DB.melody

    const harmony = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.05, decay: 0.35, sustain: 0.2, release: 0.4 },
    }).connect(layerGains[6]!)
    harmony.volume.value = BASE_DB.harmony

    const bass = new Tone.Synth({
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.02, decay: 0.25, sustain: 0.5, release: 0.15 },
    }).connect(layerGains[7]!)
    bass.volume.value = BASE_DB.bass

    const tutti = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'square' },
      envelope: { attack: 0.01, decay: 0.2, sustain: 0.05, release: 0.25 },
    }).connect(layerGains[8]!)
    tutti.volume.value = BASE_DB.tutti

    const kick = new Tone.MembraneSynth({
      pitchDecay: 0.04,
      envelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.05 },
    }).connect(layerGains[4]!)
    kick.volume.value = BASE_DB.kick

    const kickFill = new Tone.MembraneSynth({
      pitchDecay: 0.04,
      envelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.05 },
    }).connect(layerGains[5]!)
    kickFill.volume.value = BASE_DB.kick

    const hat = new Tone.MetalSynth({
      envelope: { attack: 0.001, decay: 0.05, release: 0.01 },
      harmonicity: 5.1,
      modulationIndex: 32,
    }).connect(layerGains[4]!)
    hat.volume.value = BASE_DB.hat

    const hatFill = new Tone.MetalSynth({
      envelope: { attack: 0.001, decay: 0.05, release: 0.01 },
      harmonicity: 5.1,
      modulationIndex: 32,
    }).connect(layerGains[5]!)
    hatFill.volume.value = BASE_DB.hat

    const snare = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.05 },
    }).connect(layerGains[5]!)
    snare.volume.value = BASE_DB.snare

    const heartbeat = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.04 },
    }).connect(layerGains[1]!)
    heartbeat.volume.value = -18

    return {
      masterGain,
      layerGains,
      melody,
      harmony,
      bass,
      tutti,
      kick,
      kickFill,
      hat,
      hatFill,
      snare,
      heartbeat,
      pad,
      padFade,
      sfxGain,
    }
  }

  async init(): Promise<void> {
    if (this.state.ready) return
    await Tone.start()
    this.kit = this.createKit()
    Tone.getTransport().bpm.value = this.state.tempo
  }

  async start(): Promise<void> {
    if (!this.state.ready) {
      await this.init()
      this.state.ready = true
    }

    this.pattern = buildLoopPattern(this.activeMood)
    this.clearSchedule()
    this.loopPosition = 0
    this.padBarIndex = 0

    const id = Tone.getTransport().scheduleRepeat((time) => {
      this.onTick(time)
    }, '16n')

    this.scheduledEventIds.push(id)

    if (!this.state.playing) {
      await Tone.getTransport().start()
      this.state.playing = true
      this.notify()
    }
  }

  stop(): void {
    this.clearSchedule()
    Tone.getTransport().stop()
    Tone.getTransport().position = 0
    this.state.playing = false
    this.state.bar = 0
    this.state.beat = 1
    this.interludePhase = 'none'
    this.pendingMood = null
    this.loopPosition = 0
    if (this.kit) {
      this.kit.padFade.gain.rampTo(0, 0.3)
    }
    this.notify()
  }

  private clearSchedule(): void {
    for (const id of this.scheduledEventIds) {
      Tone.getTransport().clear(id)
    }
    this.scheduledEventIds = []
  }

  private sixteenthSeconds(): number {
    return Tone.Time('16n').toSeconds()
  }

  private updatePadAudibility(time: number): void {
    if (!this.kit) return
    const envelope =
      this.state.layers >= 2 ? getMoodProfile(this.activeMood).padBrightness * 0.35 : 0
    this.kit.padFade.gain.rampTo(envelope, 0.6, time)
  }

  private schedulePadChord(time: number): void {
    if (!this.kit) return
    const profile = getMoodProfile(this.activeMood)
    const chordDegrees = profile.progression[this.padBarIndex % profile.progression.length]!
    const notes = chordDegrees.map((d) =>
      Tone.Frequency(degreeToMidi(this.activeMood, d, -1), 'midi').toNote()
    )
    this.kit.pad.triggerAttackRelease(notes, '1m', time)
    this.padBarIndex++
  }

  private onBarBoundary(time: number): void {
    this.schedulePadChord(time)
    this.updatePadAudibility(time)

    if (this.interludePhase === 'playing') {
      this.activeMood = this.interludeTo
      this.state.moodIndex = MOODS.indexOf(this.activeMood)
      this.pattern = buildLoopPattern(this.activeMood)
      this.pendingMood = null
      this.interludePhase = 'none'
      this.interludePattern = []
      this.notify()
    } else if (this.pendingMood && this.pendingMood !== this.activeMood) {
      this.interludeFrom = this.activeMood
      this.interludeTo = this.pendingMood
      this.interludePattern = buildInterludePattern(this.interludeFrom, this.interludeTo)
      this.interludePhase = 'playing'
      this.notify()
    }
  }

  private onTick(time: number): void {
    const layer = this.state.layers
    const tickInLoop = this.loopPosition % LOOP_TICKS
    const tickInBar = tickInLoop % TICKS_PER_BAR_CONST
    const bar = Math.floor(tickInLoop / TICKS_PER_BAR_CONST) + 1
    const beat = Math.floor(tickInBar / 4) + 1
    this.state.bar = bar
    this.state.beat = beat

    if (tickInLoop % TICKS_PER_BAR_CONST === 0) {
      this.onBarBoundary(time)
    }

    if (layer !== this.lastLayers) {
      this.updatePadAudibility(time)
      this.lastLayers = layer
    }

    const beatBoundary = tickInBar % 4 === 0

    if (layer === 0) {
      this.loopPosition++
      if (beatBoundary || tickInLoop % TICKS_PER_BAR_CONST === 0) this.notify()
      return
    }

    if (tickInLoop % TICKS_PER_BAR_CONST === 0) this.playHeartbeat(time, 0)
    if (tickInLoop % TICKS_PER_BAR_CONST === 10) this.playHeartbeat(time, -4)

    const inInterlude = this.interludePhase === 'playing'
    const pitchMood = inInterlude ? this.interludeFrom : this.activeMood
    const pool = inInterlude
      ? this.interludePattern
      : this.pattern.filter((n) => !n.interludeOnly)

    const due = pool.filter((n) => n.tick === tickInLoop && n.minLayer <= layer)

    for (const note of due) {
      if (inInterlude && !note.interludeOnly && note.minLayer >= 3) continue
      this.triggerNote(note, pitchMood, time)
    }

    this.loopPosition++
    if (beatBoundary || tickInLoop % TICKS_PER_BAR_CONST === 0) {
      this.notify()
    }
  }

  private playHeartbeat(time: number, detune = 0): void {
    if (!this.kit || this.state.layers < 1) return
    const freq = Tone.Frequency('A5').toFrequency() * Math.pow(2, detune / 12)
    this.kit.heartbeat.frequency.setValueAtTime(freq, time)
    this.kit.heartbeat.triggerAttackRelease(freq, 0.045, time)
  }

  private triggerNote(note: ScheduledNote, pitchMood: Mood, time: number): void {
    if (!this.kit) return
    const midi = resolveNotePitch(pitchMood, note)
    const freq = Tone.Frequency(midi, 'midi').toFrequency()
    const dur = note.duration * this.sixteenthSeconds()
    const layer = this.mixLayerForNote(note)
    const useFillBus = layer >= 5

    switch (note.role) {
      case 'melody':
        this.kit.melody.volume.rampTo(this.noteLevelDb(note, 'melody'), 0.01, time)
        this.kit.melody.triggerAttackRelease(freq, dur, time)
        break
      case 'kick': {
        const k = useFillBus ? this.kit.kickFill : this.kit.kick
        k.volume.rampTo(this.noteLevelDb(note, 'kick'), 0.01, time)
        k.triggerAttackRelease('C1', dur, time)
        break
      }
      case 'hat': {
        const h = useFillBus ? this.kit.hatFill : this.kit.hat
        h.volume.rampTo(this.noteLevelDb(note, 'hat'), 0.01, time)
        h.triggerAttackRelease('32n', time)
        break
      }
      case 'snare':
        this.kit.snare.volume.rampTo(this.noteLevelDb(note, 'snare'), 0.01, time)
        this.kit.snare.triggerAttackRelease(dur, time)
        break
      case 'harmony':
        this.kit.harmony.volume.rampTo(this.noteLevelDb(note, 'harmony'), 0.01, time)
        this.kit.harmony.triggerAttackRelease(midiToNoteName(midi), dur, time)
        break
      case 'bass':
        this.kit.bass.volume.rampTo(this.noteLevelDb(note, 'bass'), 0.01, time)
        this.kit.bass.triggerAttackRelease(midiToNoteName(midi), dur, time)
        break
      case 'tutti':
        this.kit.tutti.volume.rampTo(this.noteLevelDb(note, 'tutti'), 0.01, time)
        this.kit.tutti.triggerAttackRelease(
          [midiToNoteName(midi), midiToNoteName(midi + 4), midiToNoteName(midi + 7)],
          dur,
          time
        )
        break
    }
  }

  setTempo(bpm: number): void {
    this.state.tempo = Math.round(bpm)
    Tone.getTransport().bpm.value = this.state.tempo
    this.notify()
  }

  setLayers(layers: number): void {
    this.state.layers = Math.max(MIN_LAYERS, Math.min(MAX_LAYERS, Math.round(layers)))
    this.notify()
  }

  setMasterVolume(linear: number): void {
    this.state.masterVolume = clamp01(linear)
    this.kit?.masterGain.gain.rampTo(this.state.masterVolume, 0.05)
    this.notify()
  }

  setLayerVolume(layer: MixLayer, linear: number): void {
    const v = clamp01(linear)
    this.state.layerVolumes[layer] = v
    this.kit?.layerGains[layer]?.gain.rampTo(v, 0.05)
    this.notify()
  }

  private queueMood(target: Mood): void {
    if (target === this.activeMood && this.interludePhase === 'none' && !this.pendingMood) {
      return
    }
    if (!this.state.playing) {
      this.applyMoodImmediate(target)
      return
    }
    this.pendingMood = target
    this.state.moodIndex = MOODS.indexOf(target)
    this.notify()
  }

  private applyMoodImmediate(target: Mood): void {
    this.activeMood = target
    this.state.moodIndex = MOODS.indexOf(target)
    this.pattern = buildLoopPattern(target)
    this.pendingMood = null
    this.interludePhase = 'none'
    this.notify()
  }

  cycleMood(): void {
    const next = MOODS[(this.state.moodIndex + 1) % MOODS.length]!
    this.queueMood(next)
  }

  setMoodByIndex(index: number): void {
    const target = MOODS[Math.max(0, Math.min(MOODS.length - 1, index))]!
    this.queueMood(target)
  }

  playSfx(id: SfxId): void {
    playGameSfx(id, this.activeMood)
  }
}