import type { SongFileJson } from '../audio/songSchema'
import { slugifyName } from '../model/ids'

export type LibrarySource = 'builtin' | 'data' | 'file'

export interface LibraryEntry {
  id: string
  label: string
  source: LibrarySource
  raw: SongFileJson
}

const builtinModules = import.meta.glob('../songs/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, SongFileJson>

function builtinEntries(): LibraryEntry[] {
  return Object.entries(builtinModules).map(([path, raw]) => {
    const file = path
      .split('/')
      .pop()!
      .replace(/\.json$/i, '')
    const name = raw.name || file
    return {
      id: `builtin:${file}`,
      label: `${name} (bundled)`,
      source: 'builtin',
      raw,
    }
  })
}

export function initialLibraryEntries(): LibraryEntry[] {
  return builtinEntries()
}

const dataModules = import.meta.glob('../../data/songs/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, SongFileJson>

export function dataFolderEntries(): LibraryEntry[] {
  return Object.entries(dataModules).map(([path, raw]) => {
    const file = path
      .split('/')
      .pop()!
      .replace(/\.json$/i, '')
    const name = raw.name || file
    return {
      id: `data:${file}`,
      label: `${name} (data)`,
      source: 'data',
      raw,
    }
  })
}

let fileImportCounter = 0

export function addFileLibraryEntry(raw: SongFileJson, originalFileName?: string): LibraryEntry {
  fileImportCounter += 1
  const base = slugifyName(raw.name || originalFileName?.replace(/\.json$/i, '') || 'import')
  const id = `file:${base}-${fileImportCounter}`
  const suffix = originalFileName ? ` · ${originalFileName}` : ''
  return {
    id,
    label: `${raw.name || 'Imported'} (imported${suffix})`,
    source: 'file',
    raw,
  }
}
