import type { InstrumentRole } from '../audio/patterns'
import {
  addEndingAssignment,
  addInterludeAssignment,
  removeEndingAssignment,
  removeInterludeAssignment,
  updateEndingAssignment,
  updateInterludeAssignment,
} from './assignmentsEdit'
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
import { setMetadata } from './metadataFields'
import { setLoopLengthBars, setTimeSignature } from './metadataEdit'
import {
  addRoleToTier,
  addTier,
  removeRoleFromTier,
  removeTier,
  setTierMixValue,
  updateTier,
} from './tiers'
import {
  clearNotesSpanOnPart,
  deleteNotesOnPart,
  insertNoteOnPart,
  moveNotesOnPart,
  nudgeNotesOnPart,
  resizeNotesOnPart,
  transposeNotesOnPart,
} from './partNotesEdit'
import type {
  ClipId,
  EditResult,
  InterludeAssignment,
  MixInstrument,
  Note,
  SongDocument,
} from './types'

export type DocumentApplyInput =
  | { type: 'setMetadata'; name?: string; description?: string; key?: string }
  | { type: 'setTimeSignature'; timeSignature: string }
  | { type: 'setLoopLengthBars'; loopLengthBars: number }
  | { type: 'addTier' }
  | { type: 'removeTier'; tierIndex: number }
  | { type: 'updateTier'; tierIndex: number; name?: string; description?: string; items?: string[] }
  | { type: 'setTierMix'; tierIndex: number; instrument: MixInstrument; value: number }
  | { type: 'addRoleToTier'; tierIndex: number; role: InstrumentRole }
  | { type: 'removeRoleFromTier'; tierIndex: number; role: InstrumentRole }
  | { type: 'addInterludeClip'; name: string; lengthBeats: number }
  | { type: 'addEndingClip'; name: string; lengthBeats: number }
  | { type: 'renameClip'; library: 'interludes' | 'endings'; clipId: ClipId; name: string }
  | {
      type: 'setClipLength'
      library: 'interludes' | 'endings'
      clipId: ClipId
      lengthBeats: number
    }
  | { type: 'duplicateInterludeClip'; clipId: ClipId }
  | { type: 'duplicateEndingClip'; clipId: ClipId }
  | { type: 'removeInterludeClip'; clipId: ClipId; purgeReferences: boolean }
  | { type: 'removeEndingClip'; clipId: ClipId; purgeReferences: boolean }
  | {
      type: 'setInterludeDefaults'
      song?: ClipId
      fromTier?: { tier: number; clipId: ClipId | null }
    }
  | { type: 'addInterludeAssignment'; row: Omit<InterludeAssignment, 'id'> }
  | { type: 'addEndingAssignment'; row: Omit<SongDocument['endingAssignments'][0], 'id'> }
  | {
      type: 'updateInterludeAssignment'
      id: string
      patch: Partial<Omit<InterludeAssignment, 'id'>>
    }
  | {
      type: 'updateEndingAssignment'
      id: string
      patch: Partial<Omit<SongDocument['endingAssignments'][0], 'id'>>
    }
  | { type: 'removeInterludeAssignment'; id: string }
  | { type: 'removeEndingAssignment'; id: string }
  | { type: 'insertNoteOnPart'; partId: string; note: Note }
  | { type: 'deleteNotesOnPart'; partId: string; selection: Note[] }
  | { type: 'resizeNotesOnPart'; partId: string; selection: Note[]; deltaDuration: number }
  | { type: 'moveNotesOnPart'; partId: string; selection: Note[]; deltaTicks: number }
  | {
      type: 'transposeNotesOnPart'
      partId: string
      selection: Note[]
      mode: 'diatonic' | 'chromatic'
      direction: -1 | 1
    }
  | {
      type: 'clearNotesSpanOnPart'
      partId: string
      role: InstrumentRole
      startTick: number
      spanDuration: number
    }
  | {
      type: 'nudgeNotesOnPart'
      partId: string
      selection: Note[]
      deltaTicks: number
      deltaMidi: number
    }

export function applyDocumentEdit(doc: SongDocument, input: DocumentApplyInput): EditResult {
  switch (input.type) {
    case 'setMetadata':
      return setMetadata(doc, {
        name: input.name,
        description: input.description,
        key: input.key,
      })
    case 'setTimeSignature':
      return setTimeSignature(doc, input.timeSignature)
    case 'setLoopLengthBars':
      return setLoopLengthBars(doc, input.loopLengthBars)
    case 'addTier':
      return addTier(doc)
    case 'removeTier':
      return removeTier(doc, input.tierIndex)
    case 'updateTier':
      return updateTier(doc, input.tierIndex, {
        name: input.name,
        description: input.description,
        items: input.items,
      })
    case 'setTierMix':
      return setTierMixValue(doc, input.tierIndex, input.instrument, input.value)
    case 'addRoleToTier':
      return addRoleToTier(doc, input.tierIndex, input.role)
    case 'removeRoleFromTier':
      return removeRoleFromTier(doc, input.tierIndex, input.role)
    case 'addInterludeClip':
      return addInterludeClip(doc, input.name, input.lengthBeats)
    case 'addEndingClip':
      return addEndingClip(doc, input.name, input.lengthBeats)
    case 'renameClip':
      return renameClip(doc, input.library, input.clipId, input.name)
    case 'setClipLength':
      return setClipLength(doc, input.library, input.clipId, input.lengthBeats)
    case 'duplicateInterludeClip':
      return duplicateInterludeClip(doc, input.clipId)
    case 'duplicateEndingClip':
      return duplicateEndingClip(doc, input.clipId)
    case 'removeInterludeClip':
      return removeInterludeClip(doc, input.clipId, input.purgeReferences)
    case 'removeEndingClip':
      return removeEndingClip(doc, input.clipId, input.purgeReferences)
    case 'setInterludeDefaults':
      return setInterludeDefaults(doc, { song: input.song, fromTier: input.fromTier })
    case 'addInterludeAssignment':
      return addInterludeAssignment(doc, input.row)
    case 'addEndingAssignment':
      return addEndingAssignment(doc, input.row)
    case 'updateInterludeAssignment':
      return updateInterludeAssignment(doc, input.id, input.patch)
    case 'updateEndingAssignment':
      return updateEndingAssignment(doc, input.id, input.patch)
    case 'removeInterludeAssignment':
      return removeInterludeAssignment(doc, input.id)
    case 'removeEndingAssignment':
      return removeEndingAssignment(doc, input.id)
    case 'insertNoteOnPart':
      return insertNoteOnPart(doc, input.partId, input.note)
    case 'deleteNotesOnPart':
      return deleteNotesOnPart(doc, input.partId, input.selection)
    case 'resizeNotesOnPart':
      return resizeNotesOnPart(doc, input.partId, input.selection, input.deltaDuration)
    case 'moveNotesOnPart':
      return moveNotesOnPart(doc, input.partId, input.selection, input.deltaTicks)
    case 'transposeNotesOnPart':
      return transposeNotesOnPart(doc, input.partId, input.selection, input.mode, input.direction)
    case 'clearNotesSpanOnPart':
      return clearNotesSpanOnPart(
        doc,
        input.partId,
        input.role,
        input.startTick,
        input.spanDuration
      )
    case 'nudgeNotesOnPart':
      return nudgeNotesOnPart(doc, input.partId, input.selection, input.deltaTicks, input.deltaMidi)
    default: {
      const _exhaustive: never = input
      return _exhaustive
    }
  }
}
