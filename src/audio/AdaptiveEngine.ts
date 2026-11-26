import * as Tone from 'tone'
import Soundfont, { type Player } from 'soundfont-player'
import type { SfxId, Mood } from './types'
import { DEFAULT_TEMPO, MAX_LAYERS, MIN_LAYERS } from './types'
import {
  buildLoopPattern,
  LOOP_TICKS,
  resolveNotePitch,
  type InstrumentRole,
  type ScheduledNote,
} from './patterns'
import { midiToNoteName } from './scales'

type InstrumentMap = Record<InstrumentRole, Player | null>

const ROLE_INSTRUMENTS: Record<InstrumentRole, string> = {
  bed: 'string_ensemble_1',
  melody: 'flute',
  timpani: 'timpani',
  cymbal: 'synth_drum',
  harmony: 'french_horn',
  strings: 'cello',
  brass: 'trumpet',
}

export type EngineState = {
  playing: boolean
  ready: boolean
  tempo: number
  layers: number
  mood: Mood
  moodIndex: number
  bar: number
}

export class AdaptiveEngine {
  private instruments: InstrumentMap = {
    bed: null,
    melody: null,
    timpani: null,
    cymbal: null,
    harmony: null,
    strings: null,
    brass: null,
  }

  private pattern: ScheduledNote[] = buildLoopPattern('major')
  private scheduledEventIds: number[] = []
  private tickCounter = 0
  private loopPosition = 0

  state: EngineState = {
    playing: false,
    ready: false,
    tempo: DEFAULT_TEMPO,
    layers: 1,
    mood: 'major',
    moodIndex: 0,
    bar: 0,
  }

  onStateChange?: (state: EngineState) => void

  private notify() {
    this.onStateChange?.({ ...this.state })
  }

  async init(): Promise<void> {
    if (this.state.ready) return

    await Tone.start()
    const ac = Tone.getContext().rawContext as AudioContext

    const entries = Object.entries(ROLE_INSTRUMENTS) as [InstrumentRole, string][]
    const loaded = await Promise.all(
      entries.map(async ([role, name]) => {
        const player = await Soundfont.instrument(ac, name, { soundfont: 'MusyngKite' })
        return [role, player] as const
      })
    )

    for (const [role, player] of loaded) {
      this.instruments[role] = player
    }

    Tone.getTransport().bpm.value = this.state.tempo
  }

  private sixteenthDuration(): number {
    return Tone.Time('16n').toSeconds()
  }

  async start(): Promise<void> {
    if (!this.state.ready) {
      await this.init()
      this.state.ready = true
    }

    this.pattern = buildLoopPattern(this.state.mood)
    this.clearSchedule()
    this.tickCounter = 0
    this.loopPosition = 0

    const interval = this.sixteenthDuration()
    const id = Tone.getTransport().scheduleRepeat((time) => {
      this.onTick(time, interval)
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
    this.notify()
  }

  private clearSchedule(): void {
    for (const id of this.scheduledEventIds) {
      Tone.getTransport().clear(id)
    }
    this.scheduledEventIds = []
  }

  private onTick(time: number, interval: number): void {
    const layer = this.state.layers
    const mood = this.state.mood
    const tickInLoop = this.loopPosition % LOOP_TICKS
    this.state.bar = Math.floor(tickInLoop / 16) + 1

    const due = this.pattern.filter(
      (n) => n.tick === tickInLoop && n.minLayer <= layer && layer > 0
    )

    for (const note of due) {
      const midi = resolveNotePitch(mood, note)
      const player = this.instruments[note.role]
      if (!player) continue
      const noteName = midiToNoteName(midi)
      const duration = note.duration * interval
      const gain = note.gain ?? 0.5
      player.play(noteName, time, { duration, gain })
    }

    this.loopPosition++
    if (this.loopPosition % 16 === 1) {
      this.notify()
    }
    this.tickCounter++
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

  cycleMood(): void {
    const moods: Mood[] = [
      'major',
      'natural minor',
      'dorian',
      'phrygian',
      'lydian',
      'mixolydian',
      'harmonic minor',
    ]
    this.state.moodIndex = (this.state.moodIndex + 1) % moods.length
    this.state.mood = moods[this.state.moodIndex]!
    this.pattern = buildLoopPattern(this.state.mood)
    this.notify()
  }

  setMoodByIndex(index: number): void {
    const moods: Mood[] = [
      'major',
      'natural minor',
      'dorian',
      'phrygian',
      'lydian',
      'mixolydian',
      'harmonic minor',
    ]
    this.state.moodIndex = Math.max(0, Math.min(moods.length - 1, index))
    this.state.mood = moods[this.state.moodIndex]!
    this.pattern = buildLoopPattern(this.state.mood)
    this.notify()
  }

  playSfx(id: SfxId): void {
    const when = Tone.now()
    const ac = Tone.getContext().rawContext as AudioContext

    const play = (role: InstrumentRole, midi: number, duration: number, gain: number) => {
      const player = this.instruments[role]
      if (player) {
        player.play(midiToNoteName(midi), when, { duration, gain })
        return
      }
      void Soundfont.instrument(ac, ROLE_INSTRUMENTS[role], { soundfont: 'MusyngKite' }).then(
        (p) => {
          this.instruments[role] = p
          p.play(midiToNoteName(midi), when, { duration, gain })
        }
      )
    }

    const root = resolveNotePitch(this.state.mood, {
      tick: 0,
      minLayer: 0,
      role: 'bed',
      degree: 0,
      duration: 0.5,
    })

    switch (id) {
      case 1:
        play('timpani', root - 12, 0.6, 0.85)
        break
      case 2:
        play('cymbal', 60, 2.0, 0.6)
        break
      case 3:
        play('brass', root + 12, 0.35, 0.7)
        play('harmony', root + 7, 0.35, 0.55)
        break
      case 4: {
        for (let i = 0; i < 5; i++) {
          play('melody', root + i * 2, 0.25, 0.35)
        }
        break
      }
      case 5:
        play('brass', root - 5, 0.9, 0.75)
        play('bed', root - 12, 0.9, 0.4)
        break
    }
  }
}