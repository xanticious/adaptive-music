import { assign, setup } from 'xstate'
import type { InstrumentRole } from '../audio/patterns'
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

export type NotesEditorMachineEvent =
  | { type: 'openPart'; partId: string }
  | { type: 'selectRole'; role: InstrumentRole }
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
  | { type: 'document.replaced' }

export type NotesEditorMachineContext = {
  partId: string
  role: InstrumentRole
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
      return { view: event.view, preview: false }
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
  },
})
