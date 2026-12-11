import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import { chordSymbolForMidis, leadSheetCellAt, paletteForKey, pitchClassName } from './leadSheet'
import { partNotesForRole, replaceRoleNotesInSpanOnPart } from './partNotesEdit'
import { parsePartRef, readPartNotes } from './partResolve'
import type { Note } from './types'

const harmony = (overrides: Partial<Note> = {}): Note => ({
  bar: 1,
  beat: 1,
  sixteenth: 0,
  role: 'harmony',
  midi: 60,
  duration: 4,
  ...overrides,
})

describe('leadSheet', () => {
  it('names a major triad and slash chord', () => {
    expect(chordSymbolForMidis('C Major', [60, 64, 67])).toBe('C')
    expect(chordSymbolForMidis('C Major', [52, 60, 64, 67])).toBe('C/E')
  })

  it('marks mixed durations as ambiguous', () => {
    const doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 1,
      tiers: [
        {
          notes: [harmony({ midi: 60, duration: 4 }), harmony({ midi: 64, duration: 2 })],
        },
      ],
    })
    const roleNotes = partNotesForRole(doc, 'tier:1', 'harmony')
    const cell = leadSheetCellAt('C Major', roleNotes, 0, 4, '4/4')
    expect(cell.kind).toBe('ambiguous')
  })

  it('round-trips C and A/C through replace span', () => {
    let doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 2,
      tiers: [{ notes: [] }],
    })
    doc = replaceRoleNotesInSpanOnPart(doc, 'tier:1', 'harmony', 0, 4, [60, 64, 67]).document
    let roleNotes = partNotesForRole(doc, 'tier:1', 'harmony')
    expect(leadSheetCellAt('C Major', roleNotes, 0, 4, '4/4')).toMatchObject({
      kind: 'symbol',
      symbol: 'C',
    })
    doc = replaceRoleNotesInSpanOnPart(doc, 'tier:1', 'harmony', 0, 4, [52, 60, 64, 67]).document
    roleNotes = partNotesForRole(doc, 'tier:1', 'harmony')
    expect(leadSheetCellAt('C Major', roleNotes, 0, 4, '4/4')).toMatchObject({
      kind: 'symbol',
      symbol: 'C/E',
    })
  })

  it('pastes copied voicing into the next bar', () => {
    let doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 2,
      tiers: [{ notes: [] }],
    })
    const midis = [60, 64, 67]
    doc = replaceRoleNotesInSpanOnPart(doc, 'tier:1', 'harmony', 0, 4, midis).document
    doc = replaceRoleNotesInSpanOnPart(doc, 'tier:1', 'harmony', 16, 4, midis).document
    const ref = parsePartRef('tier:1')!
    const notes = readPartNotes(doc, ref)!
    const bar2 = notes.filter((n) => n.bar === 2 && n.role === 'harmony')
    expect(bar2.map((n) => n.midi).sort((a, b) => a - b)).toEqual(midis)
  })

  it('uses flat spelling in flat keys', () => {
    expect(pitchClassName('Bb Major', 10)).toBe('Bb')
  })

  it('builds a diatonic palette', () => {
    const entries = paletteForKey('C Major')
    expect(entries.some((e) => e.label === 'G7')).toBe(true)
    expect(entries.some((e) => e.label === 'Dm')).toBe(true)
  })
})
