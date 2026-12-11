export type GmProgramVoice = `gm${number}`

export type InstrumentRole =
  | 'melody'
  | 'kick'
  | 'hat'
  | 'snare'
  | 'harmony'
  | 'bass'
  | 'tutti'
  | 'strings_pad'
  | 'cello'
  | 'horns'
  | 'organ'
  | 'synth_lead'
  | 'woodwinds'
  | 'sax'

export const INSTRUMENT_ROLES: InstrumentRole[] = [
  'melody',
  'kick',
  'hat',
  'snare',
  'harmony',
  'bass',
  'tutti',
  'strings_pad',
  'cello',
  'horns',
  'organ',
  'synth_lead',
  'woodwinds',
  'sax',
]

export type ScoreVoice = InstrumentRole | GmProgramVoice

export interface ScheduledNote {
  tick: number
  role: ScoreVoice
  degree?: number
  octaveOffset?: number
  absoluteMidi?: number
  duration: number
  gain?: number
  interludeOnly?: boolean
}

export const LOOP_TICKS = 16 * 8
export const TICKS_PER_BAR_CONST = 16
