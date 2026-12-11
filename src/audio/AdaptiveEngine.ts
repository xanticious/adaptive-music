import * as Tone from 'tone'
import type { SfxId, SongId } from './types'
import { DEFAULT_TEMPO, MAX_TEMPO, MIN_TIER, MIN_TEMPO } from './types'
import type { SongFileJson } from './songSchema'
import { endingAuditionSeekAt, type EndingAuditionSeek } from '../model/endingAudition'
import type { InstrumentRole, ScheduledNote, ScoreVoice } from './patterns'
import { TICKS_PER_BEAT } from './songTiming'
import { resolveEnding, resolveNoteMidi, resolveTransitionInterlude } from './songCompile'
import { midiToNoteName } from './scales'
import { playGameSfx, initGameSfx } from './gameSfx'
import {
  clamp01,
  defaultTierVolumesForSong,
  DEFAULT_MASTER_VOLUME,
  DEFAULT_SFX_VOLUME,
  interludeMixGain,
  volumeFor,
  type MixInstrument,
  type TierVolumeMap,
} from './tierMix'
import { getSongById, listSongs, songFromJson, type SongEntry } from './songs'
import { SoundfontEngine } from './soundfontEngine'
import { ensureNativeToneAudio, unlockAudioFromUserGesture } from './toneAudioContext'
import { parseScenario, stepHasTiming, stepToTick } from './scenario'
import { barBeatToTick, tickToBarBeat } from './songTiming'

export type PlaybackMode = 'idle' | 'song' | 'tierAudition' | 'endingAudition' | 'partAudition'

export type EndingAuditionStatus = {
  tier: number
  fromBar: number
  at: { bar: number; beat: number }
  clipName: string
}

export type EngineState = {
  playing: boolean
  ready: boolean
  sessionActive: boolean
  playbackMode: PlaybackMode
  tempo: number
  songTempo: number
  auditionTempo: number
  tier: number
  maxTier: number
  songId: SongId
  songName: string
  songDescription: string
  interlude: boolean
  interludeTargetTier: number | null
  interludeClipName: string | null
  ending: boolean
  endingAudition: EndingAuditionStatus | null
  bar: number
  beat: number
  tierVolumes: TierVolumeMap
  masterVolume: number
  soundfontStatus: string
}

const EDITOR_SONG_ID = 'editor:live'

type FallbackSynthKit = {
  masterGain: Tone.Gain
  sfxGain: Tone.Gain
  melody: Tone.Synth
  harmony: Tone.PolySynth
  bass: Tone.Synth
  tutti: Tone.PolySynth
  kick: Tone.MembraneSynth
  hat: Tone.MetalSynth
  snare: Tone.NoiseSynth
}

const BASE_DB: Partial<Record<InstrumentRole, number>> = {
  melody: -10,
  kick: -6,
  hat: -22,
  snare: -12,
  harmony: -16,
  bass: -12,
  tutti: -18,
  strings_pad: -14,
  cello: -14,
  horns: -16,
  organ: -16,
  synth_lead: -12,
  woodwinds: -14,
  sax: -12,
}

function firstSong(): SongEntry {
  const songs = listSongs()
  if (!songs.length) {
    throw new Error('No songs loaded — add JSON under src/songs/')
  }
  return songs[0]!
}

export class AdaptiveEngine {
  private fallback: FallbackSynthKit | null = null
  private soundfont = new SoundfontEngine()
  private interludePattern: ScheduledNote[] = []
  private scheduledEventIds: number[] = []
  private loopPosition = 0
  private scenarioTimeouts: ReturnType<typeof setTimeout>[] = []

  private activeSong: SongEntry = firstSong()
  private interludePhase: 'none' | 'playing' = 'none'
  private interludeToTier = 1
  private interludeEndTick = 0
  private tierBeforeInterlude = 1
  private interludeClipName: string | null = null

  private endPhase: 'none' | 'playing' = 'none'
  private endPattern: ScheduledNote[] = []
  private endFinishTick = 0

  private sessionActive = false
  private songTempo = DEFAULT_TEMPO
  private auditionTempo = DEFAULT_TEMPO

  private playbackMode: PlaybackMode = 'idle'
  private auditionTier = 1
  private endingAuditionSeek: EndingAuditionSeek | null = null
  private endingAuditionAt = { bar: 1, beat: 1 }
  private endingAuditionClipName = ''
  private endingAuditionSwitchTick = 0
  private endingAuditionFinishTick = 0

  private partAuditionTier = 1
  private partAuditionClipId = ''
  private partAuditionClipLibrary: 'interlude' | 'ending' | null = null
  private partRangeStartTick = 0
  private partRangeEndTick = 0
  private partLoop = false
  private partPlayEndingOnStop = false

  state: EngineState = {
    playing: false,
    ready: false,
    sessionActive: false,
    playbackMode: 'idle',
    tempo: DEFAULT_TEMPO,
    songTempo: DEFAULT_TEMPO,
    auditionTempo: DEFAULT_TEMPO,
    tier: 1,
    maxTier: firstSong().compiled.maxTier,
    songId: firstSong().id,
    songName: firstSong().name,
    songDescription: firstSong().description,
    interlude: false,
    interludeTargetTier: null,
    interludeClipName: null,
    ending: false,
    endingAudition: null,
    bar: 0,
    beat: 1,
    tierVolumes: defaultTierVolumesForSong(firstSong().compiled),
    masterVolume: DEFAULT_MASTER_VOLUME,
    soundfontStatus: 'Soundfont not loaded',
  }

  onStateChange?: (state: EngineState) => void

  get compiled() {
    return this.activeSong.compiled
  }

  private loopTicks(): number {
    return this.activeSong.compiled.loopTicks
  }

  private barTicks(): number {
    return this.activeSong.compiled.barTicks
  }

  private tierPattern(tier: number): ScheduledNote[] {
    return this.activeSong.compiled.tiers[tier - 1]?.pattern ?? []
  }

  private notify() {
    this.state.sessionActive = this.sessionActive
    this.state.playbackMode = this.playbackMode
    this.state.songTempo = this.songTempo
    this.state.auditionTempo = this.auditionTempo
    this.state.maxTier = this.activeSong.compiled.maxTier
    this.state.interlude = this.interludePhase === 'playing'
    this.state.interludeTargetTier = this.interludePhase === 'playing' ? this.interludeToTier : null
    this.state.interludeClipName =
      this.interludePhase === 'playing' ? (this.interludeClipName ?? null) : null
    this.state.ending = this.endPhase === 'playing'
    this.state.endingAudition =
      this.playbackMode === 'endingAudition' && this.endingAuditionSeek
        ? {
            tier: this.endingAuditionSeek.tier,
            fromBar: this.endingAuditionSeek.bar,
            at: this.endingAuditionAt,
            clipName: this.endingAuditionClipName,
          }
        : null
    this.state.soundfontStatus = this.soundfont.statusMessage
    this.onStateChange?.({
      ...this.state,
      tierVolumes: structuredClone(this.state.tierVolumes),
    })
  }

  private mixGain(tier: number, role: ScoreVoice, noteGain = 0.5): number {
    const vol = volumeFor(this.state.tierVolumes, tier, role as MixInstrument)
    return (noteGain ?? 0.5) * vol
  }

  private createFallback(): FallbackSynthKit {
    const masterGain = new Tone.Gain(this.state.masterVolume).toDestination()
    const sfxGain = new Tone.Gain(DEFAULT_SFX_VOLUME).connect(masterGain)
    initGameSfx(sfxGain)

    const connectMelodic = (vol: number) => {
      const s = new Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.02, decay: 0.25, sustain: 0.15, release: 0.2 },
      }).connect(masterGain)
      s.volume.value = vol
      return s
    }

    return {
      masterGain,
      sfxGain,
      melody: connectMelodic(BASE_DB.melody ?? -10),
      harmony: new Tone.PolySynth(Tone.Synth).connect(masterGain),
      bass: connectMelodic(BASE_DB.bass ?? -12),
      tutti: new Tone.PolySynth(Tone.Synth).connect(masterGain),
      kick: new Tone.MembraneSynth().connect(masterGain),
      hat: new Tone.MetalSynth().connect(masterGain),
      snare: new Tone.NoiseSynth().connect(masterGain),
    }
  }

  private audioInitialized = false
  private audioInitPromise: Promise<void> | null = null

  get isAudioInitialized(): boolean {
    return this.audioInitialized
  }

  beginAudioFromUserGesture(): Promise<void> {
    if (this.audioInitialized) return Promise.resolve()
    if (this.audioInitPromise) return this.audioInitPromise
    unlockAudioFromUserGesture()
    this.audioInitPromise = this.finishAudioInit().catch((err: unknown) => {
      this.audioInitPromise = null
      throw err
    })
    return this.audioInitPromise
  }

  private async finishAudioInit(): Promise<void> {
    if (this.audioInitialized) return
    await ensureNativeToneAudio()

    this.fallback = this.createFallback()
    Tone.getTransport().bpm.value = this.state.tempo

    await this.ensureSoundfontReady()

    this.audioInitialized = true
    this.notify()
  }

  private async ensureSoundfontReady(): Promise<void> {
    if (this.soundfont.isReady || !this.fallback) return
    try {
      await this.soundfont.init(this.fallback.masterGain)
    } catch (err) {
      console.warn('Soundfont engine unavailable, using synth fallback:', err)
    }
  }

  async init(): Promise<void> {
    return this.beginAudioFromUserGesture()
  }

  async start(): Promise<void> {
    if (
      this.playbackMode === 'tierAudition' ||
      this.playbackMode === 'endingAudition' ||
      this.playbackMode === 'partAudition'
    ) {
      this.haltTransport()
    }
    if (this.playbackMode === 'idle') {
      this.playbackMode = 'song'
    }
    if (this.playbackMode === 'song') {
      this.sessionActive = true
      this.applyTransportTempo(this.songTempo)
    }
    await this.startTransport()
  }

  async startTierAudition(tier: number): Promise<void> {
    this.haltTransport()
    const maxTier = this.activeSong.compiled.maxTier
    const clamped = Math.max(MIN_TIER, Math.min(maxTier, Math.round(tier)))
    this.playbackMode = 'tierAudition'
    this.sessionActive = false
    this.auditionTier = clamped
    this.state.tier = clamped
    this.loopPosition = 0
    this.applyTransportTempo(this.auditionTempo)
    await this.startTransport()
  }

  async startPartTierAudition(
    tier: number,
    start: { bar: number; beat: number; sixteenth?: number },
    end: { bar: number; beat: number; sixteenth?: number } | null,
    loop: boolean,
    playEndingOnStop: boolean
  ): Promise<void> {
    this.haltTransport()
    const maxTier = this.activeSong.compiled.maxTier
    const tierClamped = Math.max(MIN_TIER, Math.min(maxTier, Math.round(tier)))
    const barTicks = this.barTicks()
    const loopTicks = this.loopTicks()
    const startTick =
      barBeatToTick(start.bar, start.beat, start.sixteenth ?? 0, barTicks) % loopTicks
    const endTick = end
      ? barBeatToTick(end.bar, end.beat, end.sixteenth ?? 0, barTicks) % loopTicks
      : loopTicks
    const rangeEnd = endTick > startTick ? endTick : loopTicks

    this.playbackMode = 'partAudition'
    this.sessionActive = false
    this.partAuditionTier = tierClamped
    this.partAuditionClipLibrary = null
    this.partAuditionClipId = ''
    this.partRangeStartTick = startTick
    this.partRangeEndTick = rangeEnd
    this.partLoop = loop
    this.partPlayEndingOnStop = playEndingOnStop
    this.endPhase = 'none'
    this.endPattern = []
    this.auditionTier = tierClamped
    this.state.tier = tierClamped
    this.loopPosition = startTick
    this.applyTransportTempo(this.auditionTempo)
    await this.startTransport()
  }

  async startPartClipAudition(library: 'interlude' | 'ending', clipId: string): Promise<void> {
    this.haltTransport()
    const compiled =
      library === 'interlude'
        ? this.activeSong.compiled.interludes.get(clipId)
        : this.activeSong.compiled.endings.get(clipId)
    if (!compiled) return

    const lengthTicks = compiled.lengthTicks

    this.playbackMode = 'partAudition'
    this.endPhase = 'none'
    this.endPattern = []
    this.sessionActive = false
    this.partAuditionClipLibrary = library
    this.partAuditionClipId = clipId
    this.partRangeStartTick = 0
    this.partRangeEndTick = lengthTicks
    this.partLoop = false
    this.partPlayEndingOnStop = false
    this.loopPosition = 0
    this.applyTransportTempo(this.songTempo)
    await this.startTransport()
  }

  async startEndingAudition(
    tier: number,
    atBar: number,
    atBeat: number,
    endingKey: string,
    clipName: string
  ): Promise<void> {
    this.haltTransport()
    const maxTier = this.activeSong.compiled.maxTier
    const tierClamped = Math.max(MIN_TIER, Math.min(maxTier, Math.round(tier)))
    const ending = this.activeSong.compiled.endings.get(endingKey)
    if (!ending) return

    const barTicks = this.barTicks()
    const seek = endingAuditionSeekAt({ bar: atBar, beat: atBeat }, tierClamped)
    const switchTick = barBeatToTick(atBar, atBeat, 0, barTicks)
    const finishTick = switchTick + ending.lengthTicks

    this.playbackMode = 'endingAudition'
    this.sessionActive = false
    this.auditionTier = tierClamped
    this.state.tier = tierClamped
    this.endingAuditionSeek = seek
    this.endingAuditionAt = { bar: atBar, beat: atBeat }
    this.endingAuditionClipName = clipName
    this.endingAuditionSwitchTick = switchTick
    this.endingAuditionFinishTick = finishTick
    this.endPhase = 'none'
    this.endPattern = ending.notes.map((n) => ({ ...n, tick: switchTick + n.tick }))

    this.applyTransportTempo(this.auditionTempo)
    this.seekToBarBeat(seek.bar, seek.beat, 0)
    await this.startTransport()
  }

  private async startTransport(): Promise<void> {
    if (!this.audioInitialized) {
      await this.init()
    }
    this.state.ready = true
    this.clearSchedule()
    if (this.playbackMode === 'song' || this.playbackMode === 'tierAudition') {
      if (!this.state.playing && this.loopPosition === 0 && this.playbackMode === 'song') {
        this.loopPosition = 0
      }
    }
    this.interludePhase = 'none'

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

  loadFromSongJson(raw: SongFileJson): void {
    const playingSong = this.state.playing && this.playbackMode === 'song'
    if (!playingSong) {
      this.haltTransport()
    }
    const entry = songFromJson(EDITOR_SONG_ID, raw, 'file')
    this.activeSong = entry
    this.state.songId = entry.id
    this.state.songName = entry.name
    this.state.songDescription = entry.description
    this.state.tierVolumes = defaultTierVolumesForSong(entry.compiled)
    if (this.state.tier > entry.compiled.maxTier) {
      this.state.tier = 1
    }
    this.notify()
  }

  private applyTransportTempo(bpm: number): void {
    const next = Math.max(MIN_TEMPO, Math.min(MAX_TEMPO, Math.round(bpm)))
    this.state.tempo = next
    if (this.audioInitialized) {
      Tone.getTransport().bpm.value = next
    }
  }

  private haltTransport(): void {
    this.clearSchedule()
    this.clearScenarioTimers()
    if (this.audioInitialized) {
      Tone.getTransport().stop()
      Tone.getTransport().position = 0
    }
    this.state.playing = false
    this.sessionActive = false
    this.playbackMode = 'idle'
    this.interludePhase = 'none'
    this.interludePattern = []
    this.interludeClipName = null
    this.endPhase = 'none'
    this.endPattern = []
    this.endingAuditionSeek = null
    this.endingAuditionClipName = ''
    this.partAuditionClipLibrary = null
    this.partAuditionClipId = ''
    this.loopPosition = 0
    this.state.bar = 0
    this.state.beat = 1
    this.notify()
  }

  pause(): void {
    if (!this.state.playing) return
    Tone.getTransport().pause()
    this.state.playing = false
    this.notify()
  }

  stop(): void {
    if (this.playbackMode === 'partAudition') {
      if (this.partPlayEndingOnStop && this.partAuditionClipLibrary === null) {
        this.beginPartEndCadence()
        return
      }
      this.haltTransport()
      return
    }
    if (this.playbackMode === 'tierAudition' || this.playbackMode === 'endingAudition') {
      this.haltTransport()
      return
    }
    if (this.endPhase === 'playing') return
    if (!this.sessionActive) {
      this.stopImmediate()
      return
    }
    this.beginEndCadence()
  }

  private stopImmediate(): void {
    this.clearSchedule()
    this.clearScenarioTimers()
    Tone.getTransport().stop()
    Tone.getTransport().position = 0
    this.state.playing = false
    this.sessionActive = false
    this.playbackMode = 'idle'
    this.state.bar = 0
    this.state.beat = 1
    this.interludePhase = 'none'
    this.interludeClipName = null
    this.endPhase = 'none'
    this.endPattern = []
    this.endingAuditionSeek = null
    this.endingAuditionClipName = ''
    this.partAuditionClipLibrary = null
    this.partAuditionClipId = ''
    this.loopPosition = 0
    this.notify()
  }

  private beginPartEndCadence(): void {
    if (this.playbackMode !== 'partAudition' || this.partAuditionClipLibrary !== null) return
    const loopTicks = this.loopTicks()
    const barTicks = this.barTicks()
    const tickInLoop = this.loopPosition % loopTicks
    const { bar, beat } = tickToBarBeat(tickInLoop, loopTicks, barTicks)
    const tier = this.partAuditionTier
    const ending = resolveEnding(this.activeSong.compiled, tier, bar, beat)

    this.endPattern = ending.notes.map((n) => ({
      ...n,
      tick: tickInLoop + n.tick,
    }))
    this.endFinishTick = tickInLoop + ending.lengthTicks
    this.endPhase = 'playing'
    this.playbackMode = 'song'
    this.sessionActive = false
    this.state.tier = tier

    if (!this.state.playing) {
      void Tone.getTransport().start()
      this.state.playing = true
    }
    this.notify()
  }

  private beginEndCadence(): void {
    if (this.playbackMode !== 'song') return
    this.clearScenarioTimers()
    this.interludePhase = 'none'
    this.interludePattern = []

    const loopTicks = this.loopTicks()
    const barTicks = this.barTicks()
    const tickInLoop = this.loopPosition % loopTicks
    const { bar, beat } = tickToBarBeat(tickInLoop, loopTicks, barTicks)
    const ending = resolveEnding(this.activeSong.compiled, this.state.tier, bar, beat)

    this.endPattern = ending.notes.map((n) => ({
      ...n,
      tick: tickInLoop + n.tick,
    }))
    this.endFinishTick = tickInLoop + ending.lengthTicks
    this.endPhase = 'playing'

    if (!this.state.playing) {
      void Tone.getTransport().start()
      this.state.playing = true
    }
    this.notify()
  }

  private finishEndIfDue(): void {
    if (this.endPhase !== 'playing') return
    if (this.loopPosition < this.endFinishTick) return
    this.stopImmediate()
  }

  private clearSchedule(): void {
    for (const id of this.scheduledEventIds) {
      Tone.getTransport().clear(id)
    }
    this.scheduledEventIds = []
  }

  private clearScenarioTimers(): void {
    for (const t of this.scenarioTimeouts) clearTimeout(t)
    this.scenarioTimeouts = []
  }

  private sixteenthSeconds(): number {
    return Tone.Time('16n').toSeconds()
  }

  private finishInterludeIfDue(): void {
    if (this.interludePhase !== 'playing') return
    if (this.loopPosition < this.interludeEndTick) return
    this.state.tier = this.interludeToTier
    this.interludePhase = 'none'
    this.interludePattern = []
    this.notify()
  }

  private onTick(time: number): void {
    const loopTicks = this.loopTicks()
    const barTicks = this.barTicks()

    if (this.playbackMode === 'partAudition') {
      const loopTicks = this.loopTicks()
      const barTicks = this.barTicks()
      const tickInLoop = this.loopPosition % loopTicks
      const { bar, beat } = tickToBarBeat(tickInLoop, loopTicks, barTicks)
      this.state.bar = bar
      this.state.beat = beat

      if (this.loopPosition >= this.partRangeEndTick) {
        if (this.partPlayEndingOnStop && this.partAuditionClipLibrary === null) {
          this.beginPartEndCadence()
          return
        }
        if (this.partLoop) {
          this.loopPosition = this.partRangeStartTick
          this.notify()
          return
        }
        this.haltTransport()
        return
      }

      if (this.partAuditionClipLibrary === 'interlude') {
        const clip = this.activeSong.compiled.interludes.get(this.partAuditionClipId)
        const pattern = clip?.notes ?? []
        const due = pattern.filter((n) => n.tick === this.loopPosition)
        for (const note of due) {
          this.triggerNote(note, this.partAuditionTier, time, false)
        }
      } else if (this.partAuditionClipLibrary === 'ending') {
        const clip = this.activeSong.compiled.endings.get(this.partAuditionClipId)
        const pattern = clip?.notes ?? []
        const due = pattern.filter((n) => n.tick === this.loopPosition)
        for (const note of due) {
          this.triggerNote(note, this.partAuditionTier, time, false)
        }
      } else {
        const due = this.tierPattern(this.partAuditionTier).filter(
          (n) => n.tick === tickInLoop && !n.interludeOnly
        )
        for (const note of due) {
          this.triggerNote(note, this.partAuditionTier, time, false)
        }
      }

      this.loopPosition++
      const tickInBar = tickInLoop % barTicks
      const beatBoundary = tickInBar % TICKS_PER_BEAT === 0
      if (beatBoundary || tickInLoop % barTicks === 0) {
        this.notify()
      }
      return
    }

    if (this.playbackMode === 'endingAudition') {
      const displayTick = this.loopPosition % loopTicks
      const { bar, beat } = tickToBarBeat(displayTick, loopTicks, barTicks)
      this.state.bar = bar
      this.state.beat = beat

      if (this.loopPosition >= this.endingAuditionFinishTick) {
        this.haltTransport()
        return
      }

      if (this.loopPosition < this.endingAuditionSwitchTick) {
        const due = this.tierPattern(this.auditionTier).filter(
          (n) => n.tick === displayTick && !n.interludeOnly
        )
        for (const note of due) {
          this.triggerNote(note, this.auditionTier, time, false)
        }
      } else {
        const dueEnd = this.endPattern.filter((n) => n.tick === this.loopPosition)
        for (const note of dueEnd) {
          this.triggerNote(note, this.auditionTier, time, false)
        }
      }

      this.loopPosition++
      const tickInBar = displayTick % barTicks
      const beatBoundary = tickInBar % TICKS_PER_BEAT === 0
      if (beatBoundary || displayTick % barTicks === 0) {
        this.notify()
      }
      return
    }

    const tier = this.playbackMode === 'tierAudition' ? this.auditionTier : this.state.tier
    if (this.playbackMode === 'tierAudition') {
      this.state.tier = this.auditionTier
    }

    const tickInLoop = this.loopPosition % loopTicks
    const tickInBar = tickInLoop % barTicks
    const { bar, beat } = tickToBarBeat(tickInLoop, loopTicks, barTicks)
    this.state.bar = bar
    this.state.beat = beat

    const inEnding = this.endPhase === 'playing'

    this.finishEndIfDue()
    if (this.endPhase !== 'playing' && this.playbackMode === 'song') {
      this.finishInterludeIfDue()
    }

    const beatBoundary = tickInBar % TICKS_PER_BEAT === 0
    const inInterlude =
      this.playbackMode === 'song' && !inEnding && this.interludePhase === 'playing'

    if (inEnding) {
      const dueEnd = this.endPattern.filter((n) => n.tick === tickInLoop)
      for (const note of dueEnd) {
        this.triggerNote(note, tier, time, false)
      }
    } else if (inInterlude) {
      const dueInterlude = this.interludePattern.filter((n) => n.tick === tickInLoop)
      for (const note of dueInterlude) {
        this.triggerInterludeNote(note, time)
      }
    } else {
      const due = this.tierPattern(tier).filter((n) => n.tick === tickInLoop && !n.interludeOnly)
      for (const note of due) {
        this.triggerNote(note, tier, time, false)
      }
    }

    this.loopPosition++
    if (beatBoundary || tickInLoop % barTicks === 0 || inEnding) {
      this.notify()
    }
  }

  private triggerInterludeNote(note: ScheduledNote, time: number): void {
    const linear = interludeMixGain(
      this.state.tierVolumes,
      this.tierBeforeInterlude,
      this.interludeToTier,
      note.role as MixInstrument,
      note.gain ?? 0.5
    )
    this.playNote(note, linear, time)
  }

  private triggerNote(note: ScheduledNote, tier: number, time: number, _interlude: boolean): void {
    const linear = this.mixGain(tier, note.role, note.gain ?? 0.5)
    this.playNote(note, linear, time)
  }

  private playNote(note: ScheduledNote, linear: number, time: number): void {
    const midi = resolveNoteMidi(this.activeSong.compiled, note)
    const dur = note.duration * this.sixteenthSeconds()

    if (this.soundfont.isReady) {
      const rootForTutti = note.role === 'tutti' ? midi : undefined
      this.soundfont.playRole(
        note.role,
        midi,
        dur,
        linear,
        time,
        this.activeSong.compiled.chordSemitones,
        rootForTutti
      )
      return
    }

    this.triggerFallback(note, midi, dur, linear, time)
  }

  private triggerFallback(
    note: ScheduledNote,
    midi: number,
    dur: number,
    linear: number,
    time: number
  ): void {
    if (!this.fallback) return
    const db = (BASE_DB[note.role] ?? -12) + Tone.gainToDb(linear)
    const freq = Tone.Frequency(midi, 'midi').toFrequency()

    switch (note.role) {
      case 'melody':
      case 'synth_lead':
      case 'woodwinds':
      case 'sax':
        this.fallback.melody.volume.rampTo(db, 0.01, time)
        this.fallback.melody.triggerAttackRelease(freq, dur, time)
        break
      case 'kick':
        this.fallback.kick.volume.rampTo(db, 0.01, time)
        this.fallback.kick.triggerAttackRelease('C1', dur, time)
        break
      case 'hat':
        this.fallback.hat.volume.rampTo(db, 0.01, time)
        this.fallback.hat.triggerAttackRelease('32n', time)
        break
      case 'snare':
        this.fallback.snare.volume.rampTo(db, 0.01, time)
        this.fallback.snare.triggerAttackRelease(dur, time)
        break
      case 'harmony':
      case 'strings_pad':
      case 'cello':
      case 'horns':
      case 'organ':
        this.fallback.harmony.volume.value = db
        this.fallback.harmony.triggerAttackRelease(midiToNoteName(midi), dur, time)
        break
      case 'bass':
        this.fallback.bass.volume.rampTo(db, 0.01, time)
        this.fallback.bass.triggerAttackRelease(midiToNoteName(midi), dur, time)
        break
      case 'tutti': {
        const semis = this.activeSong.compiled.chordSemitones
        const notes = semis.map((s) => midiToNoteName(midi + s))
        this.fallback.tutti.volume.value = db
        this.fallback.tutti.triggerAttackRelease(notes, dur, time)
        break
      }
      default: {
        this.fallback.melody.volume.rampTo(db, 0.01, time)
        this.fallback.melody.triggerAttackRelease(freq, dur, time)
        break
      }
    }
  }

  private beginTierTransition(targetTier: number): void {
    if (this.playbackMode !== 'song' && this.playbackMode !== 'idle') return
    const maxTier = this.activeSong.compiled.maxTier
    const clamped = Math.max(MIN_TIER, Math.min(maxTier, Math.round(targetTier)))
    if (clamped === this.state.tier && this.interludePhase === 'none') return

    if (!this.state.playing) {
      this.state.tier = clamped
      this.notify()
      return
    }

    if (this.interludePhase === 'playing' && this.interludeToTier === clamped) return

    const loopTicks = this.loopTicks()
    const tickInLoop = this.loopPosition % loopTicks
    const barTicks = this.barTicks()
    const { bar, beat } = tickToBarBeat(tickInLoop, loopTicks, barTicks)
    const il = resolveTransitionInterlude(
      this.activeSong.compiled,
      this.state.tier,
      clamped,
      bar,
      beat
    )

    this.tierBeforeInterlude = this.state.tier
    this.interludeToTier = clamped
    this.interludePattern = il.notes.map((n) => ({
      ...n,
      tick: tickInLoop + n.tick,
    }))
    this.interludeEndTick = tickInLoop + il.lengthTicks
    this.interludeClipName = il.name
    this.interludePhase = 'playing'
    this.notify()
  }

  tierUp(): void {
    if (this.state.tier >= this.activeSong.compiled.maxTier) return
    this.beginTierTransition(this.state.tier + 1)
  }

  tierDown(): void {
    if (this.state.tier <= MIN_TIER) return
    this.beginTierTransition(this.state.tier - 1)
  }

  resetToTier1(): void {
    if (this.state.tier === 1 && this.interludePhase === 'none') return
    this.beginTierTransition(1)
  }

  transitionToTier(tier: number): void {
    this.beginTierTransition(tier)
  }

  setTempo(bpm: number, target: 'song' | 'audition' = 'song'): void {
    const next = Math.max(MIN_TEMPO, Math.min(MAX_TEMPO, Math.round(bpm)))
    if (target === 'song') {
      this.songTempo = next
      if (this.sessionActive) {
        this.notify()
        return
      }
      const partTierAudition =
        this.playbackMode === 'partAudition' && this.partAuditionClipLibrary === null
      const partClipAudition =
        this.playbackMode === 'partAudition' && this.partAuditionClipLibrary !== null
      if (
        this.playbackMode !== 'tierAudition' &&
        this.playbackMode !== 'endingAudition' &&
        !partTierAudition
      ) {
        if (this.playbackMode !== 'partAudition' || partClipAudition) {
          this.applyTransportTempo(next)
        }
      }
      this.notify()
      return
    }
    this.auditionTempo = next
    if (
      this.playbackMode === 'tierAudition' ||
      this.playbackMode === 'endingAudition' ||
      (this.playbackMode === 'partAudition' && this.partAuditionClipLibrary === null)
    ) {
      this.applyTransportTempo(next)
    }
    this.notify()
  }

  setMasterVolume(linear: number): void {
    this.state.masterVolume = clamp01(linear)
    this.fallback?.masterGain.gain.rampTo(this.state.masterVolume, 0.05)
    this.notify()
  }

  setTierInstrumentVolume(tier: number, instrument: MixInstrument, linear: number): void {
    if (!this.state.tierVolumes[tier]) this.state.tierVolumes[tier] = {}
    this.state.tierVolumes[tier]![instrument] = clamp01(linear)
    this.notify()
  }

  setSongById(id: SongId): void {
    if (this.sessionActive) return
    const song = getSongById(id)
    if (!song) return
    this.activeSong = song
    this.state.songId = song.id
    this.state.songName = song.name
    this.state.songDescription = song.description
    this.state.tierVolumes = defaultTierVolumesForSong(song.compiled)
    if (this.state.tier > song.compiled.maxTier) {
      this.state.tier = 1
    }
    this.notify()
  }

  playSfx(id: SfxId): void {
    playGameSfx(id, this.activeSong.compiled.key.label)
  }

  seekToBarBeat(bar: number, beat: number, sixteenth = 0): void {
    const tick = barBeatToTick(bar, beat, sixteenth, this.barTicks()) % this.loopTicks()
    this.loopPosition = tick
    Tone.getTransport().seconds = tick * this.sixteenthSeconds()
    this.state.bar = bar
    this.state.beat = beat
    this.notify()
  }

  private scheduleScenarioAt(tick: number, fn: () => void): void {
    const loopTicks = this.loopTicks()
    const current = this.loopPosition % loopTicks
    let delayTicks = tick - current
    if (delayTicks < 0) delayTicks += loopTicks
    const ms = Math.max(0, delayTicks * this.sixteenthSeconds() * 1000)
    const timer = setTimeout(fn, ms)
    this.scenarioTimeouts.push(timer)
  }

  runScenario(script: string): void {
    this.clearScenarioTimers()
    const steps = parseScenario(script)
    const barTicks = this.barTicks()
    const loopTicks = this.loopTicks()
    let waitTick: number | null = null
    const afterStart: (() => void)[] = []

    const scheduleAt = (tick: number, fn: () => void) => {
      afterStart.push(() => this.scheduleScenarioAt(tick, fn))
    }

    for (const step of steps) {
      if (step.type === 'tier_at') {
        this.state.tier = step.tier ?? 1
        this.seekToBarBeat(step.bar ?? 1, step.beat ?? 1, step.sixteenth ?? 0)
        this.interludePhase = 'none'
        continue
      }
      if (step.type === 'wait_until') {
        waitTick = stepToTick(step, barTicks) % loopTicks
        continue
      }
      if (step.type === 'transition' && waitTick !== null) {
        const targetTier = step.tier ?? 1
        const tick = waitTick
        scheduleAt(tick, () => this.transitionToTier(targetTier))
        waitTick = null
        continue
      }
      if (step.type === 'stop') {
        if (stepHasTiming(step)) {
          scheduleAt(stepToTick(step, barTicks) % loopTicks, () => this.stop())
        } else {
          afterStart.push(() => this.stop())
        }
        continue
      }
      if (step.type === 'rest') {
        if (stepHasTiming(step)) {
          scheduleAt(stepToTick(step, barTicks) % loopTicks, () => this.pause())
        } else {
          afterStart.push(() => this.pause())
        }
        continue
      }
    }

    void this.start().then(() => {
      for (const run of afterStart) run()
    })
    this.notify()
  }

  playheadTick(): number {
    return this.loopPosition % this.loopTicks()
  }

  isPlaybackRunning(): boolean {
    return this.state.playing
  }

  previewPianoNote(role: ScoreVoice, midi: number): void {
    this.previewPianoNoteForDuration(role, midi, 4 * this.sixteenthSeconds())
  }

  previewPianoNoteForDuration(
    role: ScoreVoice,
    midi: number,
    durationSec: number,
    time?: number
  ): void {
    this.previewPianoChordAt(role, [midi], durationSec, time)
  }

  previewPianoChordAt(role: ScoreVoice, midis: number[], durationSec: number, time?: number): void {
    const unique = [...new Set(midis)]
    if (unique.length === 0 || durationSec <= 0) return
    const when = time ?? Tone.now()
    const play = () => {
      const tier = this.playbackMode === 'partAudition' ? this.partAuditionTier : this.state.tier
      const linear = this.mixGain(tier, role, 0.75)
      if (this.soundfont.isReady) {
        for (const midi of unique) {
          this.soundfont.playRole(
            role,
            midi,
            durationSec,
            linear,
            when,
            this.activeSong.compiled.chordSemitones,
            undefined
          )
        }
        return
      }
      this.triggerFallbackChord(role, unique, durationSec, linear, when)
    }
    if (this.audioInitialized) {
      play()
      return
    }
    void this.beginAudioFromUserGesture().then(play)
  }

  previewPianoNotesStart(role: ScoreVoice, midis: number[], time?: number): void {
    const unique = [...new Set(midis)]
    if (unique.length === 0) return
    const when = time ?? Tone.now()
    const run = async () => {
      await this.ensureSoundfontReady()
      const tier = this.playbackMode === 'partAudition' ? this.partAuditionTier : this.state.tier
      const linear = this.mixGain(tier, role, 0.75)
      if (this.soundfont.isReady) {
        for (let i = 0; i < unique.length; i++) {
          const midi = unique[i]!
          this.soundfont.startRoleNote(role, midi, linear, when + i * 0.00005)
        }
        return
      }
      this.triggerFallbackQwertyStart(unique, linear, when)
    }
    if (this.audioInitialized) {
      void run()
      return
    }
    void this.beginAudioFromUserGesture().then(() => run())
  }

  previewPianoNoteRelease(role: ScoreVoice, midi: number, time?: number): void {
    const when = time ?? Tone.now()
    const run = async () => {
      await this.ensureSoundfontReady()
      if (this.soundfont.isReady) {
        this.soundfont.stopRoleNote(role, midi, when)
        return
      }
      this.triggerFallbackQwertyRelease(midi, when)
    }
    if (this.audioInitialized) {
      void run()
      return
    }
    void this.beginAudioFromUserGesture().then(() => run())
  }

  private triggerFallbackChord(
    role: ScoreVoice,
    midis: number[],
    dur: number,
    linear: number,
    time: number
  ): void {
    if (!this.fallback) return
    if (midis.length === 1) {
      const note: ScheduledNote = {
        tick: 0,
        role,
        absoluteMidi: midis[0]!,
        duration: 1,
        gain: 0.75,
      }
      this.triggerFallback(note, midis[0]!, dur, linear, time)
      return
    }
    const db = (BASE_DB[role] ?? -12) + Tone.gainToDb(linear)
    const names = midis.map((m) => midiToNoteName(m))
    switch (role) {
      case 'melody':
      case 'synth_lead':
      case 'woodwinds':
      case 'sax':
      case 'harmony':
      case 'strings_pad':
      case 'cello':
      case 'horns':
      case 'organ':
      case 'tutti':
        this.fallback.harmony.volume.value = db
        this.fallback.harmony.triggerAttackRelease(names, dur, time)
        break
      case 'bass':
        this.fallback.bass.volume.rampTo(db, 0.01, time)
        this.fallback.bass.triggerAttackRelease(names[0]!, dur, time)
        break
      default:
        this.fallback.harmony.volume.value = db
        this.fallback.harmony.triggerAttackRelease(names, dur, time)
        break
    }
  }

  private triggerFallbackQwertyStart(midis: number[], linear: number, time: number): void {
    if (!this.fallback || midis.length === 0) return
    const db = (BASE_DB.melody ?? -12) + Tone.gainToDb(linear)
    const names = midis.map((m) => midiToNoteName(m))
    this.fallback.harmony.volume.value = db
    this.fallback.harmony.triggerAttack(names, time)
  }

  private triggerFallbackQwertyRelease(midi: number, time: number): void {
    if (!this.fallback) return
    this.fallback.harmony.triggerRelease(midiToNoteName(midi), time)
  }
}
