import { describe, expect, it } from 'vitest'
import { buildAbcHeaderText, buildAbcVoicesText } from './abcEdit'
import { importSong } from './importExport'

describe('abcEdit', () => {
  it('builds header with meter and key', () => {
    const doc = importSong({
      name: 'Song',
      key: 'G Major',
      timeSignature: '3/4',
      loopLengthBars: 1,
      tiers: [{ name: 'A', notes: [] }],
    })
    const header = buildAbcHeaderText(doc, 'tier:1')
    expect(header).toContain('M:3/4')
    expect(header).toContain('K:G')
    expect(header).toContain('T:A')
  })

  it('returns null for invalid part', () => {
    const doc = importSong({
      name: 'Song',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 1,
      tiers: [{ notes: [] }],
    })
    expect(buildAbcVoicesText(doc, 'nope', 'melody')).toBeNull()
  })
})
