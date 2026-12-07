import { describe, expect, it } from 'vitest'
import { routeNeedsDirtyPrompt } from './editorNavigation'

describe('routeNeedsDirtyPrompt', () => {
  it('prompts when leaving the editor with unsaved work', () => {
    expect(routeNeedsDirtyPrompt({ page: 'editor' }, { page: 'landing' })).toBe(true)
    expect(
      routeNeedsDirtyPrompt(
        { page: 'notes', songEntryId: 'builtin:ragtime', partId: 'tier:1' },
        { page: 'player' }
      )
    ).toBe(true)
  })

  it('does not prompt when entering the notes editor', () => {
    expect(
      routeNeedsDirtyPrompt(
        { page: 'editor' },
        { page: 'notes', songEntryId: 'builtin:ragtime', partId: 'tier:1' }
      )
    ).toBe(false)
  })
})
