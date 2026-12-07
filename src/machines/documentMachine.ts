import { assign, setup } from 'xstate'
import type { SongFileJson } from '../audio/songSchema'
import type { InstrumentRole } from '../audio/patterns'
import {
  applyDocumentEdit,
  clipLengthChangeNeedsConfirm,
  documentHasAnyNotes,
  endingClipUsageCount,
  importSong,
  interludeClipUsageCount,
  loopLengthChangeNeedsConfirm,
  newSongDocument,
  type DocumentApplyInput,
} from '../model'
import type { SongDocument } from '../model/types'
import type { AppRoute } from './routes'

const MAX_UNDO = 100

export type PendingReplace =
  | { kind: 'library'; entryId: string; raw: SongFileJson }
  | { kind: 'import'; raw: SongFileJson }
  | { kind: 'new' }
  | { kind: 'navigate'; route: AppRoute }

export type PendingConfirm =
  | { kind: 'replace'; replace: PendingReplace }
  | { kind: 'timeSignature'; timeSignature: string }
  | { kind: 'removeTier'; tierIndex: number }
  | { kind: 'loopLength'; loopLengthBars: number }
  | {
      kind: 'clipLength'
      library: 'interludes' | 'endings'
      clipId: string
      lengthBeats: number
    }
  | {
      kind: 'removeClip'
      library: 'interludes' | 'endings'
      clipId: string
    }
  | { kind: 'removeRole'; tierIndex: number; role: InstrumentRole }

export type DocumentMachineEvent =
  | { type: 'open.library'; entryId: string; raw: SongFileJson }
  | { type: 'open.import'; raw: SongFileJson }
  | { type: 'open.new' }
  | { type: 'request.open.library'; entryId: string; raw: SongFileJson }
  | { type: 'request.open.import'; raw: SongFileJson }
  | { type: 'request.open.new' }
  | { type: 'request.navigate'; route: AppRoute }
  | { type: 'edit'; input: DocumentApplyInput }
  | { type: 'request.timeSignature'; timeSignature: string }
  | { type: 'request.removeTier'; tierIndex: number }
  | { type: 'request.loopLength'; loopLengthBars: number }
  | {
      type: 'request.clipLength'
      library: 'interludes' | 'endings'
      clipId: string
      lengthBeats: number
    }
  | { type: 'request.removeClip'; library: 'interludes' | 'endings'; clipId: string }
  | { type: 'request.removeRole'; tierIndex: number; role: InstrumentRole }
  | { type: 'confirm.yes' }
  | { type: 'confirm.cancel' }
  | { type: 'confirm.downloadAndReplace' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'downloaded' }
  | { type: 'navigate.acked' }
  | { type: 'import.parseError'; message: string }

export type DocumentMachineContext = {
  document: SongDocument | null
  dirty: boolean
  undoStack: SongDocument[]
  redoStack: SongDocument[]
  statusError: string | null
  sourceEntryId: string | null
  pendingConfirm: PendingConfirm | null
  pendingNavigateRoute: AppRoute | null
}

function withDocument(context: DocumentMachineContext): SongDocument {
  if (!context.document) return newSongDocument()
  return context.document
}

export const documentMachine = setup({
  types: {} as {
    context: DocumentMachineContext
    events: DocumentMachineEvent
  },
  guards: {},
  actions: {
    clearStatusError: assign({ statusError: null }),
    setStatusError: assign(({ event, context }) => {
      if (event.type !== 'edit' || context.document === null) return {}
      return {}
    }),
    replaceDocument: assign(({ event }) => {
      if (event.type === 'open.new' || event.type === 'request.open.new') {
        return {
          document: newSongDocument(),
          dirty: false,
          undoStack: [],
          redoStack: [],
          statusError: null,
          sourceEntryId: null,
          pendingConfirm: null,
          pendingNavigateRoute: null,
        }
      }
      if (event.type === 'open.library' || event.type === 'request.open.library') {
        const document = importSong(event.raw)
        return {
          document,
          dirty: false,
          undoStack: [],
          redoStack: [],
          statusError: null,
          sourceEntryId: event.entryId,
          pendingConfirm: null,
          pendingNavigateRoute: null,
        }
      }
      if (event.type === 'open.import' || event.type === 'request.open.import') {
        return {
          document: importSong(event.raw),
          dirty: false,
          undoStack: [],
          redoStack: [],
          statusError: null,
          sourceEntryId: null,
          pendingConfirm: null,
          pendingNavigateRoute: null,
        }
      }
      return {}
    }),
    navigateNow: assign(({ event }) => {
      if (event.type !== 'request.navigate') return {}
      return { pendingNavigateRoute: event.route, pendingConfirm: null }
    }),
    applyReplaceOnConfirm: assign(({ context }) => {
      const pending = context.pendingConfirm
      if (!pending || pending.kind !== 'replace') return { pendingConfirm: null }
      const replace = pending.replace
      if (replace.kind === 'navigate') {
        return { pendingNavigateRoute: replace.route, pendingConfirm: null, statusError: null }
      }
      if (replace.kind === 'library') {
        return {
          document: importSong(replace.raw),
          dirty: false,
          undoStack: [],
          redoStack: [],
          sourceEntryId: replace.entryId,
          pendingConfirm: null,
          statusError: null,
          pendingNavigateRoute: null,
        }
      }
      if (replace.kind === 'import') {
        return {
          document: importSong(replace.raw),
          dirty: false,
          undoStack: [],
          redoStack: [],
          sourceEntryId: null,
          pendingConfirm: null,
          statusError: null,
          pendingNavigateRoute: null,
        }
      }
      return {
        document: newSongDocument(),
        dirty: false,
        undoStack: [],
        redoStack: [],
        sourceEntryId: null,
        pendingConfirm: null,
        statusError: null,
        pendingNavigateRoute: null,
      }
    }),
    applyEdit: assign(({ context, event }) => {
      if (event.type !== 'edit' || !context.document) return {}
      const result = applyDocumentEdit(context.document, event.input)
      if (!result.ok) {
        return { statusError: result.error }
      }
      const undoStack = [...context.undoStack, context.document].slice(-MAX_UNDO)
      return {
        document: result.document,
        dirty: true,
        undoStack,
        redoStack: [],
        statusError: null,
      }
    }),
    undo: assign(({ context }) => {
      if (!context.document || context.undoStack.length === 0) return {}
      const previous = context.undoStack[context.undoStack.length - 1]!
      const undoStack = context.undoStack.slice(0, -1)
      const redoStack = [...context.redoStack, context.document]
      return {
        document: previous,
        undoStack,
        redoStack,
        dirty: true,
        statusError: null,
      }
    }),
    redo: assign(({ context }) => {
      if (!context.document || context.redoStack.length === 0) return {}
      const next = context.redoStack[context.redoStack.length - 1]!
      const redoStack = context.redoStack.slice(0, -1)
      const undoStack = [...context.undoStack, context.document]
      return {
        document: next,
        undoStack,
        redoStack,
        dirty: true,
        statusError: null,
      }
    }),
    markDownloaded: assign(({ context }) => ({
      dirty: false,
      statusError: null,
      undoStack: context.document ? [...context.undoStack, context.document].slice(-MAX_UNDO) : [],
    })),
    beginReplaceConfirm: assign(({ event }) => {
      let replace: PendingReplace
      if (event.type === 'request.open.library') {
        replace = { kind: 'library', entryId: event.entryId, raw: event.raw }
      } else if (event.type === 'request.open.import') {
        replace = { kind: 'import', raw: event.raw }
      } else if (event.type === 'request.open.new') {
        replace = { kind: 'new' }
      } else if (event.type === 'request.navigate') {
        replace = { kind: 'navigate', route: event.route }
      } else {
        return {}
      }
      return { pendingConfirm: { kind: 'replace', replace }, statusError: null }
    }),
    beginTimeSignatureConfirm: assign(({ event }) => {
      if (event.type !== 'request.timeSignature') return {}
      return {
        pendingConfirm: { kind: 'timeSignature', timeSignature: event.timeSignature },
        statusError: null,
      }
    }),
    beginRemoveTierConfirm: assign(({ event }) => {
      if (event.type !== 'request.removeTier') return {}
      return {
        pendingConfirm: { kind: 'removeTier', tierIndex: event.tierIndex },
        statusError: null,
      }
    }),
    beginLoopLengthConfirm: assign(({ event }) => {
      if (event.type !== 'request.loopLength') return {}
      return {
        pendingConfirm: { kind: 'loopLength', loopLengthBars: event.loopLengthBars },
        statusError: null,
      }
    }),
    beginClipLengthConfirm: assign(({ event }) => {
      if (event.type !== 'request.clipLength') return {}
      return {
        pendingConfirm: {
          kind: 'clipLength',
          library: event.library,
          clipId: event.clipId,
          lengthBeats: event.lengthBeats,
        },
        statusError: null,
      }
    }),
    beginRemoveClipConfirm: assign(({ event }) => {
      if (event.type !== 'request.removeClip') return {}
      return {
        pendingConfirm: {
          kind: 'removeClip',
          library: event.library,
          clipId: event.clipId,
        },
        statusError: null,
      }
    }),
    beginRemoveRoleConfirm: assign(({ event }) => {
      if (event.type !== 'request.removeRole') return {}
      return {
        pendingConfirm: {
          kind: 'removeRole',
          tierIndex: event.tierIndex,
          role: event.role,
        },
        statusError: null,
      }
    }),
    clearConfirm: assign({ pendingConfirm: null }),
    confirmDestructiveEdit: assign(({ context }) => {
      const pending = context.pendingConfirm
      if (!pending || !context.document) return { pendingConfirm: null }
      let input: DocumentApplyInput
      switch (pending.kind) {
        case 'timeSignature':
          input = { type: 'setTimeSignature', timeSignature: pending.timeSignature }
          break
        case 'removeTier':
          input = { type: 'removeTier', tierIndex: pending.tierIndex }
          break
        case 'loopLength':
          input = { type: 'setLoopLengthBars', loopLengthBars: pending.loopLengthBars }
          break
        case 'clipLength':
          input = {
            type: 'setClipLength',
            library: pending.library,
            clipId: pending.clipId,
            lengthBeats: pending.lengthBeats,
          }
          break
        case 'removeClip':
          input = {
            type: pending.library === 'interludes' ? 'removeInterludeClip' : 'removeEndingClip',
            clipId: pending.clipId,
            purgeReferences: true,
          }
          break
        case 'removeRole':
          input = {
            type: 'removeRoleFromTier',
            tierIndex: pending.tierIndex,
            role: pending.role,
          }
          break
        default:
          return { pendingConfirm: null }
      }
      const result = applyDocumentEdit(context.document, input)
      if (!result.ok) {
        return { statusError: result.error, pendingConfirm: null }
      }
      const undoStack = [...context.undoStack, context.document].slice(-MAX_UNDO)
      return {
        document: result.document,
        dirty: true,
        undoStack,
        redoStack: [],
        statusError: null,
        pendingConfirm: null,
      }
    }),
    clearPendingNavigate: assign({ pendingNavigateRoute: null }),
  },
}).createMachine({
  id: 'document',
  context: () => ({
    document: null,
    dirty: false,
    undoStack: [],
    redoStack: [],
    statusError: null,
    sourceEntryId: null,
    pendingConfirm: null,
    pendingNavigateRoute: null,
  }),
  on: {
    downloaded: { actions: 'markDownloaded' },
    'navigate.acked': { actions: 'clearPendingNavigate' },
    'import.parseError': { actions: assign(({ event }) => ({ statusError: event.message })) },
    'confirm.cancel': { actions: ['clearConfirm', 'clearStatusError'] },
  },
  states: {
    empty: {
      on: {
        'open.library': { target: 'editing', actions: 'replaceDocument' },
        'open.import': { target: 'editing', actions: 'replaceDocument' },
        'open.new': { target: 'editing', actions: 'replaceDocument' },
        'request.open.library': [
          {
            guard: ({ context }) => context.dirty,
            actions: 'beginReplaceConfirm',
            target: 'confirming',
          },
          { actions: 'replaceDocument', target: 'editing' },
        ],
        'request.open.import': [
          {
            guard: ({ context }) => context.dirty,
            actions: 'beginReplaceConfirm',
            target: 'confirming',
          },
          { actions: ['replaceDocument'], target: 'editing' },
        ],
        'request.open.new': [
          {
            guard: ({ context }) => context.dirty,
            actions: 'beginReplaceConfirm',
            target: 'confirming',
          },
          { actions: 'replaceDocument', target: 'editing' },
        ],
      },
    },
    editing: {
      on: {
        'open.library': { actions: 'replaceDocument' },
        'open.import': { actions: 'replaceDocument' },
        'open.new': { actions: 'replaceDocument' },
        'request.open.library': [
          {
            guard: ({ context }) => context.dirty,
            actions: 'beginReplaceConfirm',
            target: 'confirming',
          },
          { actions: 'replaceDocument' },
        ],
        'request.open.import': [
          {
            guard: ({ context }) => context.dirty,
            actions: 'beginReplaceConfirm',
            target: 'confirming',
          },
          { actions: 'replaceDocument' },
        ],
        'request.open.new': [
          {
            guard: ({ context }) => context.dirty,
            actions: 'beginReplaceConfirm',
            target: 'confirming',
          },
          { actions: 'replaceDocument' },
        ],
        'request.navigate': [
          {
            guard: ({ context }) => context.dirty,
            actions: 'beginReplaceConfirm',
            target: 'confirming',
          },
          { actions: 'navigateNow' },
        ],
        edit: { actions: 'applyEdit' },
        'request.timeSignature': [
          {
            guard: ({ context, event }) =>
              event.type === 'request.timeSignature' && documentHasAnyNotes(withDocument(context)),
            actions: 'beginTimeSignatureConfirm',
            target: 'confirming',
          },
          {
            actions: assign(({ context, event }) => {
              if (event.type !== 'request.timeSignature' || !context.document) return {}
              const result = applyDocumentEdit(context.document, {
                type: 'setTimeSignature',
                timeSignature: event.timeSignature,
              })
              if (!result.ok) return { statusError: result.error }
              const undoStack = [...context.undoStack, context.document].slice(-MAX_UNDO)
              return {
                document: result.document,
                dirty: true,
                undoStack,
                redoStack: [],
                statusError: null,
              }
            }),
          },
        ],
        'request.removeTier': {
          actions: 'beginRemoveTierConfirm',
          target: 'confirming',
        },
        'request.loopLength': [
          {
            guard: ({ context, event }) =>
              event.type === 'request.loopLength' &&
              loopLengthChangeNeedsConfirm(withDocument(context), event.loopLengthBars),
            actions: 'beginLoopLengthConfirm',
            target: 'confirming',
          },
          {
            actions: assign(({ context, event }) => {
              if (event.type !== 'request.loopLength' || !context.document) return {}
              const result = applyDocumentEdit(context.document, {
                type: 'setLoopLengthBars',
                loopLengthBars: event.loopLengthBars,
              })
              if (!result.ok) return { statusError: result.error }
              const undoStack = [...context.undoStack, context.document].slice(-MAX_UNDO)
              return {
                document: result.document,
                dirty: true,
                undoStack,
                redoStack: [],
                statusError: null,
              }
            }),
          },
        ],
        'request.clipLength': [
          {
            guard: ({ context, event }) =>
              event.type === 'request.clipLength' &&
              clipLengthChangeNeedsConfirm(
                withDocument(context),
                event.library,
                event.clipId,
                event.lengthBeats
              ),
            actions: 'beginClipLengthConfirm',
            target: 'confirming',
          },
          {
            actions: assign(({ context, event }) => {
              if (event.type !== 'request.clipLength' || !context.document) return {}
              const result = applyDocumentEdit(context.document, {
                type: 'setClipLength',
                library: event.library,
                clipId: event.clipId,
                lengthBeats: event.lengthBeats,
              })
              if (!result.ok) return { statusError: result.error }
              const undoStack = [...context.undoStack, context.document].slice(-MAX_UNDO)
              return {
                document: result.document,
                dirty: true,
                undoStack,
                redoStack: [],
                statusError: null,
              }
            }),
          },
        ],
        'request.removeClip': [
          {
            guard: ({ context, event }) => {
              if (event.type !== 'request.removeClip' || !context.document) return false
              const count =
                event.library === 'interludes'
                  ? interludeClipUsageCount(context.document, event.clipId)
                  : endingClipUsageCount(context.document, event.clipId)
              return count > 0
            },
            actions: 'beginRemoveClipConfirm',
            target: 'confirming',
          },
          {
            actions: assign(({ context, event }) => {
              if (event.type !== 'request.removeClip' || !context.document) return {}
              const input =
                event.library === 'interludes'
                  ? ({
                      type: 'removeInterludeClip',
                      clipId: event.clipId,
                      purgeReferences: false,
                    } as const)
                  : ({
                      type: 'removeEndingClip',
                      clipId: event.clipId,
                      purgeReferences: false,
                    } as const)
              const result = applyDocumentEdit(context.document, input)
              if (!result.ok) return { statusError: result.error }
              const undoStack = [...context.undoStack, context.document].slice(-MAX_UNDO)
              return {
                document: result.document,
                dirty: true,
                undoStack,
                redoStack: [],
                statusError: null,
              }
            }),
          },
        ],
        'request.removeRole': [
          {
            guard: ({ context, event }) =>
              event.type === 'request.removeRole' &&
              context.document !== null &&
              context.document.tiers[event.tierIndex]?.notes.some((n) => n.role === event.role) ===
                true,
            actions: 'beginRemoveRoleConfirm',
            target: 'confirming',
          },
          {
            actions: assign(({ context, event }) => {
              if (event.type !== 'request.removeRole' || !context.document) return {}
              const result = applyDocumentEdit(context.document, {
                type: 'removeRoleFromTier',
                tierIndex: event.tierIndex,
                role: event.role,
              })
              if (!result.ok) return { statusError: result.error }
              const undoStack = [...context.undoStack, context.document].slice(-MAX_UNDO)
              return {
                document: result.document,
                dirty: true,
                undoStack,
                redoStack: [],
                statusError: null,
              }
            }),
          },
        ],
        undo: { actions: 'undo' },
        redo: { actions: 'redo' },
      },
    },
    confirming: {
      on: {
        'confirm.yes': [
          {
            guard: ({ context }) => context.pendingConfirm?.kind === 'replace',
            actions: 'applyReplaceOnConfirm',
            target: 'editing',
          },
          {
            guard: ({ context }) =>
              context.pendingConfirm !== null && context.pendingConfirm.kind !== 'replace',
            actions: 'confirmDestructiveEdit',
            target: 'editing',
          },
        ],
        'confirm.cancel': { target: 'editing', actions: ['clearConfirm', 'clearStatusError'] },
        'confirm.downloadAndReplace': {
          actions: assign({ pendingConfirm: null }),
          target: 'editing',
        },
      },
    },
  },
  initial: 'empty',
})

export function confirmDialogCopy(pending: PendingConfirm | null): {
  title: string
  message: string
  confirmLabel: string
  showDownload: boolean
} | null {
  if (!pending) return null
  if (pending.kind === 'replace') {
    return {
      title: 'Unsaved changes',
      message: 'This document has unsaved edits. Download a copy, discard changes, or cancel.',
      confirmLabel: 'Discard',
      showDownload: true,
    }
  }
  if (pending.kind === 'timeSignature') {
    return {
      title: 'Change time signature',
      message: 'Changing time signature will remove all notes.',
      confirmLabel: 'Delete notes',
      showDownload: false,
    }
  }
  if (pending.kind === 'removeTier') {
    return {
      title: 'Remove tier',
      message: 'Removing this tier renumbers later tiers and may remove invalid transition rows.',
      confirmLabel: 'Remove tier',
      showDownload: false,
    }
  }
  if (pending.kind === 'loopLength') {
    return {
      title: 'Shorten loop',
      message:
        'Notes that start after the new loop end will be deleted. Overlapping notes will be truncated.',
      confirmLabel: 'Shorten loop',
      showDownload: false,
    }
  }
  if (pending.kind === 'clipLength') {
    return {
      title: 'Shorten clip',
      message:
        'Notes that start after the new clip end will be deleted. Overlapping notes will be truncated.',
      confirmLabel: 'Shorten clip',
      showDownload: false,
    }
  }
  if (pending.kind === 'removeClip') {
    return {
      title: 'Remove clip',
      message:
        'This clip is referenced by assignments or defaults. Removing it will delete those references.',
      confirmLabel: 'Delete references',
      showDownload: false,
    }
  }
  if (pending.kind === 'removeRole') {
    return {
      title: 'Remove role',
      message:
        'This role has notes on the tier. Removing it deletes those notes and the mix entry.',
      confirmLabel: 'Remove role',
      showDownload: false,
    }
  }
  return null
}
