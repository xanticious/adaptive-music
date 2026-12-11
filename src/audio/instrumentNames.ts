import {
  INSTRUMENT_ROLES,
  type GmProgramVoice,
  type InstrumentRole,
  type ScoreVoice,
} from './patterns'

export const GM_PROGRAM_COUNT = 128

const DRUM_SCORE_VOICES: InstrumentRole[] = ['kick', 'hat', 'snare']

export const ROLE_GM_PROGRAM: Partial<Record<InstrumentRole, number>> = {
  melody: 80,
  bass: 33,
  harmony: 48,
  strings_pad: 48,
  cello: 42,
  horns: 61,
  organ: 19,
  synth_lead: 81,
  woodwinds: 73,
  sax: 65,
  tutti: 61,
}

export const ROLE_DRUM_NOTE: Partial<Record<InstrumentRole, number>> = {
  kick: 36,
  snare: 38,
  hat: 42,
}

const GM_MELODIC_PATCH_NAMES: readonly string[] = [
  'Acoustic Grand Piano',
  'Bright Acoustic Piano',
  'Electric Grand Piano',
  'Honky-tonk Piano',
  'Electric Piano 1',
  'Electric Piano 2',
  'Harpsichord',
  'Clavinet',
  'Celesta',
  'Glockenspiel',
  'Music Box',
  'Vibraphone',
  'Marimba',
  'Xylophone',
  'Tubular Bells',
  'Dulcimer',
  'Drawbar Organ',
  'Percussive Organ',
  'Rock Organ',
  'Church Organ',
  'Reed Organ',
  'Accordion',
  'Harmonica',
  'Tango Accordion',
  'Acoustic Guitar (nylon)',
  'Acoustic Guitar (steel)',
  'Electric Guitar (jazz)',
  'Electric Guitar (clean)',
  'Electric Guitar (muted)',
  'Overdriven Guitar',
  'Distortion Guitar',
  'Guitar Harmonics',
  'Acoustic Bass',
  'Electric Bass (finger)',
  'Electric Bass (pick)',
  'Fretless Bass',
  'Slap Bass 1',
  'Slap Bass 2',
  'Synth Bass 1',
  'Synth Bass 2',
  'Violin',
  'Viola',
  'Cello',
  'Contrabass',
  'Tremolo Strings',
  'Pizzicato Strings',
  'Orchestral Harp',
  'Timpani',
  'String Ensemble 1',
  'String Ensemble 2',
  'Synth Strings 1',
  'Synth Strings 2',
  'Choir Aahs',
  'Voice Oohs',
  'Synth Voice',
  'Orchestra Hit',
  'Trumpet',
  'Trombone',
  'Tuba',
  'Muted Trumpet',
  'French Horn',
  'Brass Section',
  'Synth Brass 1',
  'Synth Brass 2',
  'Soprano Sax',
  'Alto Sax',
  'Tenor Sax',
  'Baritone Sax',
  'Oboe',
  'English Horn',
  'Bassoon',
  'Clarinet',
  'Piccolo',
  'Flute',
  'Recorder',
  'Pan Flute',
  'Blown Bottle',
  'Shakuhachi',
  'Whistle',
  'Ocarina',
  'Lead 1 (square)',
  'Lead 2 (sawtooth)',
  'Lead 3 (calliope)',
  'Lead 4 (chiff)',
  'Lead 5 (charang)',
  'Lead 6 (voice)',
  'Lead 7 (fifths)',
  'Lead 8 (bass + lead)',
  'Pad 1 (new age)',
  'Pad 2 (warm)',
  'Pad 3 (polysynth)',
  'Pad 4 (choir)',
  'Pad 5 (bowed)',
  'Pad 6 (metallic)',
  'Pad 7 (halo)',
  'Pad 8 (sweep)',
  'FX 1 (rain)',
  'FX 2 (soundtrack)',
  'FX 3 (crystal)',
  'FX 4 (atmosphere)',
  'FX 5 (brightness)',
  'FX 6 (goblins)',
  'FX 7 (echoes)',
  'FX 8 (sci-fi)',
  'Sitar',
  'Banjo',
  'Shamisen',
  'Koto',
  'Kalimba',
  'Bagpipe',
  'Fiddle',
  'Shanai',
  'Tinkle Bell',
  'Agogo',
  'Steel Drums',
  'Woodblock',
  'Taiko Drum',
  'Melodic Tom',
  'Synth Drum',
  'Reverse Cymbal',
  'Guitar Fret Noise',
  'Breath Noise',
  'Seashore',
  'Bird Tweet',
  'Telephone Ring',
  'Helicopter',
  'Applause',
  'Gunshot',
]

const GM_DRUM_NOTE_NAMES: Partial<Record<number, string>> = {
  36: 'Bass Drum 1',
  38: 'Acoustic Snare',
  42: 'Closed Hi-Hat',
}

export function gmMelodicPatchName(program: number): string {
  const index = Math.max(0, Math.min(127, Math.floor(program)))
  return GM_MELODIC_PATCH_NAMES[index] ?? `Program ${index + 1}`
}

export function gmProgramVoice(program: number): GmProgramVoice {
  const index = Math.max(0, Math.min(127, Math.floor(program)))
  return `gm${index}` as GmProgramVoice
}

export function parseGmProgramVoice(voice: string): number | null {
  const match = /^gm(\d{1,3})$/.exec(voice)
  if (!match) return null
  const program = Number(match[1])
  if (!Number.isInteger(program) || program < 0 || program > 127) return null
  return program
}

export function isLegacyInstrumentRole(voice: string): voice is InstrumentRole {
  return (INSTRUMENT_ROLES as readonly string[]).includes(voice)
}

export function isScoreVoice(voice: string): voice is ScoreVoice {
  return isLegacyInstrumentRole(voice) || parseGmProgramVoice(voice) !== null
}

export const ALL_GM_PROGRAM_VOICES: GmProgramVoice[] = Array.from(
  { length: GM_PROGRAM_COUNT },
  (_, index) => gmProgramVoice(index)
)

export function scoreVoicesForAdd(): ScoreVoice[] {
  return [...ALL_GM_PROGRAM_VOICES, ...DRUM_SCORE_VOICES]
}

export function gmProgramForVoice(voice: ScoreVoice): number | null {
  const program = parseGmProgramVoice(voice)
  if (program !== null) return program
  if (isLegacyInstrumentRole(voice)) return ROLE_GM_PROGRAM[voice] ?? null
  return null
}

export function soundfontInstrumentName(voice: ScoreVoice | string): string {
  const gmProgram = parseGmProgramVoice(voice)
  if (gmProgram !== null) return gmMelodicPatchName(gmProgram)
  if (!isLegacyInstrumentRole(voice)) return voice.replace(/_/g, ' ')
  const drumNote = ROLE_DRUM_NOTE[voice]
  if (drumNote !== undefined) {
    return GM_DRUM_NOTE_NAMES[drumNote] ?? `Drum ${drumNote}`
  }
  const program = ROLE_GM_PROGRAM[voice]
  if (program !== undefined) return gmMelodicPatchName(program)
  return voice.replace(/_/g, ' ')
}
