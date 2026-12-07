import { describe, expect, it } from 'vitest'
import { createActor } from 'xstate'
import { songEditorMachine } from './songEditorMachine'

describe('songEditorMachine', () => {
  it('tracks the selected tier and resets on document replace', () => {
    const actor = createActor(songEditorMachine)
    actor.start()
    actor.send({ type: 'selectTier', tierIndex: 2 })
    expect(actor.getSnapshot().context.selectedTierIndex).toBe(2)
    actor.send({ type: 'document.replaced' })
    expect(actor.getSnapshot().context.selectedTierIndex).toBe(0)
  })
})
