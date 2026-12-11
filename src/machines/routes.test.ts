import { describe, expect, it } from 'vitest'
import {
  DRAFT_SONG_ENTRY_ID,
  isValidPartId,
  normalizeAppPath,
  pathnameToRoute,
  routeEquals,
  routeToPathname,
  songEntryIdForRoute,
} from './routes'

describe('app routes', () => {
  it('maps core paths', () => {
    expect(pathnameToRoute('/')).toEqual({ page: 'landing' })
    expect(pathnameToRoute('/player')).toEqual({ page: 'player' })
    expect(pathnameToRoute('/editor')).toEqual({ page: 'editor' })
    expect(pathnameToRoute('/piano')).toEqual({ page: 'qwertyPiano' })
  })

  it('maps notes paths with song entry id', () => {
    expect(pathnameToRoute('/editor/notes/builtin:ragtime/tier:1')).toEqual({
      page: 'notes',
      songEntryId: 'builtin:ragtime',
      partId: 'tier:1',
    })
    expect(pathnameToRoute('/editor/notes/not-a-part')).toEqual({ page: 'landing' })
  })

  it('maps legacy single-segment notes paths to draft song id', () => {
    expect(pathnameToRoute('/editor/notes/tier:1')).toEqual({
      page: 'notes',
      songEntryId: DRAFT_SONG_ENTRY_ID,
      partId: 'tier:1',
    })
  })

  it('round-trips pathnames', () => {
    const routes = [
      { page: 'landing' as const },
      { page: 'player' as const },
      { page: 'editor' as const },
      { page: 'qwertyPiano' as const },
      { page: 'notes' as const, songEntryId: 'builtin:ragtime', partId: 'interlude:stride' },
    ]
    for (const route of routes) {
      expect(pathnameToRoute(routeToPathname(route))).toEqual(route)
    }
  })

  it('validates part id shape', () => {
    expect(isValidPartId('tier:1')).toBe(true)
    expect(isValidPartId('tier:0')).toBe(false)
    expect(isValidPartId('interlude:a')).toBe(true)
    expect(isValidPartId('interlude:')).toBe(false)
    expect(isValidPartId('ending:hit')).toBe(true)
    expect(isValidPartId('foo')).toBe(false)
  })

  it('songEntryIdForRoute uses draft when unset', () => {
    expect(songEntryIdForRoute(null)).toBe(DRAFT_SONG_ENTRY_ID)
    expect(songEntryIdForRoute('builtin:ragtime')).toBe('builtin:ragtime')
  })

  it('strips trailing slashes', () => {
    expect(normalizeAppPath('/player/')).toBe('/player')
  })

  it('strips a configured vite base prefix', () => {
    expect(normalizeAppPath('/adaptive-music/player', '/adaptive-music')).toBe('/player')
    expect(normalizeAppPath('/adaptive-music/', '/adaptive-music')).toBe('/')
  })

  it('routeEquals distinguishes notes parts and songs', () => {
    expect(
      routeEquals(
        { page: 'notes', songEntryId: 'builtin:a', partId: 'tier:1' },
        { page: 'notes', songEntryId: 'builtin:b', partId: 'tier:1' }
      )
    ).toBe(false)
    expect(
      routeEquals(
        { page: 'notes', songEntryId: 'builtin:a', partId: 'tier:1' },
        { page: 'notes', songEntryId: 'builtin:a', partId: 'tier:2' }
      )
    ).toBe(false)
    expect(
      routeEquals(
        { page: 'notes', songEntryId: 'builtin:a', partId: 'tier:1' },
        { page: 'notes', songEntryId: 'builtin:a', partId: 'tier:1' }
      )
    ).toBe(true)
  })

  it('maps unknown paths to landing', () => {
    expect(pathnameToRoute('/not-a-route')).toEqual({ page: 'landing' })
  })
})
