import { describe, expect, it } from 'vitest'
import {
  isValidPartId,
  normalizeAppPath,
  pathnameToRoute,
  routeEquals,
  routeToPathname,
} from './routes'

describe('app routes', () => {
  it('maps core paths', () => {
    expect(pathnameToRoute('/')).toEqual({ page: 'landing' })
    expect(pathnameToRoute('/player')).toEqual({ page: 'player' })
    expect(pathnameToRoute('/editor')).toEqual({ page: 'editor' })
  })

  it('maps notes paths and rejects unknown part ids', () => {
    expect(pathnameToRoute('/editor/notes/tier:1')).toEqual({
      page: 'notes',
      partId: 'tier:1',
    })
    expect(pathnameToRoute('/editor/notes/not-a-part')).toEqual({ page: 'editor' })
  })

  it('round-trips pathnames', () => {
    const routes = [
      { page: 'landing' as const },
      { page: 'player' as const },
      { page: 'editor' as const },
      { page: 'notes' as const, partId: 'interlude:stride' },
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

  it('strips trailing slashes', () => {
    expect(normalizeAppPath('/player/')).toBe('/player')
  })

  it('strips a configured vite base prefix', () => {
    expect(normalizeAppPath('/adaptive-music/player', '/adaptive-music')).toBe('/player')
    expect(normalizeAppPath('/adaptive-music/', '/adaptive-music')).toBe('/')
  })

  it('routeEquals distinguishes notes parts', () => {
    expect(
      routeEquals({ page: 'notes', partId: 'tier:1' }, { page: 'notes', partId: 'tier:2' })
    ).toBe(false)
    expect(
      routeEquals({ page: 'notes', partId: 'tier:1' }, { page: 'notes', partId: 'tier:1' })
    ).toBe(true)
  })

  it('maps unknown paths to landing', () => {
    expect(pathnameToRoute('/not-a-route')).toEqual({ page: 'landing' })
  })
})
