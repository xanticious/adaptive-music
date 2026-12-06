import type { InstrumentRole } from './patterns'

export type TimeSignature = '2/2' | '2/4' | '3/4' | '4/4' | '6/8' | (string & {})

export interface NoteEventJson {
  bar: number
  beat?: number
  sixteenth?: number
  role: InstrumentRole
  degree?: number
  octave?: number
  midi?: number
  pitch?: string
  duration: number
  gain?: number
}

export interface SongTierJson {
  name?: string
  description?: string
  /** Human-readable lines for the tier thermometer panel */
  items?: readonly string[]
  notes: NoteEventJson[]
  mix?: Partial<Record<InstrumentRole | 'pad' | 'heartbeat', number>>
}

export interface InterludeJson {
  name?: string
  /** Transition length in quarter-note beats (4/4-style beats). */
  lengthBeats: number
  notes: NoteEventJson[]
}

export interface TransitionJson {
  from: number
  to: number
  interlude: string
  /** Quarter-length beat position, e.g. "4.1". Omitted means any beat for this pair. */
  at?: string
}

export interface EndingJson {
  name?: string
  lengthBeats: number
  notes: NoteEventJson[]
}

export interface InterludeDefaultsJson {
  song: string
  byFromTier?: Record<string, string>
}

export interface EndingAssignmentJson {
  tier?: number
  at: string
  ending: string
}

export interface SongFileJson {
  name: string
  description?: string
  key: string
  timeSignature: TimeSignature
  loopLengthBars: number
  tiers: SongTierJson[]
  interludes?: Record<string, InterludeJson>
  interludeDefaults?: InterludeDefaultsJson
  transitions?: TransitionJson[]
  endings?: Record<string, EndingJson>
  endingAssignments?: EndingAssignmentJson[]
  endingFallback?: string
}