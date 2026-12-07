import { describe, expect, it } from 'vitest'
import { importSong } from './importExport'
import { addInterludeClip, duplicateInterludeClip, renameClip, setClipLength } from './clips'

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
