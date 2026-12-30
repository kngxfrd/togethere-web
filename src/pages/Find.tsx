import { useMemo, useRef, useState } from 'react'
import { ChevronDown, MapPin } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { Link, useNavigate } from 'react-router-dom'
import { PlaceInput } from '../components/PlaceInput'
import { Car } from '../components/Car'
import { Loader } from '../components/Loader'
import { TripMap } from '../components/TripMap'
import { Problem, Seats } from '../components/ui'
import { api, clock, dayName, shortDay, usePoll, type SeatRequest, type Spot, type Trip } from '../lib/data'
import { guessCurrency, money } from '../lib/money'
import { countryOf, nameOf } from '../lib/dial'
import { away, countryFinder, plain, whereAmI } from '../lib/places'
import { label, NOWHERE, recent, remember, want, wanted, type Ends } from '../lib/wanted'
import { useSession } from '../lib/session'
import '../components/car.css'

type Order = 'soonest' | 'closest' | 'newest' | 'price' | 'seats'
const ORDERS: [Order, string][] = [['soonest', 'Leaving soonest'], ['closest', 'Closest first'], ['newest', 'Newest first'], ['price', 'Lowest price first'], ['seats', 'Most seats first']]
type Mine = 'all' | 'near' | SeatRequest['status']
const FILTERS: [Mine, string][] = [['all', 'All'], ['near', 'Rides around me'], ['asked', 'Asked'], ['accepted', 'Accepted'], ['declined', 'Declined']]
const BADGE: Record<SeatRequest['status'], string> = { asked: 'Asked', accepted: 'Accepted', declined: 'Declined', withdrawn: 'Pulled out' }

const NEAR = 25, WIDE = 100 // km
type End = Ends['from']
const pinned = (e: End): Spot | null => (e.country !== undefined && e.lat !== undefined && e.lng !== undefined ? { lat: e.lat, lng: e.lng } : null)
const typed = (e: End) => (pinned(e) ? [] : plain(e.name).split(/[^\p{L}\p{N}]+/u).filter(Boolean))

const inside = (code: string) => { const n = nameOf(code); return /^(United |Netherlands|Philippines|Gambia|Bahamas|Maldives|Dominican R|Central African|Isle of)|Islands$/.test(n) ? `the ${n}` : n }

/** Trips that leave close to someone. If there are none, or we cannot see where they are, the trips in their country and its code. */
async function around(me: Spot | null, to: Spot | null, country = ''): Promise<{ trips: Trip[]; land: string }> {
  const close = me ? (await api.openTrips({ from: me, to, km: WIDE })).filter((t) => away([me.lat, me.lng], [t.origin_lat, t.origin_lng]) <= WIDE) : []
  if (close.length) return { trips: close, land: '' }
  const [all, at] = await Promise.all([api.openTrips({ to, km: WIDE }), countryFinder()])
  const land = (me && at(me.lat, me.lng)) || country
  return { land, trips: land ? all.filter((t) => at(t.origin_lat, t.origin_lng) === land || at(t.dest_lat, t.dest_lng) === land) : [] }
}

export default function Find() {
  const { uid, profile } = useSession()
  const [ends, setEnds] = useState<Ends>(wanted)
  const [order, setOrder] = useState<Order>('soonest')
  const [mine, setMine] = useState<Mine>('all')
  const [me, setMe] = useState<Spot | 'hidden' | null>(null) // only looked up when "Rides around me" is pressed
  const country = useMemo(() => countryOf(profile?.phone), [profile?.phone])
  const [old, setOld] = useState(recent)
  const [hover, setHover] = useState<number | null>(null)
  const near = mine === 'near', hidden = me === 'hidden', waiting = near && !me
  const from = near ? (me === 'hidden' ? null : me) : pinned(ends.from), to = pinned(ends.to)
  const { data, error, loading } = usePoll(async () => {
    if (waiting) return null
    const [found, asked] = await Promise.all([near ? around(from, to, country) : api.openTrips({ from, to, km: WIDE }).then((trips) => ({ trips, land: '' })), api.myRides(uid!)])
    return { ...found, asked }
  }, [from?.lat, from?.lng, to?.lat, to?.lng, uid, near, near && hidden, waiting], 15000)
  const go = useNavigate(), still = useReducedMotion()
  const kept = useRef(data) // keeps the last list on screen while a new search loads
  if (data) kept.current = data
  const shown = data ?? kept.current

  const change = (next: Ends) => {
    setEnds(next); want(next)
    if (pinned(next.from) || pinned(next.to)) setOld(remember(next))
    if (near && next.from.name) setMine('all') // they said where they start, so it is no longer "around me"
  }
  const lookAround = () => {
    setMine('near'); if (hidden) setMe(null)
    if (ends.from.name) change({ ...ends, from: NOWHERE.from })
    whereAmI().then(([lat, lng]) => setMe({ lat, lng }), () => setMe((had) => had ?? 'hidden'))
  }

  // myRides comes newest first, so the first one per trip is the current one.
  const status = useMemo(() => {
    const m = new Map<number, SeatRequest['status']>()
    for (const r of shown?.asked ?? []) if (!m.has(r.trip_id)) m.set(r.trip_id, r.status)
    return m
  }, [shown])
  const gap = (t: Trip) => ({ start: from ? away([from.lat, from.lng], [t.origin_lat, t.origin_lng]) : 0, stop: to ? away([to.lat, to.lng], [t.dest_lat, t.dest_lng]) : 0 })
  const placed = !!(from || to), land = near ? data?.land : ''
  const by = order === 'closest' && !placed ? 'soonest' : order
  const { trips, wide } = useMemo(() => {
    if (near && !data) return { trips: [], wide: false } // the list on screen is not about here
    const a = typed(ends.from), b = typed(ends.to), home = guessCurrency()
    const fits = (shown?.trips ?? []).filter((t) => a.every((w) => plain(t.origin).includes(w)) && b.every((w) => plain(t.destination).includes(w)) && (mine === 'all' || near || status.get(t.id) === mine))
    const within = (km: number) => fits.filter((t) => { const g = gap(t); return (land || g.start <= km) && g.stop <= km })
    const close = within(NEAR), list = close.length || !placed ? close : within(WIDE)
    const money = (t: Trip) => (t.currency === home ? '' : t.currency) // amounts only compare within one currency
    if (by === 'closest') list.sort((x, y) => { const p = gap(x), q = gap(y); return p.start + p.stop - q.start - q.stop })
    if (by === 'newest') list.sort((x, y) => y.id - x.id)
    if (by === 'price') list.sort((x, y) => money(x).localeCompare(money(y)) || x.price - y.price)
    if (by === 'seats') list.sort((x, y) => y.seats_total - y.seats_taken - (x.seats_total - x.seats_taken))
    return { trips: list, wide: placed && !close.length && list.length > 0 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, shown, ends, mine, by, status])
  const groups = useMemo(() => {
    if (by !== 'soonest') return trips.length ? [['Trips', trips] as [string, Trip[]]] : []
    const m = new Map<string, Trip[]>()
    for (const t of trips) m.set(dayName(t.departs_at), [...(m.get(dayName(t.departs_at)) ?? []), t])
    return [...m]
  }, [trips, by])
  const oneDay = by === 'soonest'
  const busy = loading || waiting
  const km = (n: number) => (n < 1 ? 'under 1' : Math.round(n))

  return (
    <div className="find">
      <div className="find-list">
        <h1>Where to?</h1>
        <div className="seek">
          <PlaceInput label="From" value={ends.from} other={ends.to} locate onChange={(from) => change({ ...ends, from })} />
          <PlaceInput label="To" value={ends.to} other={ends.from} onChange={(to) => change({ ...ends, to })} />
        </div>
        {(ends.from.name || ends.to.name) ? <p className="recent"><button type="button" onClick={() => change(NOWHERE)}>Clear search</button></p>
          : old.length > 0 && <p className="recent"><span>Recent</span>{old.map((r) => <button key={label(r)} type="button" onClick={() => change(r)}>{label(r)}</button>)}</p>}
        <div className="sift" role="group" aria-label="Show trips by where they leave or by your request">{[FILTERS.slice(0, 2), FILTERS.slice(2)].map((half, n) => <span key={n}>{half.map(([v, t]) => (
          <button key={v} type="button" className={v === 'near' ? 'sift-near' : undefined} aria-pressed={mine === v} onClick={() => (v === 'near' ? lookAround() : setMine(v))}>{v === 'near' && <MapPin aria-hidden size={15} />}{t}</button>))}</span>)}</div>
        <Problem>{error}</Problem>
        {busy && !trips.length && <div className="loader-in"><Loader label={near ? 'Looking for rides around you' : 'Looking for trips'} /></div>}
        {waiting && <p className="hint">If your browser asks, allow your location so we can find rides near you.</p>}
        {near && hidden && !busy && !error && <p className="hint">We can’t see where you are{land && trips.length > 0 ? `, so here are rides in ${inside(land)}` : ''}. Allow location in your browser, then <button type="button" className="link" onClick={lookAround}>try again</button></p>}
        {near && !hidden && land && trips.length > 0 && <p className="hint">Nothing leaves near you right now, so here are rides in {inside(land)}.</p>}
        {!busy && !error && trips.length === 0 && (near ? (
          <div className="empty">
            <h2>No rides {hidden && land ? `in ${inside(land)}` : 'around you'} yet</h2>
            <p>If you have a car, yours could be the first. Or <button type="button" className="link" onClick={() => setMine('all')}>see all trips</button></p>
            <Link className="btn" to="/post">Post a ride</Link>
          </div>
        ) : mine !== 'all' ? <p className="hint">No trips here with that answer. <button type="button" className="link" onClick={() => setMine('all')}>Show all trips</button></p>
          : (
          <div className="empty">
            <h2>{ends.from.name || ends.to.name ? 'No trips here yet' : 'No trips posted yet'}</h2>
            <p>{placed ? `Nobody within ${WIDE} km is making this trip yet. Post it yourself if you have a car, or look again later.` : ends.from.name || ends.to.name ? 'Pick your place from the list as you type, so we can look at trips nearby too.' : 'If you have a car, yours could be the first.'}</p>
            <Link className="btn" to="/post">Post a ride</Link>
          </div>
        ))}
        {wide && <p className="hint">Nothing within {NEAR} km, so here are trips up to {WIDE} km away.</p>}
        {trips.length > 0 && (
          <p className="tally">
            {by === 'soonest' ? 'Rides' : 'Rides,'}{' '}
            {/* The end of the sentence is the control: the real menu lies unseen on top of the words. */}
            <span className="tally-by">
              <motion.span key={by} aria-hidden initial={still ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>{ORDERS.find(([v]) => v === by)![1].toLowerCase()}<ChevronDown size={18} strokeWidth={2.5} /></motion.span>
              <select aria-label="Sort trips" value={by} onChange={(e) => setOrder(e.target.value as Order)}>{ORDERS.filter(([v]) => v !== 'closest' || placed).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            </span>
          </p>
        )}
        {groups.map(([day, list]) => (
          <section key={day} aria-label={day}>
            {oneDay && <h2 className="day">{day}</h2>}
            <ul className="rides">
              {list.map((t) => {
                const s = status.get(t.id)
                return (
                  <li key={t.id} onMouseEnter={() => setHover(t.id)} onMouseLeave={() => setHover(null)}>
                    <Link to={`/trips/${t.id}`} className="ride" onFocus={() => setHover(t.id)} onBlur={() => setHover(null)}>
                      <span className="ride-car"><Car car={t.car} /></span>
                      <span className="ride-main"><time dateTime={t.departs_at}>{oneDay ? '' : `${shortDay(t.departs_at)}, `}{clock(t.departs_at)}</time><b>{t.destination}</b><span>from {t.origin}</span><span>{t.driver_id === uid ? 'You' : t.driver_name}, {t.car}</span>{placed && <span className="gap">{[from && `Leaves ${km(gap(t).start)} km from ${near ? 'you' : ends.from.title ?? ends.from.name}`, to && `${from ? 'arrives' : 'Arrives'} ${km(gap(t).stop)} km from ${ends.to.title ?? ends.to.name}`].filter(Boolean).join(', ')}</span>}
                        <span className="board-seats"><Seats total={t.seats_total} taken={t.seats_taken} />{t.seats_taken >= t.seats_total && <em className="tag-declined">Full</em>}{s && <em className={`tag-${s}`}>{BADGE[s]}</em>}</span></span>
                      <span className="board-price"><b>{money(t.price, t.currency)}</b><span>a seat</span></span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
      <TripMap active={hover} onPick={(id) => go(`/trips/${id}`)}
        trips={trips.map((t) => ({ id: t.id, label: `${t.origin} to ${t.destination}`, from: [t.origin_lat, t.origin_lng], to: [t.dest_lat, t.dest_lng] }))} />
    </div>
  )
}
