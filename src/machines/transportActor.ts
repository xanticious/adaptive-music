import { assign, createActor, setup } from 'xstate'
import type { EngineState } from '../audio/AdaptiveEngine'
import { sharedAdaptiveEngine as engine } from '../audio/engineHost'
import type { ScoreVoice } from '../audio/patterns'
import type { MixInstrument } from '../audio/tierMix'
import type { SongFileJson } from '../audio/songSchema'
import type { SfxId } from '../audio/types'

export type TransportMachineEvent =
  | { type: 'document.load'; raw: SongFileJson }
  | { type: 'song.start' }
  | { type: 'song.stop' }
  | { type: 'song.tierUp' }
  | { type: 'song.tierDown' }
  | { type: 'song.tierReset' }
  | { type: 'song.transitionToTier'; tier: number }
  | { type: 'audition.tier'; tier: number }
  | { type: 'audition.tierStop' }
  | {
      type: 'audition.ending'
      tier: number
      atBar: number
      atBeat: number
      endingId: string
      clipName: string
    }
  | {
      type: 'audition.partTier'
      tier: number
      startBar: number
      startBeat: number
      startSixteenth: number
      endBar: number | null
      endBeat: number | null
      endSixteenth: number | null
      loop: boolean
      playEndingOnStop: boolean
    }
  | { type: 'audition.partClip'; library: 'interlude' | 'ending'; clipId: string }
  | { type: 'tempo.song'; bpm: number }
  | { type: 'tempo.audition'; bpm: number }
  | { type: 'masterVolume'; linear: number }
  | {
      type: 'tier.instrumentVolume'
      tier: number
      instrument: MixInstrument
      linear: number
    }
  | { type: 'sfx'; id: SfxId }
  | { type: 'piano.preview'; role: ScoreVoice; midi: number }
  | { type: 'engine.updated' }

export type TransportMachineContext = {
  snapshot: EngineState
}

function cloneEngineState(s: EngineState): EngineState {
  return { ...s, tierVolumes: structuredClone(s.tierVolumes) }
}

function applyTransportEvent(event: TransportMachineEvent): void {
  switch (event.type) {
    case 'document.load':
      engine.loadFromSongJson(event.raw)
      break
    case 'song.start':
      void engine.start()
      break
    case 'song.stop':
      engine.stop()
      break
    case 'song.tierUp':
      engine.tierUp()
      break
    case 'song.tierDown':
      engine.tierDown()
      break
    case 'song.tierReset':
      engine.resetToTier1()
      break
    case 'song.transitionToTier':
      engine.transitionToTier(event.tier)
      break
    case 'audition.tier':
      void engine.startTierAudition(event.tier)
      break
    case 'audition.tierStop':
      engine.stop()
      break
    case 'audition.ending':
      void engine.startEndingAudition(
        event.tier,
        event.atBar,
        event.atBeat,
        event.endingId,
        event.clipName
      )
      break
    case 'audition.partTier':
      void engine.startPartTierAudition(
        event.tier,
        {
          bar: event.startBar,
          beat: event.startBeat,
          sixteenth: event.startSixteenth,
        },
        event.endBar === null
          ? null
          : {
              bar: event.endBar,
              beat: event.endBeat ?? 1,
              sixteenth: event.endSixteenth ?? 0,
            },
        event.loop,
        event.playEndingOnStop
      )
      break
    case 'audition.partClip':
      void engine.startPartClipAudition(event.library, event.clipId)
      break
    case 'tempo.song':
      engine.setTempo(event.bpm, 'song')
      break
    case 'tempo.audition':
      engine.setTempo(event.bpm, 'audition')
      break
    case 'masterVolume':
      engine.setMasterVolume(event.linear)
      break
    case 'tier.instrumentVolume':
      engine.setTierInstrumentVolume(event.tier, event.instrument, event.linear)
      break
    case 'sfx':
      engine.playSfx(event.id)
      break
    case 'piano.preview':
      engine.previewPianoNote(event.role, event.midi)
      break
    case 'engine.updated':
      break
    default:
      break
  }
}

export const transportMachine = setup({
  types: {} as {
    context: TransportMachineContext
    events: TransportMachineEvent
  },
  actions: {
    syncSnapshot: assign(() => ({ snapshot: cloneEngineState(engine.state) })),
    dispatch: ({ event }) => {
      applyTransportEvent(event)
    },
  },
}).createMachine({
  id: 'transport',
  context: () => ({
    snapshot: cloneEngineState(engine.state),
  }),
  on: {
    'document.load': { actions: ['dispatch', 'syncSnapshot'] },
    'song.start': { actions: ['dispatch', 'syncSnapshot'] },
    'song.stop': { actions: ['dispatch', 'syncSnapshot'] },
    'song.tierUp': { actions: ['dispatch', 'syncSnapshot'] },
    'song.tierDown': { actions: ['dispatch', 'syncSnapshot'] },
    'song.tierReset': { actions: ['dispatch', 'syncSnapshot'] },
    'song.transitionToTier': { actions: ['dispatch', 'syncSnapshot'] },
    'audition.tier': { actions: ['dispatch', 'syncSnapshot'] },
    'audition.tierStop': { actions: ['dispatch', 'syncSnapshot'] },
    'audition.ending': { actions: ['dispatch', 'syncSnapshot'] },
    'audition.partTier': { actions: ['dispatch', 'syncSnapshot'] },
    'audition.partClip': { actions: ['dispatch', 'syncSnapshot'] },
    'tempo.song': { actions: ['dispatch', 'syncSnapshot'] },
    'tempo.audition': { actions: ['dispatch', 'syncSnapshot'] },
    masterVolume: { actions: ['dispatch', 'syncSnapshot'] },
    'tier.instrumentVolume': { actions: ['dispatch', 'syncSnapshot'] },
    sfx: { actions: ['dispatch', 'syncSnapshot'] },
    'piano.preview': { actions: 'dispatch' },
    'engine.updated': { actions: 'syncSnapshot' },
  },
})

engine.onStateChange = () => {
  transportActor.send({ type: 'engine.updated' })
}

export const transportActor = createActor(transportMachine)

export function transportPlayheadTick(): number {
  return engine.playheadTick()
}

export function transportIsPlaying(): boolean {
  return engine.isPlaybackRunning()
}

export function sendTransport(
  event: Exclude<TransportMachineEvent, { type: 'engine.updated' }>
): void {
  transportActor.send(event)
}
