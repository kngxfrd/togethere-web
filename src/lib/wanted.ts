import type { Place } from './places'

export type Ends = { from: Partial<Place> & { name: string }; to: Partial<Place> & { name: string } }
export const NOWHERE: Ends = { from: { name: '' }, to: { name: '' } }

// The trip someone is looking for. It survives signing in, and going back.
const KEY = 'togethere:wanted'
export function wanted(): Ends { try { return JSON.parse(sessionStorage.getItem(KEY) ?? '') as Ends } catch { return NOWHERE } }
export function want(e: Ends) { try { sessionStorage.setItem(KEY, JSON.stringify(e)) } catch { /* only a convenience */ } }

// Earlier versions kept a list of past searches on the device. It is no longer shown, so it goes.
try { localStorage.removeItem('togethere:recent-trips') } catch { /* nothing to tidy */ }
