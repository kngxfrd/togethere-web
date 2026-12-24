import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Phone, Share2 } from 'lucide-react'
import { money, tidy } from '../lib/money'
import { Car } from '../components/Car'
import '../components/car.css'
import { Loader } from '../components/Loader'
import { CodeBoxes } from '../components/Flow'
import { MeetLine, priceRange } from '../components/MeetLine'
import { TripMap } from '../components/TripMap'
import { Chat, Problem, Seats, Stepper, SureButton } from '../components/ui'
import { api, clock, dayName, evenSplit, useAction, usePoll, type Contact, type Message, type Offer, type SeatRequest, type Side, type Trip } from '../lib/data'
import { useSession } from '../lib/session'

type Extra = { contact: Contact | null; messages: Message[]; code: string | null }
type View = { trip: Trip | null; requests: SeatRequest[]; offers: Offer[]; extra: Record<number, Extra> }

async function load(id: number, uid: string): Promise<View> {
  const trip = await api.trip(id)
  if (!trip) return { trip: null, requests: [], offers: [], extra: {} }
  const requests = await api.requests(id)
  const offers = requests.length ? await api.offers(requests.map((r) => r.id)) : []
  const agreed = requests.filter((r) => r.status === 'agreed')
  const extra = Object.fromEntries(await Promise.all(agreed.map(async (r) => {
    const [contact, messages, code] = await Promise.all([
      api.contact(r.id),
      api.messages(r.id),
      r.rider_id === uid ? api.code(r.id) : null,
    ])
    return [r.id, { contact, messages, code }] as const
  })))
  return { trip, requests, offers, extra }
}

/** Sends the plan to someone you trust, through whatever apps the phone has. */
function ShareTrip({ trip, driving, plate }: { trip: Trip; driving: boolean; plate?: string | null }) {
  const [done, setDone] = useState('')
  const text = `I am ${driving ? 'driving' : 'riding'} from ${trip.origin} to ${trip.destination}, leaving ${new Date(trip.departs_at).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}${driving ? '' : `, with ${trip.driver_name}`} in a ${trip.car}${plate ? `, number plate ${plate}` : ''}.`
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'My Togethere trip', text })
      else { await navigator.clipboard.writeText(text); setDone('Copied. Paste it to someone you trust.') }
    } catch (e) { if ((e as Error).name !== 'AbortError') setDone(text) }
  }
  return <div className="share"><button type="button" className="btn quiet" onClick={() => void share()}><Share2 aria-hidden size={18} />Share this trip</button><span role="status">{done}</span></div>
}

export default function TripPage() {
  const id = Number(useParams().id)
  const { hash } = useLocation()
  const { uid } = useSession()
  const { data, error, loading, refresh } = usePoll(() => load(id, uid!), [id, uid], 4000)
  const ready = !!data?.trip
  useEffect(() => { if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' }) }, [ready, hash])
  if (loading) return <Loader label="Opening the trip" />
  if (!data) return <div className="wait"><Problem>{error}</Problem><button className="btn" onClick={() => void refresh()}>Try again</button></div>
  if (!data.trip) return <div className="wait"><h1>This trip is not available</h1><p>It has left, been cancelled, or never existed.</p><Link className="btn" to="/find">Find another ride</Link></div>
  const { trip } = data
  const going = data.requests.find((r) => r.status === 'agreed' && (r.rider_id === uid || trip.driver_id === uid))
  const isDriver = trip.driver_id === uid
  const mine = data.requests.filter((r) => r.rider_id === uid).at(-1)
  return (
    <div className="page trip">
      <header className="placard">
        <p>{dayName(trip.departs_at)} at {clock(trip.departs_at)}</p>
        <h1>{trip.destination}</h1>
        <p>from {trip.origin}</p>
        <div className="placard-car"><Car car={trip.car} /></div>
        <div className="placard-foot">
          <span><b>{isDriver ? 'You' : trip.driver_name}</b> in a {trip.car}</span>
          <span><Seats total={trip.seats_total} taken={trip.seats_taken} /> {trip.seats_total - trip.seats_taken} free</span>
        </div>
      </header>
      <Problem>{error}</Problem>
      {trip.note && <p className="note">{trip.note}</p>}
      {isDriver ? <DriverSide v={data} uid={uid!} refresh={refresh} /> : <RiderSide v={data} req={mine} uid={uid!} refresh={refresh} />}
      {going && ['open', 'departed'].includes(trip.status) && <ShareTrip trip={trip} driving={isDriver} plate={isDriver ? null : data.extra[going.id]?.contact?.plate} />}
      <TripMap trips={[{ id: trip.id, label: `${trip.origin} to ${trip.destination}`, from: [trip.origin_lat, trip.origin_lng], to: [trip.dest_lat, trip.dest_lng] }]} />
    </div>
  )
}

/** One negotiation, seen from either side. */
function Bargain({ trip, req, offers, me, refresh }: { trip: Trip; req: SeatRequest; offers: Offer[]; me: Side; refresh: () => Promise<void> }) {
  const cash = (n: number) => money(n, trip.currency)
  const { busy, error, act } = useAction()
  const mine = offers.filter((o) => o.request_id === req.id)
  const last = (s: Side) => { const o = mine.filter((x) => x.made_by === s).at(-1); return o ? Number(o.price) : null }
  const driverAt = last('driver') ?? Number(trip.asking_price)
  const riderAt = last('rider') ?? Number(req.price)
  const agreed = req.status === 'agreed'
  const live = req.status === 'negotiating' && trip.status === 'open'
  const myTurn = live && req.turn === me
  const [draft, setDraft] = useState(me === 'rider' ? riderAt : driverAt)
  useEffect(() => setDraft(me === 'rider' ? riderAt : driverAt), [req.id, req.price, riderAt, driverAt, me])
  const range = priceRange(Number(trip.asking_price), evenSplit(trip), mine.map((o) => Number(o.price)))
  const price = Number(req.price)
  const send = (a: 'accept' | 'counter' | 'decline', p?: number) => void act(async () => { await api.answer(req.id, a, p); await refresh() })
  const moved = draft !== price && draft !== (me === 'rider' ? riderAt : driverAt)
  const them = me === 'rider' ? trip.driver_name : req.rider_name
  return (
    <div className="bargain">
      <p className="turn-line" aria-live="polite">
        {agreed ? `Agreed at ${cash(price)} a seat${req.seats > 1 ? `, ${cash(price * req.seats)} for ${req.seats} seats` : ''}.`
          : myTurn ? `${them} ${me === 'rider' ? 'asks' : 'offers'} ${cash(price)} a seat${req.seats > 1 ? ` for ${req.seats} seats` : ''}. Take it, or drag to answer.`
          : live ? `Waiting for ${them} to answer ${cash(price)}.` : 'No deal this time.'}
      </p>
      <MeetLine currency={trip.currency} {...range} split={evenSplit(trip)} agreed={agreed} riderName={req.rider_name} driverName={trip.driver_name}
        rider={agreed ? price : me === 'rider' && myTurn ? draft : riderAt}
        driver={agreed ? price : me === 'driver' && myTurn ? draft : driverAt}
        past={mine.slice(0, -1).map((o) => ({ by: o.made_by, price: Number(o.price) }))}
        drag={myTurn ? me : undefined} onDrag={(v) => setDraft(me === 'rider' ? Math.min(v, driverAt) : Math.max(v, riderAt))}
        riderLabel={me === 'rider' ? 'You offer' : `${req.rider_name.split(' ')[0]} offers`}
        driverLabel={me === 'driver' ? 'You ask' : `${trip.driver_name.split(' ')[0]} asks`} />
      <Problem>{error}</Problem>
      {live && <div className="row">
        {myTurn && <button className="btn red" disabled={busy} onClick={() => send('accept')}>Take {cash(price)}</button>}
        {myTurn && moved && <button className="btn" disabled={busy} onClick={() => send('counter', draft)}>Say {cash(draft)}</button>}
        <SureButton sure={me === 'rider' ? 'Withdraw offer' : 'Decline offer'} disabled={busy} onSure={() => send('decline')}>{me === 'rider' ? 'Withdraw' : 'Decline'}</SureButton>
      </div>}
    </div>
  )
}

function ContactLine({ c }: { c: Contact }) {
  return (
    <div className="contact">
      <div><b>{c.full_name}</b>{c.car && <span>{c.car}</span>}</div>
      {c.plate && <span className="plate small" aria-label={`Number plate ${c.plate}`}>{c.plate}</span>}
      <a className="btn" href={`tel:${c.phone.replace(/ /g, '')}`}><Phone aria-hidden size={18} />{c.phone}</a>
    </div>
  )
}

function RiderSide({ v, req, uid, refresh }: { v: View; req?: SeatRequest; uid: string; refresh: () => Promise<void> }) {
  const trip = v.trip!
  const cash = (n: number) => money(n, trip.currency)
  const { busy, error, act } = useAction()
  const { profile } = useSession()
  const split = evenSplit(trip)
  const asking = Number(trip.asking_price)
  const range = priceRange(asking, split)
  const [price, setPrice] = useState(Math.min(asking, split ?? tidy(asking * 0.8)))
  const [seats, setSeats] = useState(1)
  const free = trip.seats_total - trip.seats_taken
  const open = trip.status === 'open' && new Date(trip.departs_at) > new Date()
  const extra = req ? v.extra[req.id] : undefined

  if (!req || req.status === 'declined' || req.status === 'withdrawn') return (
    <section className="deal">
      {req && <p className="turn-line">{req.status === 'withdrawn' ? 'You pulled out of this trip.' : trip.status === 'cancelled' ? 'The driver cancelled this trip.' : 'The driver passed on your last offer.'}</p>}
      {open && free > 0 ? <>
        <h2>{req ? 'Try another price' : 'What would you pay?'}</h2>
        <MeetLine currency={trip.currency} {...range} split={split} riderName={profile?.full_name ?? 'You'} driverName={trip.driver_name} driverLabel={`${trip.driver_name.split(' ')[0]} asks`} rider={price} driver={asking} drag="rider" onDrag={(p) => setPrice(Math.min(p, asking))} />
        <div className="row">
          <span className="field inline"><span>Seats</span><Stepper label="Seats you need" value={Math.min(seats, free)} min={1} max={free} onChange={setSeats} /></span>
          <button className="btn red" disabled={busy} onClick={() => void act(async () => { await api.offer(trip.id, Math.min(seats, free), price); await refresh() })}>
            Offer {cash(price)}{seats > 1 ? ' a seat' : ''}</button>
          {price < asking && <button className="btn quiet" disabled={busy} onClick={() => void act(async () => { await api.offer(trip.id, Math.min(seats, free), asking); await refresh() })}>Pay the asking price</button>}
        </div>
        <Problem>{error}</Problem>
      </> : !req && <p className="turn-line">{free === 0 && open ? 'This car is full.' : 'This trip is no longer taking riders.'}</p>}
    </section>
  )

  return (
    <section className="deal">
      <Bargain trip={trip} req={req} offers={v.offers} me="rider" refresh={refresh} />
      {req.status === 'agreed' && <>
        {trip.status === 'completed' ? <p className="big-line">You made it to {trip.destination}. Pay the driver {cash(req.price * req.seats)} if you have not already.</p>
          : trip.status === 'departed' ? <p className="big-line">{req.boarded_at ? `On the road to ${trip.destination}.` : 'The driver set off without checking you in. Call them if that is wrong.'}</p>
          : req.boarded_at ? <p className="big-line">You are checked in. The driver sets off when everyone is ready.</p>
          : extra?.code && <div className="code">
              <div><h3>Your boarding code</h3><p>Check the plate matches, get in, then read this to the driver.</p></div>
              <span className="plate" aria-label={`Code ${extra.code.split('').join(' ')}`}>{extra.code}</span></div>}
        {extra?.contact && <ContactLine c={extra.contact} />}
        {extra && <Chat id={req.id} uid={uid} busy={busy} messages={extra.messages} onSay={(s) => act(async () => { await api.say(req.id, s); await refresh() })} />}
        {trip.status === 'open' && !req.boarded_at &&
          <SureButton sure="Give up my seat" disabled={busy} onSure={() => void act(async () => { await api.leave(req.id); await refresh() })}>I can’t make it</SureButton>}
        <Problem>{error}</Problem>
      </>}
    </section>
  )
}

function CheckIn({ req, refresh }: { req: SeatRequest; refresh: () => Promise<void> }) {
  const [code, setCode] = useState('')
  const { busy, error, act, setError } = useAction()
  if (req.boarded_at) return <p className="ok">Checked in</p>
  const check = (value: string) => void act(async () => {
    if (!(await api.board(req.id, value))) { setCode(''); throw new Error('That code is not right. Ask your rider to read it again.') }
    await refresh()
  })
  return (
    <div className="checkin">
      <CodeBoxes label="Rider’s code" value={code} wrong={!!error && !code} onChange={(v) => { if (v) setError(null); setCode(v) }} onFull={check} />
      {busy && <p className="hint" role="status">Checking…</p>}
      <Problem>{error}</Problem>
    </div>
  )
}

function DriverSide({ v, uid, refresh }: { v: View; uid: string; refresh: () => Promise<void> }) {
  const trip = v.trip!
  const cash = (n: number) => money(n, trip.currency)
  const { busy, error, act } = useAction()
  const agreed = v.requests.filter((r) => r.status === 'agreed')
  const live = v.requests.filter((r) => r.status === 'negotiating').sort((a, b) => Number(b.turn === 'driver') - Number(a.turn === 'driver'))
  const total = agreed.reduce((n, r) => n + r.price * r.seats, 0)
  const move = (to: 'departed' | 'completed' | 'cancelled') => void act(async () => { await api.move(trip.id, to); await refresh() })
  return (
    <>
      <section className="deal">
        <h2>{live.length ? 'Offers' : trip.status === 'open' ? (agreed.length ? 'No offers waiting' : 'Waiting for offers') : trip.status === 'departed' ? 'On the road' : trip.status === 'completed' ? 'Trip finished' : 'Trip cancelled'}</h2>
        {trip.status === 'open' && !live.length && <p className="hint">You ask {cash(trip.asking_price)} a seat. New offers show up here by themselves.</p>}
        {live.map((r) => <article key={r.id} className="offer"><Bargain trip={trip} req={r} offers={v.offers} me="driver" refresh={refresh} /></article>)}
      </section>
      {agreed.length > 0 && <section className="deal">
        <h2>Your riders</h2>
        <p className="hint">{cash(total)} to collect{trip.trip_cost ? ` towards a trip that costs you ${cash(trip.trip_cost)}` : ''}.</p>
        {agreed.map((r) => <article key={r.id} className="offer">
          <h3>{r.rider_name}, {r.seats} {r.seats === 1 ? 'seat' : 'seats'} at {cash(r.price)}</h3>
          {(trip.status === 'open' || r.boarded_at) && <CheckIn req={r} refresh={refresh} />}
          {v.extra[r.id]?.contact && <ContactLine c={v.extra[r.id].contact!} />}
          <Chat id={r.id} uid={uid} busy={busy} messages={v.extra[r.id]?.messages ?? []} onSay={(s) => act(async () => { await api.say(r.id, s); await refresh() })} />
        </article>)}
      </section>}
      <Problem>{error}</Problem>
      <div className="row">
        {trip.status === 'open' && agreed.some((r) => r.boarded_at) && <button className="btn red" disabled={busy} onClick={() => move('departed')}>Set off</button>}
        {trip.status === 'departed' && <button className="btn red" disabled={busy} onClick={() => move('completed')}>We have arrived</button>}
        {trip.status === 'open' && <SureButton sure="Cancel the trip" disabled={busy} onSure={() => move('cancelled')}>Cancel trip</SureButton>}
      </div>
    </>
  )
}
