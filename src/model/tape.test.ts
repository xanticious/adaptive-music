import { describe, expect, it } from 'vitest'
import {
  appendTapeGesture,
  commitBrainstormTapeOnPart,
  emptyBrainstormTape,
  pianoMidiForQwertyKey,
  qwertyKeyOffset,
  shiftPianoOctaveBase,
} from './tape'
import { newSongDocument } from './importExport'
import { insertNoteOnPart, partNotesForRole } from './partNotesEdit'

describe('tape', () => {
  it('maps qwerty keys to semitone offsets', () => {
    expect(qwertyKeyOffset('q')).toBe(0)
    expect(qwertyKeyOffset('Q')).toBe(0)
    expect(pianoMidiForQwertyKey('e', 60)).toBe(64)
    expect(pianoMidiForQwertyKey('p', 60)).toBe(76)
  })

  it('clamps octave base', () => {
    expect(shiftPianoOctaveBase(100, 24)).toBe(111)
    expect(shiftPianoOctaveBase(0, -24)).toBe(0)
  })

  it('refuses append when the take would pass the part end', () => {
    const tape = emptyBrainstormTape()
    const result = appendTapeGesture(tape, { offsetTick: 0, duration: 8, midis: [60] }, 0, 16)
    expect(result.ok).toBe(true)
    const full = appendTapeGesture(result.tape, { offsetTick: 10, duration: 8, midis: [62] }, 0, 16)
    expect(full.ok).toBe(false)
    expect(full.reason).toBe('full')
  })

  it('commit skips overlapping gestures and writes the rest', () => {
    const doc = newSongDocument()
    let tape = emptyBrainstormTape()
    const steps = [
      { offsetTick: 0, duration: 8, midis: [60] },
      { offsetTick: 4, duration: 8, midis: [62] },
      { offsetTick: 16, duration: 4, midis: [55, 59] },
    ]
    for (const gesture of steps) {
      const next = appendTapeGesture(tape, gesture, 0, 64)
      expect(next.ok).toBe(true)
      if (!next.ok) return
      tape = next.tape
    }

    const committed = commitBrainstormTapeOnPart(doc, 'tier:1', 'melody', 0, tape)
    expect(committed.ok).toBe(true)
    if (!committed.ok) return
    expect(committed.skippedOffsets).toEqual([4])

    const melody = partNotesForRole(committed.document, 'tier:1', 'melody')
    expect(melody.some((n) => n.midi === 60)).toBe(true)
    expect(melody.some((n) => n.midi === 62)).toBe(false)
    expect(melody.filter((n) => n.midi === 55 || n.midi === 59)).toHaveLength(2)
  })

  it('commit adds chord tones at an existing start and skips time overlaps', () => {
    let doc = newSongDocument()
    const placed = insertNoteOnPart(doc, 'tier:1', {
      bar: 1,
      beat: 1,
      sixteenth: 0,
      role: 'melody',
      midi: 48,
      duration: 8,
    })
    expect(placed.ok).toBe(true)
    doc = placed.document

    let tape = emptyBrainstormTape()
    const chord = appendTapeGesture(tape, { offsetTick: 0, duration: 8, midis: [64] }, 0, 64)
    expect(chord.ok).toBe(true)
    if (!chord.ok) return
    const clash = appendTapeGesture(chord.tape, { offsetTick: 4, duration: 8, midis: [67] }, 0, 64)
    expect(clash.ok).toBe(true)
    if (!clash.ok) return

    const committed = commitBrainstormTapeOnPart(doc, 'tier:1', 'melody', 0, clash.tape)
    expect(committed.ok).toBe(true)
    if (!committed.ok) return
    expect(committed.skippedOffsets).toEqual([4])
    const melody = partNotesForRole(committed.document, 'tier:1', 'melody')
    expect(melody).toHaveLength(2)
    expect(melody.map((n) => n.midi).sort()).toEqual([48, 64])
  })

  it('commit leaves document unchanged when part id is invalid', () => {
    const doc = newSongDocument()
    const result = commitBrainstormTapeOnPart(doc, 'bogus', 'melody', 0, emptyBrainstormTape())
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.document).toBe(doc)
  })
})
