import * as Tone from 'tone'
import type { ScoreVoice } from './patterns'
import { sharedAdaptiveEngine } from './engineHost'
import { beatPlaybackTransition, pruneReleased } from './qwertyPianoBeatState'
import { startQwertyBeatClock, type QwertyBeatClock } from './qwertyPianoBeatClock'
import { pianoMidiForQwertyKey, PIANO_OCTAVE_BASE_DEFAULT, qwertyPianoKeyId } from '../model/tape'

let beatPhaseOrigin = 0
let beatClock: QwertyBeatClock | null = null
let beatClockRole: ScoreVoice = 'melody'
let octaveBase = PIANO_OCTAVE_BASE_DEFAULT

const keysHeldDown = new Set<string>()
const keysReleased = new Set<string>()
const keysEngagedThisInterval = new Set<string>()
const currentNotesPlaying = new Set<string>()

function midiForKey(keyId: string): number | null {
  return pianoMidiForQwertyKey(keyId, octaveBase)
}

function releaseAllPlaying(role: ScoreVoice): void {
  if (!sharedAdaptiveEngine.isAudioInitialized) {
    currentNotesPlaying.clear()
    return
  }
  const when = Tone.now()
  for (const keyId of currentNotesPlaying) {
    const midi = midiForKey(keyId)
    if (midi !== null) {
      sharedAdaptiveEngine.previewPianoNoteRelease(role, midi, when)
    }
  }
  currentNotesPlaying.clear()
}

function resetKeyState(): void {
  keysHeldDown.clear()
  keysReleased.clear()
  keysEngagedThisInterval.clear()
}

export function qwertyPianoSetOctaveBase(base: number): void {
  if (base === octaveBase) return
  octaveBase = base
  releaseAllPlaying(beatClockRole)
  resetKeyState()
}

export function qwertyPianoKeyDown(key: string): void {
  const id = qwertyPianoKeyId(key)
  if (id === null) return
  keysHeldDown.add(id)
  keysEngagedThisInterval.add(id)
  keysReleased.delete(id)
}

export function qwertyPianoKeyUp(key: string): boolean {
  const id = qwertyPianoKeyId(key)
  if (id === null || !keysHeldDown.has(id)) return false
  keysHeldDown.delete(id)
  keysReleased.add(id)
  return true
}

export function qwertyPianoReleaseAllPhysicalKeys(): void {
  for (const id of keysHeldDown) {
    keysReleased.add(id)
  }
  keysHeldDown.clear()
}

export function clearQwertyPianoHeldMidis(): void {
  resetKeyState()
  releaseAllPlaying(beatClockRole)
}

export function isQwertyPianoAudioReady(): boolean {
  return sharedAdaptiveEngine.isAudioInitialized
}

export function startQwertyPianoAudioFromUserGesture(): Promise<void> {
  return sharedAdaptiveEngine.beginAudioFromUserGesture().then(() => {
    beatPhaseOrigin = Tone.now()
  })
}

export function resetQwertyPianoBeatPhase(): void {
  if (!sharedAdaptiveEngine.isAudioInitialized) return
  beatPhaseOrigin = Tone.now()
  beatClock?.resetPhase(beatPhaseOrigin)
}

export function stopQwertyPianoBeatClock(): void {
  beatClock?.stop()
  beatClock = null
}

export function shutdownQwertyPianoPlayback(): void {
  releaseAllPlaying(beatClockRole)
  stopQwertyPianoBeatClock()
}

export function startQwertyPianoBeatClock(gridSec: number, role: ScoreVoice): void {
  if (role !== beatClockRole) {
    releaseAllPlaying(beatClockRole)
    beatClockRole = role
  }
  stopQwertyPianoBeatClock()
  if (gridSec <= 0) return
  beatClock = startQwertyBeatClock(
    gridSec,
    beatPhaseOrigin,
    () => Tone.now(),
    () => {
      playQwertyBeatTick(role)
    }
  )
}

export function playQwertyBeatTick(role: ScoreVoice): void {
  const { nextPlaying, start, stop } = beatPlaybackTransition(
    currentNotesPlaying,
    keysHeldDown,
    keysReleased,
    keysEngagedThisInterval
  )
  keysEngagedThisInterval.clear()
  currentNotesPlaying.clear()
  for (const keyId of nextPlaying) currentNotesPlaying.add(keyId)
  pruneReleased(keysReleased, currentNotesPlaying)

  if (!sharedAdaptiveEngine.isAudioInitialized) return
  const when = Tone.now()
  const startMidis: number[] = []
  for (const keyId of stop) {
    const midi = midiForKey(keyId)
    if (midi !== null) {
      sharedAdaptiveEngine.previewPianoNoteRelease(role, midi, when)
    }
  }
  for (const keyId of start) {
    const midi = midiForKey(keyId)
    if (midi !== null) startMidis.push(midi)
  }
  if (startMidis.length > 0) {
    sharedAdaptiveEngine.previewPianoNotesStart(role, startMidis, when)
  }
}

export function qwertyPianoAudioStatus(): string {
  return sharedAdaptiveEngine.state.soundfontStatus
}
