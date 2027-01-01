import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, MessageCircle, Pencil, Phone, RotateCw, Share2 } from 'lucide-react'
import { money } from '../lib/money'
import { Car } from '../components/Car'
import '../components/car.css'
import { Loader } from '../components/Loader'
import { CodeBoxes } from '../components/Flow'
import { TripMap } from '../components/TripMap'
import { preview } from '../components/Thread'
import '../components/thread.css'
import { Problem, Seats, Stepper, SureButton } from '../components/ui'
import { api, canEdit, clock, dayName, missed, useAction, usePoll, type ChatRow, type Contact, type SeatRequest, type Trip } from '../lib/data'
import { useBack } from '../lib/back'
import { useSession } from '../lib/session'

type Extra = { contact: Contact | null; chat?: ChatRow; code: string | null }
type View = { trip: Trip | null; requests: SeatRequest[]; extra: Record<number, Extra> }

async function load(id: number, uid: string): Promise<View> {
  const trip = await api.trip(id)
  if (!trip) return { trip: null, requests: [], extra: {} }
  const [requests, chats] = await Promise.all([api.requests(id), api.chats()])
  const live = requests.filter((r) => ['asked', 'accepted'].includes(r.status) || r.rider_id === uid)
  const extra = Object.fromEntries(await Promise.all(live.map(async (r) => {
    const [contact, code] = await Promise.all([
      r.status === 'accepted' ? api.contact(r.id) : null,
      r.status === 'accepted' && r.rider_id === uid ? api.code(r.id) : null,
    ])
    return [r.id, { contact, code, chat: chats.find((c) => c.request_id === r.id) }] as const
  })))
  return { trip, requests, extra }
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
  const { uid } = useSession()
  const { data, error, loading, refresh } = usePoll(() => load(id, uid!), [id, uid], 4000)
  const back = useBack(data?.trip?.driver_id === uid || data?.requests.length ? '/mine' : '/find')
  if (loading) return <Loader label="Opening the trip" />
  if (!data) return <div className="wait"><Problem>{error}</Problem><button className="btn" onClick={() => void refresh()}>Try again</button></div>
  if (!data.trip) return <div className="wait"><h1>This trip is not available</h1><p>It has left, been cancelled, or never existed.</p><Link className="btn" to="/find">Find another ride</Link></div>
  const { trip } = data
  const going = data.requests.find((r) => r.status === 'accepted' && (r.rider_id === uid || trip.driver_id === uid))
  const isDriver = trip.driver_id === uid
  const mine = data.requests.filter((r) => r.rider_id === uid).at(-1)
  const share = going && ['open', 'departed'].includes(trip.status) ? <ShareTrip trip={trip} driving={isDriver} plate={isDriver ? null : data.extra[going.id]?.contact?.plate} /> : null
  return (
    <div className="page trip">
      <button type="button" className="flow-back trip-back" aria-label="Back" onClick={back}><ArrowLeft aria-hidden size={22} /></button>
      <header className="placard">
        <p>{dayName(trip.departs_at)} at {clock(trip.departs_at)}</p>
        <h1>{trip.destination}</h1>
        <p>from {trip.origin}</p>
        <div className="placard-car"><Car car={trip.car} /></div>
        <div className="placard-foot">
          <span><b>{isDriver ? 'You' : trip.driver_name}</b> in a {trip.car}{isDriver && `, ${money(trip.price, trip.currency)} a seat`}</span>
          <span><Seats total={trip.seats_total} taken={trip.seats_taken} /> {trip.seats_total - trip.seats_taken} free</span>
        </div>
      </header>
      <Problem>{error}</Problem>
      {trip.note && <p className="note">{trip.note}</p>}
      {isDriver ? <DriverSide v={data} refresh={refresh} share={share} /> : <RiderSide v={data} req={mine} refresh={refresh} />}
      {!isDriver && share}
      <TripMap trips={[{ id: trip.id, label: `${trip.origin} to ${trip.destination}`, from: [trip.origin_lat, trip.origin_lng], to: [trip.dest_lat, trip.dest_lng] }]} />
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

/** The door to the full chat, with the last thing said on it. */
function ToChat({ id, name, chat }: { id: number; name: string; chat?: ChatRow }) {
  const first = name.split(' ')[0]
  return (
    <Link className="to-chat" to={`/chats/${id}`} aria-label={`Message ${first}`}>
      <i className="face" aria-hidden="true">{name.charAt(0).toUpperCase()}</i>
      <span><b>{first}</b><span>{chat?.last_id ? `${chat.last_mine ? 'You: ' : ''}${preview(chat.last_body!, chat.last_photo!)}` : 'Say hello and pick a meeting point.'}</span></span>
      <em>{chat?.unread ? `${chat.unread} new` : 'Message'}</em>
    </Link>
  )
}

const HELLO = ['Hi, is there still room?', 'Where would be a good place to meet?', 'Can I bring one bag?', 'Do you often drive this way?']

function RiderSide({ v, req, refresh }: { v: View; req?: SeatRequest; refresh: () => Promise<void> }) {
  const trip = v.trip!
  const cash = (n: number) => money(n, trip.currency)
  const { busy, error, act } = useAction()
  const [seats, setSeats] = useState(1)
  const [hello, setHello] = useState('')
  const free = trip.seats_total - trip.seats_taken
  const open = trip.status === 'open' && new Date(trip.departs_at) > new Date()
  const extra = req ? v.extra[req.id] : undefined
  const driver = trip.driver_name.split(' ')[0]
  const want = Math.min(seats, free)

  if (!req || req.status === 'declined' || req.status === 'withdrawn') return (
    <section className="deal stack">
      {req && <p className="turn-line">{req.status === 'withdrawn' ? 'You took back your request.' : trip.status === 'cancelled' ? 'The driver cancelled this trip.' : `${driver} can’t take you this time.`}</p>}
      {open && free > 0 ? <>
        <p className="seat-price"><b>{cash(trip.price * want)}</b><span>{want === 1 ? 'a seat, set by the driver' : `for ${want} seats, ${cash(trip.price)} each`}</span></p>
        <label>Say hello to {driver}<textarea rows={2} maxLength={1000} value={hello} onChange={(e) => setHello(e.target.value)} placeholder="Tell them who you are and where you could meet." /></label>
        {!hello && <div className="ideas" role="group" aria-label="Ideas">{HELLO.map((i) => <button key={i} type="button" onClick={() => setHello(i)}>{i}</button>)}</div>}
        <div className="row">
          <span className="field inline"><span>Seats</span><Stepper label="Seats you need" value={want} min={1} max={free} onChange={setSeats} /></span>
          <button className="btn" disabled={busy} onClick={() => void act(async () => { await api.ask(trip, want, hello); await refresh() })}>Ask for {want === 1 ? 'a seat' : `${want} seats`}</button>
        </div>
        <p className="hint">Asking opens a chat with {driver}. Nothing is booked until they say yes.</p>
        <Problem>{error}</Problem>
      </> : !req && <p className="turn-line">{free === 0 && open ? 'This car is full.' : 'This trip is no longer taking riders.'}</p>}
    </section>
  )

  const inCar = req.status === 'accepted'
  if (missed(trip)) return <section className="deal stack"><p className="big-line">This trip did not leave.</p>{extra && <ToChat id={req.id} name={trip.driver_name} chat={extra.chat} />}</section>
  return (
    <section className="deal stack">
      {!inCar ? <p className="big-line">{trip.status === 'open' ? `Waiting for ${driver} to say yes.` : 'This trip has closed.'}</p>
        : trip.status === 'completed' ? <p className="big-line">You made it to {trip.destination}. Pay {driver} {cash(req.price * req.seats)} if you have not already.</p>
        : trip.status === 'departed' ? <p className="big-line">{req.boarded_at ? `On the road to ${trip.destination}.` : 'The driver set off without checking you in. Call them if that is wrong.'}</p>
        : req.boarded_at ? <p className="big-line">You are checked in. The driver sets off when everyone is ready.</p>
        : <p className="big-line">You have {req.seats === 1 ? 'a seat' : `${req.seats} seats`} with {driver}.</p>}
      {inCar && trip.status === 'open' && !req.boarded_at && extra?.code && <div className="code">
        <div><h3>Your boarding code</h3><p>Check the plate matches, get in, then read this to the driver.</p></div>
        <span className="plate" aria-label={`Code ${extra.code.split('').join(' ')}`}>{extra.code}</span></div>}
      {extra?.contact && <ContactLine c={extra.contact} />}
      {extra && <ToChat id={req.id} name={trip.driver_name} chat={extra.chat} />}
      <p className="hint">{cash(req.price * req.seats)} for {req.seats === 1 ? 'your seat' : `${req.seats} seats`}, paid to {driver} directly.</p>
      {trip.status === 'open' && !req.boarded_at &&
        <div><SureButton sure={inCar ? 'Give up my seat' : 'Take it back'} disabled={busy} onSure={() => void act(async () => { await api.leave(req.id); await refresh() })}>{inCar ? 'I can’t make it' : 'Take back my request'}</SureButton></div>}
      <Problem>{error}</Problem>
    </section>
  )
}

function CheckIn({ req, refresh }: { req: SeatRequest; refresh: () => Promise<void> }) {
  const [code, setCode] = useState('')
  const { busy, error, act, setError } = useAction()
  const check = (value: string) => void act(async () => {
    if (!(await api.board(req.id, value))) { setCode(''); throw new Error('That code is not right. Ask your rider to read it again.') }
    await refresh()
  })
  return (
    <div className="checkin">
      <CodeBoxes label={`${req.rider_name.split(' ')[0]}’s code`} value={code} wrong={!!error && !code} onChange={(v) => { if (v) setError(null); setCode(v) }} onFull={check} />
      <p className="hint" role="status">{busy ? 'Checking…' : 'They read it out when they get in.'}</p>
      <Problem>{error}</Problem>
    </div>
  )
}

/** One person on the driver's list: who they are, the last thing they said, and what to do next. */
function Person({ req, chat, note, children }: { req: SeatRequest; chat?: ChatRow; note?: ReactNode; children?: ReactNode }) {
  const first = req.rider_name.split(' ')[0]
  return (
    <div className="person">
      <Link className="person-who" to={`/chats/${req.id}`} aria-label={`Message ${first}`}>
        <i className="face" aria-hidden="true">{first.charAt(0).toUpperCase()}</i>
        <span><b>{req.rider_name}{req.seats > 1 && <small>{req.seats} seats</small>}</b>
          <span>{note ?? (chat?.last_id ? `${chat.last_mine ? 'You: ' : ''}${preview(chat.last_body!, chat.last_photo!)}` : 'No messages yet')}</span></span>
      </Link>
      <span className="person-do">
        <Link className="ic" to={`/chats/${req.id}`} aria-hidden="true" tabIndex={-1}><MessageCircle />{!!chat?.unread && <em>{chat.unread}</em>}</Link>
        {children}
      </span>
    </div>
  )
}

function DriverSide({ v, refresh, share }: { v: View; refresh: () => Promise<void>; share: ReactNode }) {
  const trip = v.trip!
  const { busy, error, act } = useAction()
  const [checking, setChecking] = useState<number | null>(null)
  const riders = v.requests.filter((r) => r.status === 'accepted')
  const gone = missed(trip), past = new Date(trip.departs_at) <= new Date()
  const asking = past ? [] : v.requests.filter((r) => r.status === 'asked')
  const free = trip.seats_total - trip.seats_taken
  const total = riders.reduce((n, r) => n + r.price * r.seats, 0)
  const open = trip.status === 'open' && !gone, aboard = riders.filter((r) => r.boarded_at).length
  const move = (to: 'departed' | 'completed' | 'cancelled') => void act(async () => { await api.move(trip.id, to); await refresh() })
  const answer = (id: number, yes: boolean) => void act(async () => { await api.answer(id, yes); await refresh() })
  return (
    <>
      {asking.length > 0 && <section className="deal">
        <h2>{asking.length === 1 ? 'Someone wants to join' : `${asking.length} people want to join`}</h2>
        <ul className="people">{asking.map((r) => <li key={r.id} className="asker">
          <Person req={r} chat={v.extra[r.id]?.chat} />
          <div className="row"><button className="btn" disabled={busy || r.seats > free} onClick={() => answer(r.id, true)}>Say yes</button>
            <SureButton sure="Decline" disabled={busy} onSure={() => answer(r.id, false)}>Not this time</SureButton></div>
          {r.seats > free && <p className="hint">{free === 0 ? 'Your car is full.' : `Only ${free} ${free === 1 ? 'seat is' : 'seats are'} left.`}</p>}
        </li>)}</ul>
      </section>}

      {(riders.length > 0 || !asking.length) && <section className="deal">
        <h2>{trip.status === 'departed' ? 'On the road' : trip.status === 'completed' ? 'Trip finished' : trip.status === 'cancelled' ? 'Trip cancelled' : gone ? 'This trip did not leave' : riders.length ? 'Riding with you' : 'Your car'}</h2>
        {(gone || trip.status === 'cancelled') && <p>{gone ? 'Its time has passed, so riders no longer see it.' : 'Riders no longer see it.'} You can change it and post it again.</p>}
        {(riders.length > 0 || open) && <ul className="people">
          {riders.map((r) => {
            const extra = v.extra[r.id], first = r.rider_name.split(' ')[0]
            return <li key={r.id}>
              <Person req={r} chat={extra?.chat} note={r.boarded_at ? <span className="in"><Check aria-hidden />Checked in</span> : undefined}>
                {extra?.contact && <a className="ic" href={`tel:${extra.contact.phone.replace(/ /g, '')}`} aria-label={`Call ${first}`} title={extra.contact.phone}><Phone aria-hidden /></a>}
                {open && !r.boarded_at && <button type="button" className="btn quiet" aria-expanded={checking === r.id} aria-label={`Check in ${first}`} onClick={() => setChecking(checking === r.id ? null : r.id)}>Check in</button>}
              </Person>
              {open && !r.boarded_at && checking === r.id && <CheckIn req={r} refresh={refresh} />}
            </li>
          })}
          {open && !past && free > 0 && <li className="vacant"><i aria-hidden="true">{free}</i><span><b>{free === 1 ? 'seat still free' : 'seats still free'}</b><span>{riders.length ? 'Others can still ask.' : 'We’ll show people here as soon as they ask.'}</span></span></li>}
        </ul>}
        {riders.length > 0 && ['departed', 'completed'].includes(trip.status) && <p className="hint">{money(total, trip.currency)} from your riders, paid to you directly.</p>}
      </section>}
      <Problem>{error}</Problem>
      <div className="row">
        {open && aboard > 0 && <button className="btn red" disabled={busy} onClick={() => move('departed')}>Set off</button>}
        {trip.status === 'departed' && <button className="btn red" disabled={busy} onClick={() => move('completed')}>We have arrived</button>}
        {share}
        {canEdit(trip, v.requests) && <Link className="btn quiet" to={`/trips/${trip.id}/edit`}><Pencil aria-hidden size={17} />Edit trip</Link>}
        {(gone || ['cancelled', 'completed'].includes(trip.status)) && <Link className="btn" to={`/post?again=${trip.id}`}><RotateCw aria-hidden size={17} />Post it again</Link>}
        {(open || (gone && riders.length > 0)) && <SureButton sure="Cancel the trip" disabled={busy} onSure={() => move('cancelled')}>Cancel trip</SureButton>}
      </div>
    </>
  )
}
