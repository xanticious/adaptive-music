import { describe, expect, it } from 'vitest'
import { createActor } from 'xstate'
import { appMachine, navigateTo } from './appMachine'

describe('appMachine', () => {
  it('updates route on navigate when the route changes', () => {
    const actor = createActor(appMachine)
    actor.start()
    actor.send({ type: 'navigate', route: { page: 'player' } })
    expect(actor.getSnapshot().context.route).toEqual({ page: 'player' })
  })

  it('ignores navigate when the route is unchanged', () => {
    const actor = createActor(appMachine)
    actor.start()
    actor.send({ type: 'navigate', route: { page: 'landing' } })
    const before = actor.getSnapshot().context.route
    actor.send({ type: 'navigate', route: { page: 'landing' } })
    expect(actor.getSnapshot().context.route).toEqual(before)
  })

  it('does not push history when the url already matches the target route', () => {
    const actor = createActor(appMachine)
    actor.start()
    window.history.replaceState(null, '', '/player')
    actor.send({ type: 'navigate', route: { page: 'player' } })
    expect(window.location.pathname).toBe('/player')
    expect(actor.getSnapshot().context.route).toEqual({ page: 'player' })
  })

  it('navigateTo dispatches a navigate event', () => {
    const actor = createActor(appMachine)
    actor.start()
    navigateTo(actor.send.bind(actor), { page: 'editor' })
    expect(actor.getSnapshot().context.route).toEqual({ page: 'editor' })
  })

  it('syncs route from the window on popstate', () => {
    const actor = createActor(appMachine)
    actor.start()
    window.history.pushState(null, '', '/editor')
    actor.send({ type: 'popstate' })
    expect(actor.getSnapshot().context.route).toEqual({ page: 'editor' })
  })
})
