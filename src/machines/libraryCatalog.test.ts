import { describe, expect, it } from 'vitest'
import { addFileLibraryEntry, initialLibraryEntries } from './libraryCatalog'

describe('libraryCatalog', () => {
  it('lists bundled songs and creates unique file import ids', () => {
    expect(initialLibraryEntries().length).toBeGreaterThan(0)
    const raw = {
      name: 'One',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
    }
    const a = addFileLibraryEntry(raw, 'one.json')
    const b = addFileLibraryEntry(raw, 'one.json')
    expect(a.id).not.toBe(b.id)
    expect(a.source).toBe('file')
  })
})
