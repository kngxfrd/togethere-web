import { Link } from 'react-router-dom'
import { Problem, Seats } from '../components/ui'
import { api, cedis, clock, dayName, usePoll, type SeatRequest, type Trip } from '../lib/data'
import { useSession } from '../lib/session'

const riding = (r: SeatRequest, t: Trip) => {
  if (t.status === 'cancelled') return ['The driver cancelled', 'off']
  if (r.status === 'declined') return ['No deal this time', 'off']
  if (r.status === 'withdrawn') return ['You pulled out', 'off']
  if (t.status === 'completed') return ['Finished', 'off']
  if (t.status === 'departed') return ['On the road', 'go']
  if (r.status === 'agreed') return [r.boarded_at ? 'You are in the car' : `Agreed at ${cedis(r.price)}`, 'go']
  return r.turn === 'rider' ? [`Driver says ${cedis(r.price)}. Your turn`, 'turn'] : [`You offered ${cedis(r.price)}`, '']
}
const driving = (t: Trip, reqs: SeatRequest[]) => {
  if (t.status === 'cancelled') return ['Cancelled', 'off']
  if (t.status === 'completed') return ['Finished', 'off']
  if (t.status === 'departed') return ['On the road', 'go']
  const n = reqs.filter((r) => r.trip_id === t.id && r.status === 'negotiating' && r.turn === 'driver').length
  if (n) return [`${n} ${n === 1 ? 'offer needs' : 'offers need'} your answer`, 'turn']
  const a = reqs.filter((r) => r.trip_id === t.id && r.status === 'agreed').length
  return a ? [`${a} ${a === 1 ? 'rider' : 'riders'} agreed`, 'go'] : ['Waiting for offers', '']
}

function Row({ trip, state }: { trip: Trip; state: string[] }) {
  return (
    <li><Link to={`/trips/${trip.id}`} className={`board ${state[1] === 'off' ? 'past' : ''}`}>
      <time dateTime={trip.departs_at}>{clock(trip.departs_at)}<span>{dayName(trip.departs_at)}</span></time>
      <span className="board-main"><b>{trip.destination}</b><span>from {trip.origin}{trip.practice_for ? ', practice' : ''}</span><Seats total={trip.seats_total} taken={trip.seats_taken} /></span>
      <span className={`state ${state[1]}`}>{state[0]}</span>
    </Link></li>
  )
}

export function Mine() {
  const { uid } = useSession()
  const { data, error, loading } = usePoll(async () => {
    const [rides, trips] = await Promise.all([api.myRides(uid!), api.drivenTrips(uid!)])
    return { rides, trips, reqs: trips.length ? await api.requestsForTrips(trips.map((t) => t.id)) : [] }
  }, [uid], 10000)
  if (loading) return <p className="wait">Loading your trips…</p>
  return (
    <div className="page">
      <h1>My trips</h1>
      <Problem>{error}</Problem>
      {data && <>
        <section><h2>Riding</h2>
          {data.rides.length ? <ul className="boards">{data.rides.map((r) => <Row key={r.id} trip={r.trips} state={riding(r, r.trips)} />)}</ul>
            : <p className="hint">You have not made an offer yet. <Link to="/find">Find a ride</Link></p>}</section>
        <section><h2>Driving</h2>
          {data.trips.length ? <ul className="boards">{data.trips.map((t) => <Row key={t.id} trip={t} state={driving(t, data.reqs)} />)}</ul>
            : <p className="hint">You have not posted a trip yet. <Link to="/post">Post a trip</Link></p>}</section>
      </>}
    </div>
  )
}
