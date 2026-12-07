import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import { insertNoteOnPart, moveNotesOnPart, noteKey, resizeNotesOnPart } from './partNotesEdit'
import type { Note } from './types'

const baseNote = (overrides: Partial<Note> = {}): Note => ({
  bar: 1,
  beat: 1,
  sixteenth: 0,
  role: 'melody',
  midi: 60,
  duration: 4,
  ...overrides,
})

describe('partNotesEdit', () => {
  it('refuses overlap and leaves document unchanged', () => {
    const doc = importSong({
      name: 'C',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 2,
      tiers: [
        {
          notes: [
            baseNote({ duration: 8 }),
            baseNote({ bar: 1, beat: 2, sixteenth: 0, midi: 62, duration: 4 }),
          ],
        },
      ],
    })
    const tier = doc.tiers[0]!
    const chord = tier.notes.filter((n) => n.midi === 60)
    const fail = resizeNotesOnPart(doc, 'tier:1', chord, 4)
    expect(fail.ok).toBe(false)
    expect(fail.document).toBe(doc)
  })

  it('inserts a note on a tier part', () => {
    const doc = importSong({
      name: 'C',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 2,
      tiers: [{ notes: [] }],
    })
    const added = insertNoteOnPart(doc, 'tier:1', baseNote())
    expect(added.ok).toBe(true)
    if (added.ok) {
      expect(added.document.tiers[0]!.notes).toHaveLength(1)
    }
  })

  it('moves selection by ticks when no overlap', () => {
    const doc = importSong({
      name: 'C',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 2,
      tiers: [{ notes: [baseNote({ duration: 2 })] }],
    })
    const note = doc.tiers[0]!.notes[0]!
    const moved = moveNotesOnPart(doc, 'tier:1', [note], 4)
    expect(moved.ok).toBe(true)
    if (moved.ok) {
      expect(moved.document.tiers[0]!.notes[0]!.beat).toBe(2)
    }
  })

  it('stable note keys across chord members', () => {
    const a = baseNote({ midi: 60 })
    const b = baseNote({ midi: 64 })
    expect(noteKey(a)).not.toBe(noteKey(b))
  })
})
