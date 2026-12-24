import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PlaceInput } from '../components/PlaceInput'
import { Car } from '../components/Car'
import { Loader } from '../components/Loader'
import { TripMap } from '../components/TripMap'
import { Problem, Seats } from '../components/ui'
import { api, clock, dayName, evenSplit, shortDay, usePoll, type SeatRequest, type Spot, type Trip } from '../lib/data'
import { guessCurrency, money } from '../lib/money'
import { away, plain } from '../lib/places'
import { label, NOWHERE, recent, remember, want, wanted, type Ends } from '../lib/wanted'
import { useSession } from '../lib/session'
import '../components/car.css'

type Order = 'soonest' | 'closest' | 'newest' | 'price' | 'seats'
type Mine = 'all' | SeatRequest['status']
const FILTERS: [Mine, string][] = [['all', 'All'], ['negotiating', 'Pending'], ['agreed', 'Accepted'], ['declined', 'Declined']]
const BADGE: Record<SeatRequest['status'], string> = { negotiating: 'Pending', agreed: 'Accepted', declined: 'Declined', withdrawn: 'Pulled out' }

const NEAR = 25, WIDE = 100 // km
type End = Ends['from']
const pinned = (e: End): Spot | null => (e.country !== undefined && e.lat !== undefined && e.lng !== undefined ? { lat: e.lat, lng: e.lng } : null)
const typed = (e: End) => (pinned(e) ? [] : plain(e.name).split(/[^\p{L}\p{N}]+/u).filter(Boolean))

export default function Find() {
  const { uid } = useSession()
  const [ends, setEnds] = useState<Ends>(wanted)
  const [order, setOrder] = useState<Order>('soonest')
  const [mine, setMine] = useState<Mine>('all')
  const [old, setOld] = useState(recent)
  const [hover, setHover] = useState<number | null>(null)
  const from = pinned(ends.from), to = pinned(ends.to)
  const { data, error, loading } = usePoll(async () => {
    const [trips, asked] = await Promise.all([api.openTrips({ from, to, km: WIDE }), api.myRides(uid!)])
    return { trips, asked }
  }, [from?.lat, from?.lng, to?.lat, to?.lng, uid], 15000)
  const go = useNavigate()
  const kept = useRef(data) // keeps the last list on screen while a new search loads
  if (data) kept.current = data
  const shown = data ?? kept.current

  const change = (next: Ends) => {
    setEnds(next); want(next)
    if (pinned(next.from) || pinned(next.to)) setOld(remember(next))
  }

  // myRides comes newest first, so the first one per trip is the current one.
  const status = useMemo(() => {
    const m = new Map<number, SeatRequest['status']>()
    for (const r of shown?.asked ?? []) if (!m.has(r.trip_id)) m.set(r.trip_id, r.status)
    return m
  }, [shown])
  const gap = (t: Trip) => ({ start: from ? away([from.lat, from.lng], [t.origin_lat, t.origin_lng]) : 0, stop: to ? away([to.lat, to.lng], [t.dest_lat, t.dest_lng]) : 0 })
  const placed = !!(from || to)
  const { trips, wide } = useMemo(() => {
    const a = typed(ends.from), b = typed(ends.to), home = guessCurrency()
    const fits = (shown?.trips ?? []).filter((t) => a.every((w) => plain(t.origin).includes(w)) && b.every((w) => plain(t.destination).includes(w)) && (mine === 'all' || status.get(t.id) === mine))
    const within = (km: number) => fits.filter((t) => { const g = gap(t); return g.start <= km && g.stop <= km })
    const close = within(NEAR), list = close.length || !placed ? close : within(WIDE)
    const money = (t: Trip) => (t.currency === home ? '' : t.currency) // amounts only compare within one currency
    if (order === 'closest') list.sort((x, y) => { const p = gap(x), q = gap(y); return p.start + p.stop - q.start - q.stop })
    if (order === 'newest') list.sort((x, y) => y.id - x.id)
    if (order === 'price') list.sort((x, y) => money(x).localeCompare(money(y)) || x.asking_price - y.asking_price)
    if (order === 'seats') list.sort((x, y) => y.seats_total - y.seats_taken - (x.seats_total - x.seats_taken))
    return { trips: list, wide: placed && !close.length && list.length > 0 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, ends, mine, order, status])
  const groups = useMemo(() => {
    if (order !== 'soonest') return trips.length ? [['Trips', trips] as [string, Trip[]]] : []
    const m = new Map<string, Trip[]>()
    for (const t of trips) m.set(dayName(t.departs_at), [...(m.get(dayName(t.departs_at)) ?? []), t])
    return [...m]
  }, [trips, order])
  const oneDay = order === 'soonest'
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
        <div className="sift">
          <div role="group" aria-label="Show trips by your offer">{FILTERS.map(([v, t]) => <button key={v} type="button" aria-pressed={mine === v} onClick={() => setMine(v)}>{t}</button>)}</div>
          <select aria-label="Sort trips" value={order} onChange={(e) => setOrder(e.target.value as Order)}>
            <option value="soonest">Leaving soonest</option>{placed && <option value="closest">Closest first</option>}<option value="newest">Newest</option><option value="price">Lowest price</option><option value="seats">Most seats</option>
          </select>
        </div>
        <Problem>{error}</Problem>
        {loading && !trips.length && <div className="loader-in"><Loader label="Looking for trips" /></div>}
        {!loading && !error && trips.length === 0 && (mine !== 'all' ? <p className="hint">No trips here with that answer. <button type="button" className="link" onClick={() => setMine('all')}>Show all trips</button></p> : (
          <div className="empty">
            <h2>{ends.from.name || ends.to.name ? 'No trips here yet' : 'No trips posted yet'}</h2>
            <p>{placed ? `Nobody within ${WIDE} km is making this trip yet. Post it yourself if you have a car, or look again later.` : ends.from.name || ends.to.name ? 'Pick your place from the list as you type, so we can look at trips nearby too.' : 'If you have a car, yours could be the first.'}</p>
            <Link className="btn" to="/post">Post a ride</Link>
          </div>
        ))}
        {wide && <p className="hint">Nothing within {NEAR} km, so here are trips up to {WIDE} km away.</p>}
        {groups.map(([day, list]) => (
          <section key={day} aria-label={day}>
            <h2 className="day">{day}</h2>
            <ul className="rides">
              {list.map((t) => {
                const s = status.get(t.id), split = evenSplit(t)
                return (
                  <li key={t.id} onMouseEnter={() => setHover(t.id)} onMouseLeave={() => setHover(null)}>
                    <Link to={`/trips/${t.id}`} className="ride" onFocus={() => setHover(t.id)} onBlur={() => setHover(null)}>
                      <span className="ride-car"><Car car={t.car} /></span>
                      <span className="ride-main"><time dateTime={t.departs_at}>{oneDay ? '' : `${shortDay(t.departs_at)}, `}{clock(t.departs_at)}</time><b>{t.destination}</b><span>from {t.origin}</span><span>{t.driver_id === uid ? 'You' : t.driver_name}, {t.car}</span>{placed && <span className="gap">{[from && `Leaves ${km(gap(t).start)} km from ${ends.from.title ?? ends.from.name}`, to && `${from ? 'arrives' : 'Arrives'} ${km(gap(t).stop)} km from ${ends.to.title ?? ends.to.name}`].filter(Boolean).join(', ')}</span>}
                        <span className="board-seats"><Seats total={t.seats_total} taken={t.seats_taken} />{t.seats_taken >= t.seats_total && <em className="tag-declined">Full</em>}{s && <em className={`tag-${s}`}>{BADGE[s]}</em>}</span></span>
                      <span className="board-price"><b>{money(t.asking_price, t.currency)}</b>{split && <span>even split {money(split, t.currency)}</span>}</span>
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
