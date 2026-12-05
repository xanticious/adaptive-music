import type { SongId } from './types'
import { compileSong, type CompiledSong } from './songCompile'
import type { SongFileJson } from './songSchema'

export interface SongEntry {
  id: SongId
  name: string
  description: string
  compiled: CompiledSong
  source: 'builtin' | 'data' | 'file'
}

const builtinModules = import.meta.glob('../songs/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, SongFileJson>

function loadBuiltinSongs(): SongEntry[] {
  return Object.entries(builtinModules).map(([path, json]) => {
    const file = path.split('/').pop()!.replace(/\.json$/i, '')
    return songFromJson(`builtin:${file}`, json, 'builtin')
  })
}

let builtinSongs: SongEntry[] = loadBuiltinSongs()
let customSongs: SongEntry[] = []

export function listSongs(): SongEntry[] {
  return [...builtinSongs, ...customSongs]
}

export function getSongById(id: SongId): SongEntry | undefined {
  return listSongs().find((s) => s.id === id)
}

export function setDataFolderSongs(entries: SongEntry[]): void {
  const fromFiles = customSongs.filter((e) => e.source === 'file')
  customSongs = [...entries.filter((e) => e.source === 'data'), ...fromFiles]
}

export function addFileSong(entry: SongEntry): void {
  customSongs = [...customSongs.filter((s) => s.id !== entry.id), entry]
}

export function songFromJson(id: SongId, raw: SongFileJson, source: 'builtin' | 'data' | 'file'): SongEntry {
  const compiled = compileSong(raw)
  return {
    id,
    name: compiled.name,
    description: compiled.description,
    compiled,
    source,
  }
}

export type { SongFileJson }

/** Load `data/songs/*.json` when present (gitignored on your machine). */
export async function discoverDataSongs(): Promise<SongEntry[]> {
  const modules = import.meta.glob('../../data/songs/*.json', { eager: true, import: 'default' }) as Record<
    string,
    SongFileJson
  >
  return Object.entries(modules).map(([path, json]) => {
    const file = path.split('/').pop()!.replace(/\.json$/i, '')
    return songFromJson(`data:${file}`, json, 'data')
  })
}

export function reloadBuiltinSongs(): void {
  builtinSongs = loadBuiltinSongs()
}