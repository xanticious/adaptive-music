import type { AppRoute } from './routes'

export function routeNeedsDirtyPrompt(from: AppRoute, to: AppRoute): boolean {
  if (to.page === 'notes') return false
  if (from.page !== 'editor' && from.page !== 'notes') return false
  return to.page === 'landing' || to.page === 'player'
}
