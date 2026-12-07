import { describe, expect, it } from 'vitest'
import { createActor } from 'xstate'
import { newSongDocument } from '../model'
import { exportSong } from '../model/importExport'
import { transportMachine } from './transportActor'

describe('transportMachine', () => {
  it('loads a document and exposes engine snapshot', () => {
    const actor = createActor(transportMachine)
    actor.start()
    const doc = newSongDocument()
    doc.name = 'Transport test'
    actor.send({ type: 'document.load', raw: exportSong(doc) })
    expect(actor.getSnapshot().context.snapshot.songName).toBe('Transport test')
    expect(actor.getSnapshot().context.snapshot.maxTier).toBe(1)
    actor.stop()
  })

  it('stores song and audition tempos separately', () => {
    const actor = createActor(transportMachine)
    actor.start()
    actor.send({ type: 'tempo.song', bpm: 90 })
    actor.send({ type: 'tempo.audition', bpm: 120 })
    const snap = actor.getSnapshot().context.snapshot
    expect(snap.songTempo).toBe(90)
    expect(snap.auditionTempo).toBe(120)
    actor.stop()
  })
})
