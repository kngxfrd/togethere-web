import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { TripMap } from '../components/TripMap'
import { Problem, Seats } from '../components/ui'
import { api, cedis, clock, dayName, evenSplit, useAction, usePoll, type Trip } from '../lib/data'

export default function Find() {
  const { data, error, loading } = usePoll(api.openTrips, [], 15000)
  const [q, setQ] = useState('')
  const [hover, setHover] = useState<number | null>(null)
  const practice = useAction()
  const go = useNavigate()

  const trips = useMemo(() => {
    const words = q.toLowerCase().split(/[\s,]+/).filter((w) => w && w !== 'to' && w !== 'from')
    return (data ?? []).filter((t) => words.every((w) => `${t.origin} ${t.destination}`.toLowerCase().includes(w)))
  }, [data, q])
  const days = useMemo(() => {
    const m = new Map<string, Trip[]>()
    for (const t of trips) m.set(dayName(t.departs_at), [...(m.get(dayName(t.departs_at)) ?? []), t])
    return [...m]
  }, [trips])

  return (
    <div className="find">
      <div className="find-list">
        <h1>Where to?</h1>
        <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search trips by place" placeholder="Accra, or KNUST to Accra" />
        <Problem>{error}</Problem>
        {loading && <p className="hint">Looking for trips…</p>}
        {!loading && !error && trips.length === 0 && (
          <div className="empty">
            <h2>{q ? `Nobody is going to “${q}” yet` : 'No trips posted yet'}</h2>
            <p>{q ? 'Try a nearby town, or post the trip yourself if you have a car.' : 'If you have a car, yours could be the first.'}</p>
            <Link className="btn" to="/post">Post a trip</Link>
          </div>
        )}
        {days.map(([day, list]) => (
          <section key={day} aria-label={day}>
            <h2 className="day">{day}</h2>
            <ul className="boards">
              {list.map((t) => (
                <li key={t.id} onMouseEnter={() => setHover(t.id)} onMouseLeave={() => setHover(null)}>
                  <Link to={`/trips/${t.id}`} className="board" onFocus={() => setHover(t.id)} onBlur={() => setHover(null)}>
                    <time dateTime={t.departs_at}>{clock(t.departs_at)}</time>
                    <span className="board-main"><b>{t.destination}</b><span>from {t.origin} with {t.driver_name}</span><Seats total={t.seats_total} taken={t.seats_taken} /></span>
                    <span className="board-price"><b>{cedis(t.asking_price)}</b>{evenSplit(t) && <span>even split {cedis(evenSplit(t)!)}</span>}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <aside className="practice">
          <div><h2>New to this?</h2><p>Bargain with a simulated car owner first. Nobody is waiting and nothing is booked.</p><Problem>{practice.error}</Problem></div>
          <button className="btn ink" disabled={practice.busy} onClick={() => void practice.act(async () => go(`/trips/${await api.startPractice()}`))}>Start a practice trip</button>
        </aside>
      </div>
      <TripMap active={hover} onPick={(id) => go(`/trips/${id}`)}
        trips={trips.map((t) => ({ id: t.id, label: `${t.origin} to ${t.destination}`, from: [t.origin_lat, t.origin_lng], to: [t.dest_lat, t.dest_lng] }))} />
    </div>
  )
}
