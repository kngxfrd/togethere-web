import { Link } from 'react-router-dom'
import { Loader } from '../components/Loader'
import { Problem } from '../components/ui'
import { api, clock, dayName, useAction, usePoll, type SeatRequest, type Trip } from '../lib/data'
import { money } from '../lib/money'
import { useSession } from '../lib/session'

type Item = { req: SeatRequest; trip: Trip; name: string; driving: boolean }

/** Offers that need you on top, then one chat for every agreed seat. */
export function Chats() {
  const { uid } = useSession()
  const { busy, error: failed, act } = useAction()
  const { data, error, loading, refresh } = usePoll(async () => {
    const [rides, trips] = await Promise.all([api.myRides(uid!), api.drivenTrips(uid!)])
    const reqs = trips.length ? await api.requestsForTrips(trips.map((t) => t.id)) : []
    const all: Item[] = [
      ...rides.map((r) => ({ req: r, trip: r.trips, name: r.trips.driver_name, driving: false })),
      ...reqs.flatMap((r) => { const trip = trips.find((t) => t.id === r.trip_id); return trip ? [{ req: r, trip, name: r.rider_name, driving: true }] : [] }),
    ]
    const chats = all.filter((i) => i.req.status === 'agreed' && i.trip.status !== 'cancelled')
    const said = chats.length ? await api.latest(chats.map((i) => i.req.id)) : []
    return {
      waiting: all.filter((i) => i.req.status === 'negotiating' && i.trip.status === 'open' && i.req.turn === (i.driving ? 'driver' : 'rider')),
      chats: chats.map((i) => ({ ...i, last: said.find((m) => m.request_id === i.req.id) })).sort((a, b) => (b.last?.id ?? 0) - (a.last?.id ?? 0) || b.req.id - a.req.id),
    }
  }, [uid], 6000)
  if (loading) return <Loader label="Getting your chats" />
  const answer = (id: number, what: 'accept' | 'decline') => void act(async () => { await api.answer(id, what); await refresh() })
  return (
    <div className="page">
      <h1>Chats</h1>
      <Problem>{failed ?? error}</Problem>
      {data && <>
        {data.waiting.length > 0 && <section><h2>Waiting for you</h2>
          <ul className="asks">{data.waiting.map(({ req, trip, name, driving }) => (
            <li key={req.id}>
              <p><b>{name}</b> {driving ? 'offers' : 'asks'} <b>{money(req.price, trip.currency)}</b>{req.seats > 1 ? ` a seat for ${req.seats} seats` : ''}<span>{trip.origin} to {trip.destination}, {dayName(trip.departs_at)} {clock(trip.departs_at)}</span></p>
              <div className="row"><button className="btn" disabled={busy} onClick={() => answer(req.id, 'accept')}>Accept</button>
                <Link className="btn quiet" to={`/trips/${trip.id}`}>Bargain</Link>
                <button className="link" disabled={busy} onClick={() => answer(req.id, 'decline')}>Decline</button></div>
            </li>))}</ul></section>}
        {data.chats.length > 0 ? <section aria-label="Your chats"><ul className="talks">{data.chats.map(({ req, trip, name, driving, last }) => (
          <li key={req.id}><Link to={`/trips/${trip.id}#chat-${req.id}`}>
            <i aria-hidden="true">{name.charAt(0).toUpperCase()}</i>
            <span><b>{name}</b><small>{driving ? 'Riding with you' : 'Your driver'} to {trip.destination}</small><span>{last ? `${last.sender_id === uid ? 'You: ' : ''}${last.body}` : 'Say hello and sort out the pickup.'}</span></span>
            {last && <time dateTime={last.created_at}>{dayName(last.created_at) === 'Today' ? clock(last.created_at) : new Date(last.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</time>}
          </Link></li>))}</ul></section>
          : !data.waiting.length && <div className="empty"><h2>No chats yet</h2><p>A chat opens as soon as you and someone else agree on a price.</p><Link className="btn" to="/find">Find a ride</Link></div>}
      </>}
    </div>
  )
}
