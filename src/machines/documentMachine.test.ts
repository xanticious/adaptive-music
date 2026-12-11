import { describe, expect, it } from 'vitest'
import { createActor } from 'xstate'
import { exportSong, importSong } from '../model'
import { documentMachine } from './documentMachine'

const minimalRaw = {
  name: 'Demo',
  key: 'C Major',
  timeSignature: '4/4',
  loopLengthBars: 4,
  tiers: [{ notes: [] }],
}

describe('documentMachine', () => {
  it('queues navigation while no document is open', () => {
    const actor = createActor(documentMachine)
    actor.start()
    expect(actor.getSnapshot().value).toBe('empty')
    actor.send({ type: 'request.navigate', route: { page: 'landing' } })
    expect(actor.getSnapshot().context.pendingNavigateRoute).toEqual({ page: 'landing' })
  })

  it('opens a document and marks edits dirty', () => {
    const actor = createActor(documentMachine)
    actor.start()
    actor.send({ type: 'open.library', entryId: 'builtin:demo', raw: minimalRaw })
    expect(actor.getSnapshot().context.document?.name).toBe('Demo')
    actor.send({ type: 'edit', input: { type: 'setMetadata', name: 'Renamed' } })
    expect(actor.getSnapshot().context.dirty).toBe(true)
    expect(actor.getSnapshot().context.document?.name).toBe('Renamed')
  })

  it('prompts before replacing a dirty document', () => {
    const actor = createActor(documentMachine)
    actor.start()
    actor.send({ type: 'open.new' })
    actor.send({ type: 'edit', input: { type: 'setMetadata', name: 'Dirty' } })
    actor.send({
      type: 'request.open.library',
      entryId: 'builtin:x',
      raw: { ...minimalRaw, name: 'Other' },
    })
    expect(actor.getSnapshot().value).toBe('confirming')
    expect(actor.getSnapshot().context.document?.name).toBe('Dirty')
    actor.send({ type: 'confirm.cancel' })
    expect(actor.getSnapshot().context.document?.name).toBe('Dirty')
  })

  it('replaces the document after discard is confirmed', () => {
    const actor = createActor(documentMachine)
    actor.start()
    actor.send({ type: 'open.new' })
    actor.send({ type: 'edit', input: { type: 'setMetadata', name: 'Dirty' } })
    actor.send({
      type: 'request.open.library',
      entryId: 'builtin:y',
      raw: { ...minimalRaw, name: 'Fresh' },
    })
    actor.send({ type: 'confirm.yes' })
    expect(actor.getSnapshot().context.document?.name).toBe('Fresh')
    expect(actor.getSnapshot().context.dirty).toBe(false)
  })

  it('keeps notes when a meter change is cancelled', () => {
    const actor = createActor(documentMachine)
    actor.start()
    const doc = importSong({
      name: 'N',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [
        {
          notes: [{ bar: 1, beat: 1, role: 'melody', midi: 60, duration: 4 }],
        },
      ],
    })
    actor.send({ type: 'open.import', raw: exportSong(doc) })
    expect(actor.getSnapshot().context.document?.tiers[0]!.notes).toHaveLength(1)
    actor.send({ type: 'request.timeSignature', timeSignature: '3/4' })
    expect(actor.getSnapshot().value).toBe('confirming')
    actor.send({ type: 'confirm.cancel' })
    expect(actor.getSnapshot().context.document?.tiers[0]!.notes).toHaveLength(1)
  })

  it('removes notes when a meter change is confirmed', () => {
    const actor = createActor(documentMachine)
    actor.start()
    const doc = importSong({
      name: 'N',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [
        {
          notes: [{ bar: 1, beat: 1, role: 'melody', midi: 60, duration: 4 }],
        },
      ],
    })
    actor.send({ type: 'open.import', raw: exportSong(doc) })
    actor.send({ type: 'request.timeSignature', timeSignature: '3/4' })
    actor.send({ type: 'confirm.yes' })
    expect(actor.getSnapshot().context.document?.tiers[0]!.notes).toHaveLength(0)
    expect(actor.getSnapshot().context.document?.timeSignature).toBe('3/4')
  })

  it('undoes the last edit', () => {
    const actor = createActor(documentMachine)
    actor.start()
    actor.send({ type: 'open.library', entryId: 'builtin:demo', raw: minimalRaw })
    actor.send({ type: 'edit', input: { type: 'setMetadata', name: 'A' } })
    actor.send({ type: 'edit', input: { type: 'setMetadata', name: 'B' } })
    actor.send({ type: 'undo' })
    expect(actor.getSnapshot().context.document?.name).toBe('A')
  })
})
