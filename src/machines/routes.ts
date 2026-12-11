export const DRAFT_SONG_ENTRY_ID = 'session:draft'

export type AppRoute =
  | { page: 'landing' }
  | { page: 'player' }
  | { page: 'editor' }
  | { page: 'qwertyPiano' }
  | { page: 'notes'; songEntryId: string; partId: string }

export function viteBasePath(): string {
  return import.meta.env.BASE_URL.replace(/\/$/, '')
}

const BASE = viteBasePath()

export function isValidPartId(partId: string): boolean {
  if (partId.startsWith('tier:')) {
    const n = Number(partId.slice('tier:'.length))
    return Number.isInteger(n) && n >= 1
  }
  if (partId.startsWith('interlude:')) {
    return partId.length > 'interlude:'.length
  }
  if (partId.startsWith('ending:')) {
    return partId.length > 'ending:'.length
  }
  return false
}

export function songEntryIdForRoute(sourceEntryId: string | null): string {
  return sourceEntryId ?? DRAFT_SONG_ENTRY_ID
}

export function notesRoute(
  songEntryId: string,
  partId: string
): Extract<AppRoute, { page: 'notes' }> {
  return { page: 'notes', songEntryId, partId }
}

export function normalizeAppPath(pathname: string, basePrefix: string = BASE): string {
  let path = pathname
  if (basePrefix && path.startsWith(basePrefix)) {
    path = path.slice(basePrefix.length) || '/'
  }
  if (!path.startsWith('/')) {
    path = `/${path}`
  }
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1)
  }
  return path
}

export function pathnameToRoute(pathname: string): AppRoute {
  const path = normalizeAppPath(pathname)

  if (path === '/' || path === '') {
    return { page: 'landing' }
  }
  if (path === '/player') {
    return { page: 'player' }
  }
  if (path === '/editor') {
    return { page: 'editor' }
  }
  if (path === '/piano' || path === '/qwerty-piano') {
    return { page: 'qwertyPiano' }
  }

  const notesTwo = /^\/editor\/notes\/([^/]+)\/([^/]+)$/.exec(path)
  if (notesTwo) {
    const songEntryId = decodeURIComponent(notesTwo[1]!)
    const partId = decodeURIComponent(notesTwo[2]!)
    if (isValidPartId(partId)) {
      return { page: 'notes', songEntryId, partId }
    }
  }

  const notesOne = /^\/editor\/notes\/([^/]+)$/.exec(path)
  if (notesOne) {
    const segment = decodeURIComponent(notesOne[1]!)
    if (isValidPartId(segment)) {
      return { page: 'notes', songEntryId: DRAFT_SONG_ENTRY_ID, partId: segment }
    }
  }

  return { page: 'landing' }
}

export function routeToPathname(route: AppRoute): string {
  const prefix = BASE || ''
  switch (route.page) {
    case 'landing':
      return prefix ? `${prefix}/` : '/'
    case 'player':
      return `${prefix}/player`
    case 'editor':
      return `${prefix}/editor`
    case 'qwertyPiano':
      return `${prefix}/piano`
    case 'notes':
      return `${prefix}/editor/notes/${encodeURIComponent(route.songEntryId)}/${encodeURIComponent(route.partId)}`
  }
}

export function routeEquals(a: AppRoute, b: AppRoute): boolean {
  if (a.page !== b.page) return false
  if (a.page === 'notes' && b.page === 'notes') {
    return a.songEntryId === b.songEntryId && a.partId === b.partId
  }
  return true
}
