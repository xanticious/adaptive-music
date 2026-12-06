import type { InstrumentRole } from '../audio/patterns'

export type ClipId = string

export type PartId = `tier:${number}` | `interlude:${ClipId}` | `ending:${ClipId}`

export type MixInstrument = InstrumentRole | 'pad' | 'heartbeat'

export interface BarBeat {
  bar: number
  beat: number
}

export interface Note {
  bar: number
  beat: number
  sixteenth: number
  role: InstrumentRole
  midi: number
  duration: number
  gain?: number
}

export interface Tier {
  name: string
  description: string
  items: string[]
  notes: Note[]
  mix: Partial<Record<MixInstrument, number>>
}

export interface Clip {
  id: ClipId
  name: string
  lengthBeats: number
  notes: Note[]
}

export interface InterludeAssignment {
  id: string
  fromTier: number
  toTier: number
  at?: BarBeat
  interludeId: ClipId
}

export interface EndingAssignment {
  id: string
  tier?: number
  at: BarBeat
  endingId: ClipId
}

export interface SongDocument {
  name: string
  description: string
  key: string
  timeSignature: string
  loopLengthBars: number
  tiers: Tier[]
  interludes: Record<ClipId, Clip>
  interludeDefaults: {
    song: ClipId
    byFromTier: Record<number, ClipId>
  }
  transitions: InterludeAssignment[]
  endings: Record<ClipId, Clip>
  endingAssignments: EndingAssignment[]
  endingFallback: ClipId
}

export type EditResult<T = SongDocument> =
  | { ok: true; document: T }
  | { ok: false; document: T; error: string }