import { describe, expect, it } from 'vitest'
import { createActor } from 'xstate'
import { libraryMachine } from './libraryMachine'

describe('libraryMachine', () => {
  it('includes bundled songs and appends imported files', () => {
    const actor = createActor(libraryMachine)
    actor.start()
    const before = actor.getSnapshot().context.entries.length
    expect(before).toBeGreaterThan(0)
    actor.send({
      type: 'file.imported',
      raw: {
        name: 'Session',
        key: 'C Major',
        timeSignature: '4/4',
        loopLengthBars: 4,
        tiers: [{ notes: [] }],
      },
      fileName: 'session.json',
    })
    expect(actor.getSnapshot().context.entries.length).toBe(before + 1)
    expect(actor.getSnapshot().context.entries.at(-1)?.source).toBe('file')
  })
})
