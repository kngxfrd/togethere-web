import { useCallback, useEffect, useRef, useState } from 'react'
import { backend, explain } from './backend'
import { tidy } from './money'

export type Trip = {
  id: number; driver_id: string; driver_name: string; car: string
  origin: string; destination: string
  origin_lat: number; origin_lng: number; dest_lat: number; dest_lng: number
  departs_at: string; seats_total: number; seats_taken: number
  currency: string; asking_price: number; trip_cost: number | null; note: string | null
  status: 'open' | 'departed' | 'completed' | 'cancelled'
}
export type Next = Pick<Trip, 'origin' | 'destination' | 'departs_at' | 'car' | 'currency' | 'asking_price'> & { seats_free: number }
export type Spot = { lat: number; lng: number }
export type Side = 'rider' | 'driver'
export type SeatRequest = {
  id: number; trip_id: number; rider_id: string; rider_name: string; seats: number; price: number
  turn: Side; status: 'negotiating' | 'agreed' | 'declined' | 'withdrawn'; boarded_at: string | null
}
export type Offer = { id: number; request_id: number; made_by: Side; price: number }
export type Message = { id: number; request_id: number; sender_id: string; body: string; created_at: string }
export type Contact = { full_name: string; phone: string; car: string | null; plate: string | null }
export type Role = 'commuter' | 'driver'
export type Profile = { id: string; full_name: string; phone: string; role: Role; car: string | null; plate: string | null }

async function take<T>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await query
  if (error) throw new Error(explain(error))
  return data as T
}

export const api = {
  /** Open trips, optionally only those that start or end within about `km` of a spot. */
  openTrips: ({ from, to, km }: { from?: Spot | null; to?: Spot | null; km: number }) => {
    let q = backend().from('trips').select('*').eq('status', 'open').gt('departs_at', new Date().toISOString())
    for (const [end, at] of [['origin', from], ['dest', to]] as const) {
      if (!at) continue
      const up = km / 111, across = Math.min(180, up / Math.max(0.1, Math.cos((at.lat * Math.PI) / 180)))
      q = q.gte(`${end}_lat`, at.lat - up).lte(`${end}_lat`, at.lat + up).gte(`${end}_lng`, at.lng - across).lte(`${end}_lng`, at.lng + across)
    }
    return take<Trip[]>(q.order('departs_at').limit(200))
  },
  trip: (id: number) => take<Trip | null>(backend().from('trips').select('*').eq('id', id).maybeSingle()),
  drivenTrips: (uid: string) =>
    take<Trip[]>(backend().from('trips').select('*').eq('driver_id', uid).order('departs_at', { ascending: false }).limit(50)),
  myRides: (uid: string) =>
    take<(SeatRequest & { trips: Trip })[]>(backend().from('seat_requests').select('*, trips(*)')
      .eq('rider_id', uid).order('id', { ascending: false }).limit(50)),
  requests: (trip: number) =>
    take<SeatRequest[]>(backend().from('seat_requests').select('*').eq('trip_id', trip).order('id')),
  requestsForTrips: (ids: number[]) =>
    take<SeatRequest[]>(backend().from('seat_requests').select('*').in('trip_id', ids)),
  offers: (ids: number[]) =>
    take<Offer[]>(backend().from('offers').select('id, request_id, made_by, price').in('request_id', ids).order('id')),
  code: async (request: number) =>
    (await take<{ code: string } | null>(backend().from('boarding_codes').select('code').eq('request_id', request).maybeSingle()))?.code ?? null,
  contact: async (request: number) =>
    (await take<Contact[]>(backend().rpc('trip_contacts', { p_request: request })))[0] ?? null,
  messages: async (request: number) =>
    (await take<Message[]>(backend().from('messages').select('*').eq('request_id', request)
      .order('id', { ascending: false }).limit(100))).reverse(),
  /** The newest messages across several chats, newest first. */
  latest: (requests: number[]) =>
    take<Message[]>(backend().from('messages').select('*').in('request_id', requests).order('id', { ascending: false }).limit(200)),
  say: (request: number, body: string) => take(backend().from('messages').insert({ request_id: request, body })),
  offer: (trip: number, seats: number, price: number) =>
    take<number>(backend().rpc('make_offer', { p_trip: trip, p_seats: seats, p_price: price })),
  answer: (request: number, answer: 'accept' | 'counter' | 'decline', price?: number) =>
    take(backend().rpc('answer_offer', { p_request: request, p_answer: answer, p_price: price ?? null })),
  leave: (request: number) => take(backend().rpc('leave_trip', { p_request: request })),
  board: (request: number, code: string) => take<boolean>(backend().rpc('board_rider', { p_request: request, p_code: code })),
  move: (trip: number, to: 'departed' | 'completed' | 'cancelled') => take(backend().rpc('move_trip', { p_trip: trip, p_to: to })),
  post: (args: Record<string, unknown>) => take<number>(backend().rpc('post_trip', args)),
  /** The next few open trips, without names, for people who have not joined yet. */
  nextTrips: () => take<Next[]>(backend().rpc('next_trips')),
  profile: (uid: string) => take<Profile | null>(backend().from('profiles').select('*').eq('id', uid).maybeSingle()),
  saveProfile: (p: Profile) => take(backend().from('profiles').upsert(
    { id: p.id, full_name: p.full_name, phone: p.phone, role: p.role, car: p.car, plate: p.plate }, { onConflict: 'id' })),
}

// The free backend counts the hours it is awake, and every call keeps it awake.
// So polling stops after five minutes without a touch, and resumes on the next one.
const IDLE_MS = 5 * 60_000
let lastTouch = Date.now()
const waking = new Set<() => void>()
for (const kind of ['pointerdown', 'keydown', 'scroll'])
  window.addEventListener(kind, () => {
    const wasIdle = Date.now() - lastTouch > IDLE_MS
    lastTouch = Date.now()
    if (wasIdle) waking.forEach((refresh) => refresh())
  }, { passive: true })

/** Loads now, then again every few seconds while someone is using the tab. */
export function usePoll<T>(load: () => Promise<T>, deps: unknown[], everyMs: number) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const run = useRef(0)
  const fn = useRef(load)
  fn.current = load

  const refresh = useCallback(async () => {
    const mine = ++run.current
    try {
      const next = await fn.current()
      if (mine !== run.current) return
      setData(next); setError(null)
    } catch (e) {
      if (mine === run.current) setError((e as Error).message)
    } finally {
      if (mine === run.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    setLoading(true); setData(null)
    void refresh()
    const timer = setInterval(() => { if (!document.hidden && Date.now() - lastTouch < IDLE_MS) void refresh() }, everyMs)
    const onWake = () => void refresh()
    waking.add(onWake)
    const onShow = () => { if (!document.hidden) void refresh() }
    document.addEventListener('visibilitychange', onShow)
    return () => { run.current++; clearInterval(timer); waking.delete(onWake); document.removeEventListener('visibilitychange', onShow) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, error, loading, refresh }
}

/** Runs one action at a time and keeps its error message for the screen. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const act = async (work: () => Promise<unknown>) => {
    if (busy) return false
    setBusy(true); setError(null)
    try { await work(); return true }
    catch (e) { setError((e as Error).message); return false }
    finally { setBusy(false) }
  }
  return { busy, error, act, setError }
}

// ---------------------------------------------------------------- wording

export const evenSplit = (t: Pick<Trip, 'trip_cost' | 'seats_total'>) =>
  t.trip_cost ? tidy(Number(t.trip_cost) / (t.seats_total + 1)) : null

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
export function dayName(iso: string) {
  const d = new Date(iso)
  const days = Math.round((dayStart(d) - dayStart(new Date())) / 864e5)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
}
/** "Today", "Tomorrow" or "Sat 26 Dec", for narrow columns. */
export const shortDay = (iso: string) => { const d = dayName(iso); return d.includes(' ') ? new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '') : d }
export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export function km(t: Pick<Trip, 'origin_lat' | 'origin_lng' | 'dest_lat' | 'dest_lng'>) {
  const r = Math.PI / 180
  const a = Math.sin(((t.dest_lat - t.origin_lat) * r) / 2) ** 2 +
    Math.cos(t.origin_lat * r) * Math.cos(t.dest_lat * r) * Math.sin(((t.dest_lng - t.origin_lng) * r) / 2) ** 2
  return Math.round(12742 * Math.asin(Math.sqrt(a)))
}
