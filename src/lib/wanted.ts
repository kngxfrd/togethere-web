import type { Place } from './places'

export type Ends = { from: Partial<Place> & { name: string }; to: Partial<Place> & { name: string } }
export const NOWHERE: Ends = { from: { name: '' }, to: { name: '' } }

// The trip someone is looking for. It survives signing in, and going back.
const KEY = 'togethere:wanted', OLD = 'togethere:recent-trips'
export function wanted(): Ends { try { return JSON.parse(sessionStorage.getItem(KEY) ?? '') as Ends } catch { return NOWHERE } }
export function want(e: Ends) { try { sessionStorage.setItem(KEY, JSON.stringify(e)) } catch { /* only a convenience */ } }

export const label = (e: Ends) => [e.from.name, e.to.name].filter(Boolean).join(' to ')
export function recent(): Ends[] { try { const r = JSON.parse(localStorage.getItem(OLD) ?? '[]') as Ends[]; return Array.isArray(r) ? r : [] } catch { return [] } }
export function remember(e: Ends) {
  if (!label(e)) return recent()
  const next = [e, ...recent().filter((r) => label(r) !== label(e))].slice(0, 5)
  try { localStorage.setItem(OLD, JSON.stringify(next)) } catch { /* only a convenience */ }
  return next
}
