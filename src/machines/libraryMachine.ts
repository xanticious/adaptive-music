import { assign, setup } from 'xstate'
import { dataFolderEntries, initialLibraryEntries, type LibraryEntry } from './libraryCatalog'

export type LibraryMachineEvent =
  { type: 'file.imported'; entry: LibraryEntry } | { type: 'reload' }

export type LibraryMachineContext = {
  entries: LibraryEntry[]
}

export const libraryMachine = setup({
  types: {} as {
    context: LibraryMachineContext
    events: LibraryMachineEvent
  },
  actions: {
    loadBuiltinAndData: assign(() => ({
      entries: [...initialLibraryEntries(), ...dataFolderEntries()],
    })),
    appendImportedFile: assign(({ context, event }) => {
      if (event.type !== 'file.imported') return {}
      return { entries: [...context.entries, event.entry] }
    }),
  },
}).createMachine({
  id: 'library',
  context: () => ({
    entries: [...initialLibraryEntries(), ...dataFolderEntries()],
  }),
  on: {
    reload: {
      actions: 'loadBuiltinAndData',
    },
    'file.imported': {
      actions: 'appendImportedFile',
    },
  },
})

export function findLibraryEntry(entries: LibraryEntry[], id: string): LibraryEntry | undefined {
  return entries.find((e) => e.id === id)
}
