import { assign, setup } from 'xstate'

export type SongEditorMachineEvent =
  | { type: 'selectTier'; tierIndex: number }
  | { type: 'selectInterludeAssignment'; id: string | null }
  | { type: 'selectEndingAssignment'; id: string | null }
  | { type: 'document.replaced' }

export type SongEditorMachineContext = {
  selectedTierIndex: number
  selectedInterludeAssignmentId: string | null
  selectedEndingAssignmentId: string | null
}

export const songEditorMachine = setup({
  types: {} as {
    context: SongEditorMachineContext
    events: SongEditorMachineEvent
  },
  actions: {
    resetSelection: assign(() => ({
      selectedTierIndex: 0,
      selectedInterludeAssignmentId: null,
      selectedEndingAssignmentId: null,
    })),
    assignTier: assign(({ event }) => {
      if (event.type !== 'selectTier') return {}
      return { selectedTierIndex: Math.max(0, event.tierIndex) }
    }),
    assignInterludeRow: assign(({ event }) => {
      if (event.type !== 'selectInterludeAssignment') return {}
      return { selectedInterludeAssignmentId: event.id }
    }),
    assignEndingRow: assign(({ event }) => {
      if (event.type !== 'selectEndingAssignment') return {}
      return { selectedEndingAssignmentId: event.id }
    }),
  },
}).createMachine({
  id: 'songEditor',
  context: () => ({
    selectedTierIndex: 0,
    selectedInterludeAssignmentId: null,
    selectedEndingAssignmentId: null,
  }),
  on: {
    selectTier: { actions: 'assignTier' },
    selectInterludeAssignment: { actions: 'assignInterludeRow' },
    selectEndingAssignment: { actions: 'assignEndingRow' },
    'document.replaced': { actions: 'resetSelection' },
  },
})
