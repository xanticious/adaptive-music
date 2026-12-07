import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import {
  addEndingClip,
  addInterludeClip,
  duplicateEndingClip,
  duplicateInterludeClip,
  removeEndingClip,
  removeInterludeClip,
  renameClip,
  setClipLength,
  setInterludeDefaults,
} from './clips'

function docWithClips() {
  return importSong({
    name: 'C',
    key: 'C Major',
    timeSignature: '4/4',
    loopLengthBars: 4,
    tiers: [{ notes: [] }],
    interludes: {
      stride: {
        name: 'Old',
        lengthBeats: 4,
        notes: [{ bar: 1, beat: 1, role: 'melody', midi: 60, duration: 8 }],
      },
    },
    endings: { fin: { name: 'Fin', lengthBeats: 2, notes: [] } },
  })
}

describe('clips', () => {
  it('addInterludeClip allocates a unique id', () => {
    const doc = docWithClips()
    const added = addInterludeClip(doc, 'Stride', 2)
    expect(added.ok).toBe(true)
    if (added.ok) {
      expect(Object.keys(added.document.interludes)).toContain('stride-2')
    }
  })

  it('renameClip updates display name in either library', () => {
    const doc = docWithClips()
    const interlude = renameClip(doc, 'interludes', 'stride', 'New')
    expect(interlude.ok).toBe(true)
    if (interlude.ok) {
      expect(interlude.document.interludes.stride!.name).toBe('New')
    }
    const ending = renameClip(doc, 'endings', 'fin', 'End')
    expect(ending.ok).toBe(true)
    if (ending.ok) {
      expect(ending.document.endings.fin!.name).toBe('End')
    }
    expect(renameClip(doc, 'interludes', 'missing', 'X').ok).toBe(false)
  })

  it('setClipLength trims notes in interludes and endings', () => {
    const doc = docWithClips()
    const interlude = setClipLength(doc, 'interludes', 'stride', 2)
    expect(interlude.ok).toBe(true)
    if (interlude.ok) {
      expect(interlude.document.interludes.stride!.lengthBeats).toBe(2)
    }
    const ending = setClipLength(doc, 'endings', 'fin', 1)
    expect(ending.ok).toBe(true)
    expect(setClipLength(doc, 'interludes', 'nope', 1).ok).toBe(false)
  })

  it('manages ending clips and interlude defaults', () => {
    const doc = docWithClips()
    const ending = addEndingClip(doc, 'Tail', 2)
    expect(ending.ok).toBe(true)
    if (!ending.ok) return
    const endingId = Object.entries(ending.document.endings).find(
      ([, clip]) => clip.name === 'Tail'
    )![0]
    const dup = duplicateEndingClip(ending.document, endingId)
    expect(dup.ok).toBe(true)
    const defaults = setInterludeDefaults(doc, { song: 'stride' })
    expect(defaults.ok).toBe(true)
    if (defaults.ok) {
      expect(defaults.document.interludeDefaults.song).toBe('stride')
    }
    const cleared = setInterludeDefaults(doc, { fromTier: { tier: 1, clipId: null } })
    expect(cleared.ok).toBe(true)
    const removed = removeEndingClip(ending.document, endingId, false)
    expect(removed.ok).toBe(true)
    const added = addInterludeClip(doc, 'Disposable', 1)
    expect(added.ok).toBe(true)
    if (!added.ok) return
    const disposableId = Object.entries(added.document.interludes).find(
      ([, clip]) => clip.name === 'Disposable'
    )![0]
    const removedInterlude = removeInterludeClip(added.document, disposableId, false)
    expect(removedInterlude.ok).toBe(true)
  })

  it('refuses protected or unknown clip operations', () => {
    const doc = docWithClips()
    expect(removeInterludeClip(doc, 'missing', false).ok).toBe(false)
    expect(removeEndingClip(doc, 'missing', false).ok).toBe(false)
    expect(removeInterludeClip(doc, 'default', false).ok).toBe(false)
    expect(setInterludeDefaults(doc, { song: 'missing' }).ok).toBe(false)
    expect(setInterludeDefaults(doc, { fromTier: { tier: 9, clipId: 'stride' } }).ok).toBe(false)
    expect(setInterludeDefaults(doc, { fromTier: { tier: 1, clipId: 'stride' } }).ok).toBe(true)
    expect(setInterludeDefaults(doc, { fromTier: { tier: 1, clipId: 'missing' } }).ok).toBe(false)
    expect(duplicateEndingClip(doc, 'missing').ok).toBe(false)
    const withAssignment = importSong({
      name: 'C',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }, { notes: [] }],
      interludes: { a: { lengthBeats: 1, notes: [] } },
      transitions: [{ from: 1, to: 2, interlude: 'a' }],
    })
    expect(removeInterludeClip(withAssignment, 'a', false).ok).toBe(false)
    expect(removeInterludeClip(withAssignment, 'a', true).ok).toBe(true)
    const withEnding = importSong({
      name: 'C',
      key: 'C Major',
      timeSignature: '4/4',
      loopLengthBars: 4,
      tiers: [{ notes: [] }],
      endings: { e: { lengthBeats: 2, notes: [] } },
      endingAssignments: [{ at: '1.1', ending: 'e' }],
      endingFallback: 'default-ending',
    })
    expect(removeEndingClip(withEnding, 'e', false).ok).toBe(false)
    expect(removeEndingClip(withEnding, 'e', true).ok).toBe(true)
  })

  it('duplicateInterludeClip copies notes into a new library entry', () => {
    const doc = docWithClips()
    const dup = duplicateInterludeClip(doc, 'stride')
    expect(dup.ok).toBe(true)
    if (dup.ok) {
      const ids = Object.keys(dup.document.interludes)
      expect(ids.filter((id) => id !== 'default' && id !== 'stride').length).toBe(1)
    }
    expect(duplicateInterludeClip(doc, 'nope').ok).toBe(false)
  })
})
