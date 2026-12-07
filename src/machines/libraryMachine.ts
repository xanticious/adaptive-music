import { assign, setup } from 'xstate'
import type { SongFileJson } from '../audio/songSchema'
import {
  addFileLibraryEntry,
  dataFolderEntries,
  initialLibraryEntries,
  type LibraryEntry,
} from './libraryCatalog'

export type LibraryMachineEvent =
  { type: 'file.imported'; raw: SongFileJson; fileName?: string } | { type: 'reload' }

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
      const entry = addFileLibraryEntry(event.raw, event.fileName)
      return { entries: [...context.entries, entry] }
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
