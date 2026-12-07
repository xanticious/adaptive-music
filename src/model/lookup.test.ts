import { describe, expect, it } from 'vitest'
import { compileSong, resolveEnding, resolveTransitionInterlude } from '../audio/songCompile'
import type { SongFileJson } from '../audio/songSchema'
import demoCalm from '../songs/demo-major-calm.json'
import { importSong } from './importExport'
import { buildLookupIndex } from './lookupBuild'
import { resolveEndingId, resolveInterludeId } from './lookup'
import { buildLookupFromSongFile } from './lookupWire'

describe('resolveInterludeId', () => {
  it('returns the song default when from and to tiers match', () => {
    const doc = importSong({
      name: 'Same',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
      interludes: { default: { lengthBeats: 1, notes: [] } },
    })
    const index = buildLookupIndex(doc)
    expect(resolveInterludeId(index, 1, 1, 2, 1)).toBe('default')
  })

  it('falls back to the song default interlude', () => {
    const doc = importSong({
      name: 'Fallback',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }],
      interludes: { only: { lengthBeats: 1, notes: [] } },
      interludeDefaults: { song: 'only', byFromTier: {} },
    })
    const index = buildLookupIndex(doc)
    expect(resolveInterludeId(index, 1, 2, 1, 1)).toBe('only')
  })

  it('uses from-tier default before song default', () => {
    const doc = importSong({
      name: 'From',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }],
      interludes: {
        default: { lengthBeats: 1, notes: [] },
        leave: { lengthBeats: 1, notes: [] },
      },
      interludeDefaults: { song: 'default', byFromTier: { 1: 'leave' } },
    })
    const index = buildLookupIndex(doc)
    expect(resolveInterludeId(index, 1, 2, 1, 1)).toBe('leave')
  })

  it('prefers beat-specific assignment over any-beat', () => {
    const doc = importSong({
      name: 'Fixture',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
      interludes: {
        default: { lengthBeats: 1, notes: [] },
        stride: { name: 'Stride', lengthBeats: 2, notes: [] },
        fill: { name: 'Fill', lengthBeats: 1, notes: [] },
      },
      interludeDefaults: { song: 'default' },
      transitions: [
        { from: 1, to: 2, interlude: 'fill' },
        { from: 1, to: 2, at: '4.1', interlude: 'stride' },
      ],
      endingAssignments: [],
    })
    const index = buildLookupIndex(doc)
    expect(resolveInterludeId(index, 1, 2, 4, 1)).toBe('stride')
    expect(resolveInterludeId(index, 1, 2, 3, 1)).toBe('fill')
  })

  it('legacy demo uses pair map for every transition', () => {
    const raw = demoCalm as SongFileJson
    const index = buildLookupFromSongFile(raw)
    const compiled = compileSong(raw)
    const maxTier = compiled.maxTier
    for (let from = 1; from <= maxTier; from++) {
      for (let to = 1; to <= maxTier; to++) {
        if (from === to) continue
        for (const bar of [1, 4]) {
          for (let beat = 1; beat <= 4; beat++) {
            const id = resolveInterludeId(index, from, to, bar, beat)
            const clip = resolveTransitionInterlude(compiled, from, to, bar, beat).id
            expect(id).toBe(clip)
          }
        }
      }
    }
  })
})

describe('resolveEndingId', () => {
  it('tier-specific beats any-tier at same position', () => {
    const doc = importSong({
      name: 'Endings',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }],
      endingAssignments: [
        { at: '3.3', ending: 'hit' },
        { tier: 2, at: '3.3', ending: 'alt' },
      ],
      endings: {
        hit: { lengthBeats: 2, notes: [] },
        alt: { lengthBeats: 2, notes: [] },
        '*': { lengthBeats: 2, notes: [] },
      },
    })
    const index = buildLookupIndex(doc)
    expect(resolveEndingId(index, 2, 3, 3)).toBe('alt')
    expect(resolveEndingId(index, 1, 3, 3)).toBe('hit')
    expect(resolveEndingId(index, 1, 4, 1)).toBe('*')
  })

  it('matches legacy compile resolution on bundled shape', () => {
    const raw = demoCalm as SongFileJson
    const compiled = compileSong(raw)
    const index = buildLookupFromSongFile(raw)
    for (const tier of [1, 2, 3]) {
      for (const bar of [1, 2, 4]) {
        for (const beat of [1, 3]) {
          const fromIndex = resolveEndingId(index, tier, bar, beat)
          const fromCompile = resolveEnding(compiled, tier, bar, beat).key
          expect(fromIndex).toBe(fromCompile)
        }
      }
    }
  })
})

describe('compile player wiring', () => {
  it('beat-specific interlude clip at compile time', () => {
    const raw: SongFileJson = {
      name: 'Beat pick',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }],
      interludes: {
        default: { lengthBeats: 1, notes: [] },
        atBeat: { lengthBeats: 1, notes: [] },
      },
      interludeDefaults: { song: 'default' },
      transitions: [
        { from: 1, to: 2, interlude: 'default' },
        { from: 1, to: 2, at: '4.1', interlude: 'atBeat' },
      ],
    }
    const song = compileSong(raw)
    expect(resolveTransitionInterlude(song, 1, 2, 4, 1).id).toBe('atBeat')
    expect(resolveTransitionInterlude(song, 1, 2, 2, 1).id).toBe('default')
  })
})
