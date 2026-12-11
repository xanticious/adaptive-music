import { describe, expect, it } from 'vitest'
import { generalUserSoundfontUrl, isSoundfontBinary } from './soundfontAsset'

describe('soundfontAsset', () => {
  it('builds url under vite base', () => {
    expect(generalUserSoundfontUrl()).toMatch(/data\/soundfonts\/GeneralUser-GS\.sf2$/)
  })

  it('detects RIFF soundfonts', () => {
    const buf = new ArrayBuffer(8)
    new Uint8Array(buf).set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0])
    expect(isSoundfontBinary(buf)).toBe(true)
  })

  it('rejects HTML responses', () => {
    const buf = new ArrayBuffer(8)
    new Uint8Array(buf).set([0x3c, 0x21, 0x64, 0x6f, 0, 0, 0, 0])
    expect(isSoundfontBinary(buf)).toBe(false)
  })
})
