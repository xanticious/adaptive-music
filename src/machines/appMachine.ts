import { assign, setup } from 'xstate'
import { pathnameToRoute, routeEquals, routeToPathname, type AppRoute } from './routes'

export type AppMachineEvent = { type: 'navigate'; route: AppRoute } | { type: 'popstate' }

export type AppMachineContext = {
  route: AppRoute
}

function readRouteFromWindow(): AppRoute {
  return pathnameToRoute(window.location.pathname)
}

export const appMachine = setup({
  types: {} as {
    context: AppMachineContext
    events: AppMachineEvent
  },
  actions: {
    assignRouteFromNavigate: assign(({ event }) => {
      if (event.type !== 'navigate') return {}
      return { route: event.route }
    }),
    assignRouteFromPopstate: assign(() => ({
      route: readRouteFromWindow(),
    })),
    pushHistory: ({ context, event }) => {
      if (typeof window === 'undefined') return
      const next = event.type === 'navigate' ? event.route : context.route
      const path = routeToPathname(next)
      if (path !== window.location.pathname) {
        window.history.pushState(null, '', path)
      }
    },
  },
  guards: {
    routeChanged: ({ context, event }) => {
      if (event.type !== 'navigate') return false
      return !routeEquals(context.route, event.route)
    },
  },
}).createMachine({
  id: 'app',
  context: () => ({
    route: typeof window !== 'undefined' ? readRouteFromWindow() : { page: 'landing' },
  }),
  on: {
    navigate: {
      guard: 'routeChanged',
      actions: ['assignRouteFromNavigate', 'pushHistory'],
    },
    popstate: {
      actions: 'assignRouteFromPopstate',
    },
  },
})

export function navigateTo(send: (event: AppMachineEvent) => void, route: AppRoute): void {
  send({ type: 'navigate', route })
}
