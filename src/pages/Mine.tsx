import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, RotateCw } from 'lucide-react'
import { Loader } from '../components/Loader'
import { Problem, Seats } from '../components/ui'
import { api, canEdit, clock, missed, shortDay, usePoll, type SeatRequest, type Trip } from '../lib/data'
import { useSession } from '../lib/session'

const riding = (r: SeatRequest, t: Trip) => {
  if (t.status === 'cancelled') return ['The driver cancelled', 'off']
  if (r.status === 'declined') return ['Not this time', 'off']
  if (r.status === 'withdrawn') return ['You pulled out', 'off']
  if (t.status === 'completed') return ['Finished', 'off']
  if (missed(t)) return ['Did not leave', 'off']
  if (t.status === 'departed') return ['On the road', 'go']
  if (r.status === 'accepted') return [r.boarded_at ? 'You are in the car' : 'You have a seat', 'go']
  return ['Waiting for the driver', '']
}
const driving = (t: Trip, reqs: SeatRequest[]) => {
  if (t.status === 'cancelled') return ['Cancelled', 'off']
  if (t.status === 'completed') return ['Finished', 'off']
  if (missed(t)) return ['Did not leave', 'off']
  if (t.status === 'departed') return ['On the road', 'go']
  const n = reqs.filter((r) => r.trip_id === t.id && r.status === 'asked').length
  if (n) return [`${n} new ${n === 1 ? 'request' : 'requests'}`, 'turn']
  const a = reqs.filter((r) => r.trip_id === t.id && r.status === 'accepted').length
  return a ? [`${a} ${a === 1 ? 'rider' : 'riders'} coming`, 'go'] : ['Waiting for riders', '']
}

const PLACE: Record<SeatRequest['status'], string> = { asked: 'Asked', accepted: 'Coming', declined: 'Declined', withdrawn: 'Pulled out' }

/** Everyone who has asked for a seat on one of your trips. */
function Riders({ trip, reqs }: { trip: Trip; reqs: SeatRequest[] }) {
  if (!reqs.length) return trip.status === 'open' && !missed(trip) ? <p className="hint riders">No requests yet</p> : null
  const off = missed(trip) || trip.status === 'cancelled' // nobody is coming any more
  return (
    <ul className="riders">
      {reqs.map((r) => <li key={r.id}><span>{r.rider_name}{r.seats > 1 ? `, ${r.seats} seats` : ''}</span><em className={`tag-${off ? 'withdrawn' : r.status}`}>{r.boarded_at ? 'Checked in' : off && r.status === 'accepted' ? 'Had a seat' : PLACE[r.status]}</em></li>)}
    </ul>
  )
}

/** What the driver can do with it from here. */
function Do({ trip, reqs }: { trip: Trip; reqs: SeatRequest[] }) {
  if (canEdit(trip, reqs)) return <p className="row-do"><Link to={`/trips/${trip.id}/edit`}><Pencil aria-hidden size={14} />Edit</Link></p>
  if (missed(trip) || ['cancelled', 'completed'].includes(trip.status)) return <p className="row-do"><Link to={`/post?again=${trip.id}`}><RotateCw aria-hidden size={14} />Post again</Link></p>
  return null
}

function Row({ trip, state, children }: { trip: Trip; state: string[]; children?: ReactNode }) {
  return (
    <li><Link to={`/trips/${trip.id}`} className={`board ${state[1] === 'off' ? 'past' : ''}`}>
      <time dateTime={trip.departs_at}>{clock(trip.departs_at)}<span>{shortDay(trip.departs_at)}</span></time>
      <span className="board-main"><b>{trip.destination}</b><span>from {trip.origin}</span><Seats total={trip.seats_total} taken={trip.seats_taken} /></span>
      <span className={`state ${state[1]}`}>{state[0]}</span>
    </Link>{children}</li>
  )
}

export function Mine() {
  const { uid } = useSession()
  const { data, error, loading } = usePoll(async () => {
    const [rides, trips] = await Promise.all([api.myRides(uid!), api.drivenTrips(uid!)])
    return { rides, trips, reqs: trips.length ? await api.requestsForTrips(trips.map((t) => t.id)) : [] }
  }, [uid], 10000)
  if (loading) return <Loader label="Getting your trips" />
  type Line = { at: number; off: boolean; row: ReactNode }
  const rides: Line[] = (data?.rides ?? []).map((r) => { const state = riding(r, r.trips); return { at: +new Date(r.trips.departs_at), off: state[1] === 'off', row: <Row key={`r${r.id}`} trip={r.trips} state={state} /> } })
  const drives: Line[] = (data?.trips ?? []).map((t) => { const state = driving(t, data!.reqs); return { at: +new Date(t.departs_at), off: state[1] === 'off', row: <Row key={`d${t.id}`} trip={t} state={state}><Riders trip={t} reqs={data!.reqs.filter((r) => r.trip_id === t.id)} /><Do trip={t} reqs={data!.reqs} /></Row> } })
  // What is coming up, soonest first. What is over goes to the bottom, latest first.
  const coming = (all: Line[]) => all.filter((x) => !x.off).sort((a, b) => a.at - b.at).map((x) => x.row)
  const over = [...rides, ...drives].filter((x) => x.off).sort((a, b) => b.at - a.at).map((x) => x.row)
  const nextRides = coming(rides), nextDrives = coming(drives)
  return (
    <div className="page">
      <h1>My trips</h1>
      <Problem>{error}</Problem>
      {data && <>
        <section><h2>Riding</h2>
          {nextRides.length ? <ul className="boards">{nextRides}</ul>
            : <p className="hint">{rides.length ? 'No rides coming up.' : 'You have not asked for a seat yet.'} <Link to="/find">Find a ride</Link></p>}</section>
        <section><h2>Driving</h2>
          {nextDrives.length ? <ul className="boards">{nextDrives}</ul>
            : <p className="hint">{drives.length ? 'No trips coming up.' : 'You have not posted a trip yet.'} <Link to="/post">Post a ride</Link></p>}</section>
        {over.length > 0 && <section><h2>Finished and cancelled</h2><ul className="boards">{over}</ul></section>}
      </>}
    </div>
  )
}
