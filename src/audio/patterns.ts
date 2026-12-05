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

export interface ScheduledNote {
  tick: number
  role: InstrumentRole
  degree?: number
  octaveOffset?: number
  absoluteMidi?: number
  /** Duration in 16th notes */
  duration: number
  gain?: number
  interludeOnly?: boolean
}

/** Default 4/4 eight-bar loop — used only when timing helpers need a fallback bar size. */
export const LOOP_TICKS = 16 * 8
export const TICKS_PER_BAR_CONST = 16