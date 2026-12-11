import { describe, expect, it } from 'vitest'
import {
  abcNotesEquivalent,
  abcPrintParseVoiceIdentity,
  parseAbcVoicesText,
  printAbcVoiceBody,
  spanNotesFromRoleNotes,
} from './abc'
import { applyAbcVoicesTextOnPart, buildAbcVoicesText } from './abcEdit'
import { importSong } from './importExport'
import { partNotesForRole, replaceRoleNotesInSpanOnPart } from './partNotesEdit'
import type { Note } from './types'

const melody = (overrides: Partial<Note> = {}): Note => ({
  bar: 1,
  beat: 1,
  sixteenth: 0,
  role: 'melody',
  midi: 60,
  duration: 4,
  ...overrides,
})

describe('abc', () => {
  it('print then parse of a one-bar melody is the identity', () => {
    const notes = spanNotesFromRoleNotes([
      melody({ midi: 60, duration: 4 }),
      melody({ midi: 62, duration: 4, beat: 2, sixteenth: 0 }),
      melody({ midi: 64, duration: 8, beat: 3, sixteenth: 0 }),
    ])
    const roundTrip = abcPrintParseVoiceIdentity('melody', notes, '4/4', 16)
    expect(roundTrip).not.toBeNull()
    expect(abcNotesEquivalent(notes, spanNotesFromRoleNotes(roundTrip!), '4/4')).toBe(true)
  })

  it('rejects tuplets', () => {
    const parsed = parseAbcVoicesText('V:melody (3cde', '4/4', 16, ['melody'])
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) expect(parsed.error.message).toContain('Tuplets')
  })

  it('does not apply a bad parse to the document', () => {
    let doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 1,
      tiers: [{ notes: [melody({ midi: 60, duration: 4 })] }],
    })
    const before = partNotesForRole(doc, 'tier:1', 'melody')
    const applied = applyAbcVoicesTextOnPart(doc, 'tier:1', 'melody', 'V:melody (3cde')
    expect(applied.ok).toBe(false)
    expect(partNotesForRole(applied.document, 'tier:1', 'melody')).toEqual(before)
  })

  it('builds voices for roles with notes plus empty selection', () => {
    let doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 1,
      tiers: [
        {
          notes: [melody({ midi: 60, duration: 4 })],
          mix: { melody: 0.8, harmony: 0.6 },
        },
      ],
    })
    const text = buildAbcVoicesText(doc, 'tier:1', 'harmony')
    expect(text).toContain('V:melody')
    expect(text).toContain('V:harmony')
  })

  it('applies a pitch change from ABC text', () => {
    let doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 1,
      tiers: [{ notes: [melody({ midi: 60, duration: 16 })] }],
    })
    const voices = buildAbcVoicesText(doc, 'tier:1', 'melody')!
    const edited = voices.replace('c', 'd')
    const applied = applyAbcVoicesTextOnPart(doc, 'tier:1', 'melody', edited)
    expect(applied.ok).toBe(true)
    const notes = partNotesForRole(applied.document, 'tier:1', 'melody')
    expect(notes[0]?.midi).toBe(62)
  })

  it('prints chord brackets', () => {
    let doc = importSong({
      name: 'T',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 1,
      tiers: [{ notes: [] }],
    })
    doc = replaceRoleNotesInSpanOnPart(doc, 'tier:1', 'harmony', 0, 4, [60, 64, 67]).document
    const body = printAbcVoiceBody(
      spanNotesFromRoleNotes(partNotesForRole(doc, 'tier:1', 'harmony')),
      '4/4',
      16
    )
    expect(body.toLowerCase()).toContain('[ceg]')
  })
})
