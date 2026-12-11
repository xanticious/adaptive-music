import { assign, setup } from 'xstate'
import type { ScoreVoice } from '../audio/patterns'
import type { LeadSheetColumnWidth } from '../model/leadSheet'
import type { AbcParseError } from '../model/abc'
import type { LeadSheetChordDraft } from '../model/leadSheetChordEdit'
import type { BrainstormTape, PianoMode } from '../model/tape'
import { emptyBrainstormTape, PIANO_OCTAVE_BASE_DEFAULT } from '../model/tape'
export type GridPosition = { bar: number; beat: number; sixteenth: number }

export type PianoDragState = {
  startTick: number
  endTick: number
  midi: number
}

export type NotesEditorView = 'staff' | 'pianoRoll' | 'leadSheet' | 'abc'

export type StaffDragState = {
  noteKey: string
  originTick: number
  originMidi: number
  pointerTick: number
  pointerMidi: number
}

export type LeadSheetClipboard = {
  duration: number
  midis: number[]
}

export type NotesEditorMachineEvent =
  | { type: 'openPart'; partId: string }
  | { type: 'selectRole'; role: ScoreVoice }
  | { type: 'selectNote'; key: string; shift: boolean }
  | { type: 'clearSelection' }
  | { type: 'setCursor'; cursor: GridPosition }
  | { type: 'setToolbarDuration'; duration: number }
  | { type: 'setPlayRangeStart'; position: GridPosition }
  | { type: 'setPlayRangeEnd'; position: GridPosition | null }
  | { type: 'setPlayLoop'; loop: boolean }
  | { type: 'setPlayEndingOnStop'; enabled: boolean }
  | { type: 'syncSelectionKeys'; keys: string[] }
  | { type: 'setStatus'; message: string | null }
  | { type: 'pianoDrag.start'; startTick: number; endTick: number; midi: number }
  | { type: 'pianoDrag.update'; endTick: number; midi: number }
  | { type: 'pianoDrag.clear' }
  | { type: 'setView'; view: NotesEditorView }
  | { type: 'setPreview'; enabled: boolean }
  | { type: 'staffDrag.start'; noteKey: string; originTick: number; originMidi: number }
  | { type: 'staffDrag.update'; pointerTick: number; pointerMidi: number }
  | { type: 'staffDrag.clear' }
  | { type: 'setLeadSheetColumnWidth'; width: LeadSheetColumnWidth }
  | { type: 'selectLeadSheetCell'; startTick: number | null }
  | { type: 'setLeadSheetClipboard'; clipboard: LeadSheetClipboard | null }
  | { type: 'openLeadSheetModal'; draft: LeadSheetChordDraft }
  | { type: 'closeLeadSheetModal' }
  | { type: 'setLeadSheetModal'; draft: LeadSheetChordDraft }
  | { type: 'document.replaced' }
  | { type: 'setAbcVoicesText'; text: string }
  | { type: 'abcSyncFromDocument'; text: string }
  | { type: 'setAbcParseError'; error: AbcParseError | null }
  | { type: 'setAbcHeaderStale'; stale: boolean }
  | { type: 'setPianoMode'; mode: PianoMode }
  | { type: 'setPianoOctaveBase'; base: number }
  | { type: 'pianoOctaveDown' }
  | { type: 'pianoOctaveUp' }
  | { type: 'brainstormTape.clear' }
  | { type: 'brainstormTape.set'; tape: BrainstormTape }
  | { type: 'brainstormTape.setFull'; full: boolean }

export type NotesEditorMachineContext = {
  partId: string
  role: ScoreVoice
  selectedKeys: string[]
  cursor: GridPosition
  toolbarDuration: number
  playRangeStart: GridPosition
  playRangeEnd: GridPosition | null
  playLoop: boolean
  playEndingOnStop: boolean
  statusMessage: string | null
  pianoDrag: PianoDragState | null
  view: NotesEditorView
  preview: boolean
  staffDrag: StaffDragState | null
  leadSheetColumnWidth: LeadSheetColumnWidth
  leadSheetSelectedCell: number | null
  leadSheetClipboard: LeadSheetClipboard | null
  leadSheetModal: LeadSheetChordDraft | null
  abcVoicesText: string
  abcDirty: boolean
  abcParseError: AbcParseError | null
  abcHeaderStale: boolean
  pianoMode: PianoMode
  pianoOctaveBase: number
  brainstormTape: BrainstormTape
  brainstormTapeFull: boolean
}

const defaultCursor: GridPosition = { bar: 1, beat: 1, sixteenth: 0 }

function resetForPart(partId: string): Partial<NotesEditorMachineContext> {
  return {
    partId,
    role: 'melody',
    selectedKeys: [],
    cursor: defaultCursor,
    toolbarDuration: 4,
    playRangeStart: defaultCursor,
    playRangeEnd: null,
    playLoop: false,
    playEndingOnStop: false,
    statusMessage: null,
    pianoDrag: null,
    view: 'pianoRoll',
    preview: false,
    staffDrag: null,
    leadSheetColumnWidth: 4,
    leadSheetSelectedCell: null,
    leadSheetClipboard: null,
    leadSheetModal: null,
    abcVoicesText: '',
    abcDirty: false,
    abcParseError: null,
    abcHeaderStale: false,
    brainstormTape: emptyBrainstormTape(),
    brainstormTapeFull: false,
  }
}

export const notesEditorMachine = setup({
  types: {} as {
    context: NotesEditorMachineContext
    events: NotesEditorMachineEvent
  },
  actions: {
    assignOpenPart: assign(({ event }) => {
      if (event.type !== 'openPart') return {}
      return resetForPart(event.partId)
    }),
    assignRole: assign(({ event }) => {
      if (event.type !== 'selectRole') return {}
      return { role: event.role, selectedKeys: [], statusMessage: null }
    }),
    assignSelection: assign(({ event, context }) => {
      if (event.type !== 'selectNote') return {}
      if (event.shift) {
        const keys = new Set(context.selectedKeys)
        if (keys.has(event.key)) keys.delete(event.key)
        else keys.add(event.key)
        return { selectedKeys: [...keys], statusMessage: null }
      }
      return { selectedKeys: [event.key], statusMessage: null }
    }),
    clearSelection: assign({ selectedKeys: [], statusMessage: null }),
    assignCursor: assign(({ event }) => {
      if (event.type !== 'setCursor') return {}
      return { cursor: event.cursor, statusMessage: null }
    }),
    assignToolbarDuration: assign(({ event }) => {
      if (event.type !== 'setToolbarDuration') return {}
      return { toolbarDuration: Math.max(1, Math.round(event.duration)) }
    }),
    assignPlayRangeStart: assign(({ event }) => {
      if (event.type !== 'setPlayRangeStart') return {}
      return { playRangeStart: event.position }
    }),
    assignPlayRangeEnd: assign(({ event }) => {
      if (event.type !== 'setPlayRangeEnd') return {}
      return { playRangeEnd: event.position }
    }),
    assignPlayLoop: assign(({ event }) => {
      if (event.type !== 'setPlayLoop') return {}
      return { playLoop: event.loop }
    }),
    assignPlayEndingOnStop: assign(({ event }) => {
      if (event.type !== 'setPlayEndingOnStop') return {}
      return { playEndingOnStop: event.enabled }
    }),
    syncKeys: assign(({ event }) => {
      if (event.type !== 'syncSelectionKeys') return {}
      return { selectedKeys: event.keys }
    }),
    assignStatus: assign(({ event }) => {
      if (event.type !== 'setStatus') return {}
      return { statusMessage: event.message }
    }),
    clearStatusOnDocumentReplace: assign({ statusMessage: null }),
    startPianoDrag: assign(({ event }) => {
      if (event.type !== 'pianoDrag.start') return {}
      return {
        pianoDrag: { startTick: event.startTick, endTick: event.endTick, midi: event.midi },
      }
    }),
    updatePianoDrag: assign(({ event, context }) => {
      if (event.type !== 'pianoDrag.update' || !context.pianoDrag) return {}
      return {
        pianoDrag: {
          ...context.pianoDrag,
          endTick: event.endTick,
          midi: event.midi,
        },
      }
    }),
    clearPianoDrag: assign({ pianoDrag: null }),
    assignView: assign(({ event }) => {
      if (event.type !== 'setView') return {}
      const next = {
        view: event.view,
        preview: false,
        leadSheetSelectedCell: null,
        leadSheetModal: null,
      }
      if (event.view !== 'abc') {
        return { ...next, abcParseError: null, abcHeaderStale: false }
      }
      return next
    }),
    assignPreview: assign(({ event }) => {
      if (event.type !== 'setPreview') return {}
      return { preview: event.enabled, staffDrag: null, pianoDrag: null }
    }),
    startStaffDrag: assign(({ event }) => {
      if (event.type !== 'staffDrag.start') return {}
      return {
        staffDrag: {
          noteKey: event.noteKey,
          originTick: event.originTick,
          originMidi: event.originMidi,
          pointerTick: event.originTick,
          pointerMidi: event.originMidi,
        },
      }
    }),
    updateStaffDrag: assign(({ event, context }) => {
      if (event.type !== 'staffDrag.update' || !context.staffDrag) return {}
      return {
        staffDrag: {
          ...context.staffDrag,
          pointerTick: event.pointerTick,
          pointerMidi: event.pointerMidi,
        },
      }
    }),
    clearStaffDrag: assign({ staffDrag: null }),
    assignLeadSheetColumnWidth: assign(({ event }) => {
      if (event.type !== 'setLeadSheetColumnWidth') return {}
      return {
        leadSheetColumnWidth: event.width,
        leadSheetSelectedCell: null,
        leadSheetModal: null,
      }
    }),
    assignLeadSheetCell: assign(({ event }) => {
      if (event.type !== 'selectLeadSheetCell') return {}
      return { leadSheetSelectedCell: event.startTick }
    }),
    assignLeadSheetClipboard: assign(({ event }) => {
      if (event.type !== 'setLeadSheetClipboard') return {}
      return { leadSheetClipboard: event.clipboard }
    }),
    openLeadSheetModal: assign(({ event }) => {
      if (event.type !== 'openLeadSheetModal') return {}
      return {
        leadSheetModal: event.draft,
        leadSheetSelectedCell: event.draft.cellStartTick,
      }
    }),
    closeLeadSheetModal: assign({ leadSheetModal: null }),
    setLeadSheetModal: assign(({ event }) => {
      if (event.type !== 'setLeadSheetModal') return {}
      return { leadSheetModal: event.draft }
    }),
    setAbcVoicesText: assign(({ event }) => {
      if (event.type !== 'setAbcVoicesText') return {}
      return { abcVoicesText: event.text, abcDirty: true, abcParseError: null }
    }),
    abcSyncFromDocument: assign(({ event }) => {
      if (event.type !== 'abcSyncFromDocument') return {}
      return {
        abcVoicesText: event.text,
        abcDirty: false,
        abcParseError: null,
        abcHeaderStale: false,
      }
    }),
    setAbcParseError: assign(({ event }) => {
      if (event.type !== 'setAbcParseError') return {}
      return { abcParseError: event.error }
    }),
    setAbcHeaderStale: assign(({ event }) => {
      if (event.type !== 'setAbcHeaderStale') return {}
      return { abcHeaderStale: event.stale }
    }),
    setPianoMode: assign(({ event }) => {
      if (event.type !== 'setPianoMode') return {}
      return { pianoMode: event.mode, statusMessage: null }
    }),
    setPianoOctaveBase: assign(({ event }) => {
      if (event.type !== 'setPianoOctaveBase') return {}
      return { pianoOctaveBase: event.base }
    }),
    pianoOctaveDown: assign(({ context }) => ({
      pianoOctaveBase: Math.max(0, context.pianoOctaveBase - 12),
    })),
    pianoOctaveUp: assign(({ context }) => ({
      pianoOctaveBase: Math.min(127 - 16, context.pianoOctaveBase + 12),
    })),
    clearBrainstormTape: assign({
      brainstormTape: emptyBrainstormTape(),
      brainstormTapeFull: false,
      statusMessage: null,
    }),
    setBrainstormTape: assign(({ event }) => {
      if (event.type !== 'brainstormTape.set') return {}
      return { brainstormTape: event.tape }
    }),
    setBrainstormTapeFull: assign(({ event }) => {
      if (event.type !== 'brainstormTape.setFull') return {}
      return { brainstormTapeFull: event.full }
    }),
  },
}).createMachine({
  id: 'notesEditor',
  context: () => ({
    partId: 'tier:1',
    role: 'melody',
    selectedKeys: [],
    cursor: defaultCursor,
    toolbarDuration: 4,
    playRangeStart: defaultCursor,
    playRangeEnd: null,
    playLoop: false,
    playEndingOnStop: false,
    statusMessage: null,
    pianoDrag: null,
    view: 'pianoRoll',
    preview: false,
    staffDrag: null,
    leadSheetColumnWidth: 4,
    leadSheetSelectedCell: null,
    leadSheetClipboard: null,
    leadSheetModal: null,
    abcVoicesText: '',
    abcDirty: false,
    abcParseError: null,
    abcHeaderStale: false,
    pianoMode: 'insert',
    pianoOctaveBase: PIANO_OCTAVE_BASE_DEFAULT,
    brainstormTape: emptyBrainstormTape(),
    brainstormTapeFull: false,
  }),
  on: {
    openPart: { actions: 'assignOpenPart' },
    selectRole: { actions: 'assignRole' },
    selectNote: { actions: 'assignSelection' },
    clearSelection: { actions: 'clearSelection' },
    setCursor: { actions: 'assignCursor' },
    setToolbarDuration: { actions: 'assignToolbarDuration' },
    setPlayRangeStart: { actions: 'assignPlayRangeStart' },
    setPlayRangeEnd: { actions: 'assignPlayRangeEnd' },
    setPlayLoop: { actions: 'assignPlayLoop' },
    setPlayEndingOnStop: { actions: 'assignPlayEndingOnStop' },
    syncSelectionKeys: { actions: 'syncKeys' },
    setStatus: { actions: 'assignStatus' },
    'document.replaced': { actions: 'clearStatusOnDocumentReplace' },
    'pianoDrag.start': { actions: 'startPianoDrag' },
    'pianoDrag.update': { actions: 'updatePianoDrag' },
    'pianoDrag.clear': { actions: 'clearPianoDrag' },
    setView: { actions: 'assignView' },
    setPreview: { actions: 'assignPreview' },
    'staffDrag.start': { actions: 'startStaffDrag' },
    'staffDrag.update': { actions: 'updateStaffDrag' },
    'staffDrag.clear': { actions: 'clearStaffDrag' },
    setLeadSheetColumnWidth: { actions: 'assignLeadSheetColumnWidth' },
    selectLeadSheetCell: { actions: 'assignLeadSheetCell' },
    setLeadSheetClipboard: { actions: 'assignLeadSheetClipboard' },
    openLeadSheetModal: { actions: 'openLeadSheetModal' },
    closeLeadSheetModal: { actions: 'closeLeadSheetModal' },
    setLeadSheetModal: { actions: 'setLeadSheetModal' },
    setAbcVoicesText: { actions: 'setAbcVoicesText' },
    abcSyncFromDocument: { actions: 'abcSyncFromDocument' },
    setAbcParseError: { actions: 'setAbcParseError' },
    setAbcHeaderStale: { actions: 'setAbcHeaderStale' },
    setPianoMode: { actions: 'setPianoMode' },
    setPianoOctaveBase: { actions: 'setPianoOctaveBase' },
    pianoOctaveDown: { actions: 'pianoOctaveDown' },
    pianoOctaveUp: { actions: 'pianoOctaveUp' },
    'brainstormTape.clear': { actions: 'clearBrainstormTape' },
    'brainstormTape.set': { actions: 'setBrainstormTape' },
    'brainstormTape.setFull': { actions: 'setBrainstormTapeFull' },
  },
})
