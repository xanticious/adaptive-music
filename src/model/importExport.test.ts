import { describe, expect, it } from 'vitest'
import { compileSong } from '../audio/songCompile'
import type { SongFileJson } from '../audio/songSchema'
import { degreeToMidi, parseKey } from '../audio/scales'
import demoCalm from '../songs/demo-major-calm.json'
import { exportSong, importSong } from './importExport'

describe('importSong', () => {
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