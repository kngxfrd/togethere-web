import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { backend, explain } from './backend'
import type { Shot } from './photo'

export type Trip = {
  id: number; driver_id: string; driver_name: string; car: string
  origin: string; destination: string
  origin_lat: number; origin_lng: number; dest_lat: number; dest_lng: number
  departs_at: string; seats_total: number; seats_taken: number
  currency: string; price: number; note: string | null
  status: 'open' | 'departed' | 'completed' | 'cancelled'
  /** How many times the driver has changed it. */
  edits: number
}
export type Next = Pick<Trip, 'origin' | 'destination' | 'departs_at' | 'car' | 'currency' | 'price'> & { seats_free: number }
export type Spot = { lat: number; lng: number }
export type SeatRequest = {
  id: number; trip_id: number; rider_id: string; rider_name: string; seats: number; price: number
  status: 'asked' | 'accepted' | 'declined' | 'withdrawn'; boarded_at: string | null
}
export type Message = { id: number; request_id: number; sender_id: string; body: string; created_at: string; photo: boolean; photo_w: number | null; photo_h: number | null }
export type ChatRow = {
  request_id: number; trip_id: number; name: string; driving: boolean; status: SeatRequest['status']; seats: number
  trip_status: Trip['status']; origin: string; destination: string; departs_at: string; unread: number
  last_id: number | null; last_body: string | null; last_photo: boolean | null; last_mine: boolean | null; last_at: string | null; last_seen: boolean
  /** Can still be written in, and whether the driver ever said yes. */
  open: boolean; rode: boolean
}
export type Contact = { full_name: string; phone: string; car: string | null; plate: string | null }
export type Role = 'commuter' | 'driver'
export type Profile = { id: string; full_name: string; phone: string; role: Role; car: string | null; plate: string | null; created_at?: string }

async function take<T>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await query
  if (error) throw new Error(explain(error))
  return data as T
}

// Messages not read yet. Every look at the chat list updates it, wherever it was made.
let waiting = 0
const onWaiting = new Set<() => void>()
export const useWaiting = () => useSyncExternalStore((f) => { onWaiting.add(f); return () => onWaiting.delete(f) }, () => waiting)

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
  code: async (request: number) =>
    (await take<{ code: string } | null>(backend().from('boarding_codes').select('code').eq('request_id', request).maybeSingle()))?.code ?? null,
  contact: async (request: number) =>
    (await take<Contact[]>(backend().rpc('trip_contacts', { p_request: request })))[0] ?? null,
  /** Every chat with its last message and how many are new. */
  chats: async () => {
    const all = await take<ChatRow[]>(backend().rpc('my_chats'))
    waiting = all.reduce((n, c) => n + c.unread, 0)
    onWaiting.forEach((f) => f())
    return all
  },
  /** The latest messages, oldest first; or the ones just before `before`. */
  messages: async (request: number, count: number, before?: number) => {
    let q = backend().from('messages').select('*').eq('request_id', request)
    if (before) q = q.lt('id', before)
    return (await take<Message[]>(q.order('id', { ascending: false }).limit(count))).reverse()
  },
  messagesAfter: (request: number, id: number) =>
    take<Message[]>(backend().from('messages').select('*').eq('request_id', request).gt('id', id).order('id').limit(200)),
  reads: (request: number) => take<{ user_id: string; last_id: number }[]>(backend().from('chat_reads').select('user_id, last_id').eq('request_id', request)),
  read: (request: number, last: number) => take(backend().rpc('read_chat', { p_request: request, p_last: last })),
  endChat: (request: number) => take(backend().rpc('end_chat', { p_request: request })),
  photo: async (message: number) =>
    (await take<{ data: string } | null>(backend().from('message_photos').select('data').eq('message_id', message).maybeSingle()))?.data ?? null,
  sendPhoto: (request: number, shot: Shot, caption: string) =>
    take<number>(backend().rpc('send_photo', { p_request: request, p_data: shot.data, p_w: shot.w, p_h: shot.h, p_caption: caption })),
  say: (request: number, body: string) => take(backend().from('messages').insert({ request_id: request, body })),
  /** Asks for seats at the driver's price, with a first message if there is one. */
  ask: (trip: Trip, seats: number, message: string) =>
    take<number>(backend().rpc('request_seat', { p_trip: trip.id, p_seats: seats, p_message: message.trim() || null, p_edits: trip.edits })),
  answer: (request: number, accept: boolean) => take(backend().rpc('answer_request', { p_request: request, p_accept: accept })),
  leave: (request: number) => take(backend().rpc('leave_trip', { p_request: request })),
  board: (request: number, code: string) => take<boolean>(backend().rpc('board_rider', { p_request: request, p_code: code })),
  move: (trip: number, to: 'departed' | 'completed' | 'cancelled') => take(backend().rpc('move_trip', { p_trip: trip, p_to: to })),
  post: (args: Record<string, unknown>) => take<number>(backend().rpc('post_trip', args)),
  /** Changes a posted trip. `p_news` is what its riders are told in their chats. */
  edit: (args: Record<string, unknown>) => take(backend().rpc('edit_trip', args)),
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

/** Posted, but its time came and went and the car never set off. A car with riders may run late, so it gets 12 hours. */
export const missed = (t: Trip) => t.status === 'open' && Date.now() > +new Date(t.departs_at) + (t.seats_taken ? 12 * 36e5 : 0)
/** A trip can be changed until it is over, or until someone is in the car. */
export const canEdit = (t: Trip, reqs: SeatRequest[]) => t.status === 'open' && !missed(t) && !reqs.some((r) => r.trip_id === t.id && r.boarded_at)

// ---------------------------------------------------------------- wording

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
