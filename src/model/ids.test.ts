import { describe, expect, it } from 'vitest'
import { formatAssignmentBarBeat, parseBarBeatKey, slugifyName, uniqueClipId } from './ids'

describe('ids', () => {
  it('slugifyName produces stable clip ids', () => {
    expect(slugifyName('Stride fill')).toBe('stride-fill')
    expect(slugifyName('   ')).toBe('clip')
  })

  it('uniqueClipId adds numeric suffix on collision', () => {
    const used = new Set(['stride'])
    expect(uniqueClipId('stride', used)).toBe('stride-2')
    expect(uniqueClipId('fresh', used)).toBe('fresh')
  })

  it('parseBarBeatKey rejects invalid keys', () => {
    expect(parseBarBeatKey('0.1')).toBeNull()
    expect(parseBarBeatKey('1.0')).toBeNull()
  })

  it('parseBarBeatKey and formatAssignmentBarBeat round-trip', () => {
    const at = { bar: 4, beat: 1 }
    expect(parseBarBeatKey(formatAssignmentBarBeat(at))).toEqual(at)
    expect(parseBarBeatKey('bad')).toBeNull()
  })
})
