import { describe, expect, it } from 'vitest'
import {
  gmMelodicPatchName,
  gmProgramVoice,
  scoreVoicesForAdd,
  soundfontInstrumentName,
} from './instrumentNames'

describe('instrumentNames', () => {
  it('uses General MIDI patch names for melodic roles', () => {
    expect(soundfontInstrumentName('melody')).toBe('Lead 1 (square)')
    expect(soundfontInstrumentName('bass')).toBe('Electric Bass (finger)')
    expect(soundfontInstrumentName('harmony')).toBe('String Ensemble 1')
    expect(soundfontInstrumentName('organ')).toBe('Church Organ')
  })

  it('uses GM drum map names for kit roles', () => {
    expect(soundfontInstrumentName('kick')).toBe('Bass Drum 1')
    expect(soundfontInstrumentName('snare')).toBe('Acoustic Snare')
    expect(soundfontInstrumentName('hat')).toBe('Closed Hi-Hat')
  })

  it('clamps program index when resolving patch names', () => {
    expect(gmMelodicPatchName(80)).toBe('Lead 1 (square)')
    expect(gmMelodicPatchName(999)).toBe('Gunshot')
  })

  it('lists every GM program plus drum kit voices for adding', () => {
    expect(scoreVoicesForAdd()).toHaveLength(131)
    expect(soundfontInstrumentName(gmProgramVoice(0))).toBe('Acoustic Grand Piano')
  })
})
