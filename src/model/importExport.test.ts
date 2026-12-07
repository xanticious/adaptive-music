import { describe, expect, it } from 'vitest'
import { compileSong } from '../audio/songCompile'
import type { SongFileJson } from '../audio/songSchema'
import { degreeToMidi, parseKey } from '../audio/scales'
import demoCalm from '../songs/demo-major-calm.json'
import { addEndingAssignment } from './assignmentsEdit'
import { duplicateClipName, exportSong, importSong, newSongDocument } from './importExport'

describe('importSong', () => {
  it('bakes pitch strings to midi', () => {
    const doc = importSong({
      name: 'Pitch',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 1,
      tiers: [
        {
          notes: [{ bar: 1, beat: 1, role: 'melody', pitch: 'C4', duration: 4 }],
        },
      ],
    })
    expect(doc.tiers[0]!.notes[0]!.midi).toBe(60)
  })

  it('bakes degree notes to midi', () => {
    const doc = importSong({
      name: 'Deg',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 1,
      tiers: [
        {
          notes: [{ bar: 1, beat: 1, role: 'melody', degree: 2, octave: 1, duration: 4 }],
        },
      ],
    })
    const expected = degreeToMidi(parseKey('C Major'), 2, 1)
    expect(doc.tiers[0]!.notes[0]!.midi).toBe(expected)
  })

  it('round-trips legacy demo tier count and midi', () => {
    const raw = demoCalm as SongFileJson
    const doc = importSong(raw)
    const out = exportSong(doc)
    expect(out.tiers.length).toBe(raw.tiers.length)
    const compiledOut = compileSong(out)
    for (let ti = 0; ti < doc.tiers.length; ti++) {
      for (let ni = 0; ni < doc.tiers[ti]!.notes.length; ni++) {
        const docMidi = doc.tiers[ti]!.notes[ni]!.midi
        const patNote = compiledOut.tiers[ti]!.pattern[ni]!
        expect(patNote.absoluteMidi).toBe(docMidi)
      }
    }
  })
})

describe('newSongDocument', () => {
  it('creates defaults for interlude and ending fallback', () => {
    const doc = newSongDocument()
    expect(doc.interludeDefaults.song).toBe('default')
    expect(doc.endingFallback).toBe('default-ending')
    expect(doc.tiers).toHaveLength(1)
  })
})

describe('exportSong', () => {
  it('writes endings when multiple ending clips exist', () => {
    const imported = importSong({
      name: 'End',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
      endingAssignments: [],
      endings: {
        a: { lengthBeats: 2, notes: [] },
        b: { lengthBeats: 2, notes: [] },
      },
      endingFallback: 'a',
    })
    const raw = exportSong(imported)
    expect(raw.endings).toBeDefined()
    expect(Object.keys(raw.endings ?? {})).toHaveLength(2)
  })

  it('omits endings when only the silent fallback clip remains', () => {
    const imported = importSong({
      name: 'Legacy',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
    })
    const fb = imported.endings[imported.endingFallback]!
    const doc = {
      ...imported,
      endings: { [imported.endingFallback]: { ...fb, notes: [] } },
    }
    const raw = exportSong(doc)
    expect(raw.endings).toBeUndefined()
    expect(raw.endingAssignments).toBeUndefined()
  })

  it('serializes interludeDefaults byFromTier keys as strings', () => {
    const doc = importSong({
      name: 'D',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
      interludeDefaults: { song: 'default', byFromTier: { 1: 'default' } },
      interludes: { default: { lengthBeats: 1, notes: [] } },
    })
    const raw = exportSong(doc)
    expect(raw.interludeDefaults?.byFromTier?.['1']).toBe('default')
  })

  it('writes endings when assignments exist', () => {
    let doc = newSongDocument()
    doc = {
      ...doc,
      endings: {
        ...doc.endings,
        hit: { id: 'hit', name: 'Hit', lengthBeats: 2, notes: [] },
      },
    }
    const ok = addEndingAssignment(doc, { at: { bar: 4, beat: 1 }, endingId: 'hit' })
    expect(ok.ok).toBe(true)
    if (ok.ok) {
      const raw = exportSong(ok.document)
      expect(raw.endings?.hit).toBeDefined()
      expect(raw.endingAssignments).toHaveLength(1)
      expect(raw.endingFallback).toBe('default-ending')
    }
  })
})

describe('duplicateClipName', () => {
  it('builds a slug with a copy suffix', () => {
    expect(duplicateClipName('Stride')).toBe('stride-copy')
  })
})

describe('importSong legacy endings', () => {
  it('uses interlude record keys as names when the clip omits one', () => {
    const doc = importSong({
      name: 'Interludes',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
      interludes: { custom: { lengthBeats: 1, notes: [] } },
    })
    expect(doc.interludes.custom!.name).toBe('custom')
  })

  it('synthesizes a star fallback when the file omits it', () => {
    const doc = importSong({
      name: 'LegacyEnd',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
      endings: { '4.1': { lengthBeats: 2, notes: [] } },
    })
    expect(doc.endings['*']).toBeDefined()
    expect(doc.endingAssignments.some((row) => row.endingId === '4.1')).toBe(true)
  })
})

describe('importSong current format', () => {
  it('reads endingAssignments when present', () => {
    const doc = importSong({
      name: 'Cur',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
      endingAssignments: [{ tier: 1, at: '2.1', ending: 'hit' }],
      endings: { hit: { lengthBeats: 2, notes: [] } },
      endingFallback: 'hit',
    })
    expect(doc.endingAssignments).toHaveLength(1)
    expect(doc.endingAssignments[0]!.at).toEqual({ bar: 2, beat: 1 })
  })

  it('skips ending rows with malformed positions', () => {
    const doc = importSong({
      name: 'Cur',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
      endingAssignments: [
        { at: 'not-a-beat', ending: 'hit' },
        { at: '2.1', ending: 'hit' },
      ],
      endings: { hit: { lengthBeats: 2, notes: [] } },
      endingFallback: 'hit',
    })
    expect(doc.endingAssignments).toHaveLength(1)
  })

  it('creates a fallback clip when the library omits it', () => {
    const doc = importSong({
      name: 'Cur',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
      endingAssignments: [],
      endings: {},
      endingFallback: 'custom',
    })
    expect(doc.endings.custom).toBeDefined()
  })
})
