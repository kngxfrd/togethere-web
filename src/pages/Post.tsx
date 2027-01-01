import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Field, Flow, SeatPick, type Step } from '../components/Flow'
import { Loader } from '../components/Loader'
import { PlaceInput } from '../components/PlaceInput'
import { TripMap } from '../components/TripMap'
import { Problem } from '../components/ui'
import { api, canEdit, clock, dayName, km, shortDay, useAction, usePoll, type SeatRequest, type Trip } from '../lib/data'
import { CURRENCIES, guessCurrency, money } from '../lib/money'
import { localCurrency, nameSpot, type Place } from '../lib/places'
import { CarField } from '../components/CarField'
import { useBack } from '../lib/back'
import { carOk } from '../lib/car'
import { wanted } from '../lib/wanted'
import { useSession } from '../lib/session'

type Spot = { name: string; lat?: number; lng?: number; country?: string }
const has = (s: Spot): s is Place => s.lat !== undefined && s.lng !== undefined
const ymd = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d }
const WEEK = Array.from({ length: 7 }, (_, i) => i)

const date = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')
const names = (all: string[]) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`)

/** A new trip (/post), one that was posted before (/post?again=12), or a change to one (/trips/12/edit). */
export default function PostPage() {
  const edit = Number(useParams().id) || 0
  const again = Number(useSearchParams()[0].get('again')) || 0
  return edit || again ? <Before key={`${edit}-${again}`} id={edit || again} editing={!!edit} /> : <Ask key="new" />
}

function Before({ id, editing }: { id: number; editing: boolean }) {
  const { uid } = useSession()
  const { data, error, loading, refresh } = usePoll(async () => {
    const trip = await api.trip(id)
    return { trip: trip?.driver_id === uid ? trip : null, reqs: trip && editing ? await api.requests(id) : [] }
  }, [id, uid], 10000)
  if (loading) return <Loader label="Opening the trip" />
  if (!data) return <div className="wait"><Problem>{error}</Problem><button className="btn" onClick={() => void refresh()}>Try again</button></div>
  if (!data.trip) return <div className="wait"><h1>This is not one of your trips</h1><Link className="btn" to="/mine">My trips</Link></div>
  if (editing && !canEdit(data.trip, data.reqs)) return (
    <div className="wait"><h1>This trip can’t be changed now</h1>
      <p>{data.reqs.some((r) => r.boarded_at) ? 'Someone is already in the car.' : 'It is over. You can post it again with a new time.'}</p>
      <Link className="btn" to={data.reqs.some((r) => r.boarded_at) ? `/trips/${id}` : `/post?again=${id}`}>{data.reqs.some((r) => r.boarded_at) ? 'Back to the trip' : 'Post it again'}</Link></div>
  )
  return <Ask trip={data.trip} reqs={data.reqs} editing={editing} />
}

const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
/** The day to suggest for a trip that is posted again: its own if that is still to come, or the next time the clock says the same. */
function nextDay(was: Date) {
  if (+was > Date.now() + 10 * 6e4) return was
  const today = new Date(); today.setHours(was.getHours(), was.getMinutes(), 0, 0)
  return +today > Date.now() + 10 * 6e4 ? today : inDays(1)
}

function Ask({ trip, reqs = [], editing = false }: { trip?: Trip; reqs?: SeatRequest[]; editing?: boolean }) {
  const { profile, reload } = useSession()
  const go = useNavigate()
  const { busy, error, act, setError } = useAction()
  const [noCar] = useState(!profile?.car || !profile.plate)
  const [was] = useState(trip) // as it was when this page opened
  const before = was && new Date(was.departs_at)
  // A trip that is filled in already opens on its summary, or on the time if that has gone.
  const [at, setAt] = useState(() => (was ? (noCar && !editing ? 1 : 0) + (+before! > Date.now() ? 4 : 1) : 0))
  const [from, setFrom] = useState<Spot>(() => (was ? { name: was.origin, lat: was.origin_lat, lng: was.origin_lng, country: '' } : wanted().from)) // or the trip they typed on the way in
  const [to, setTo] = useState<Spot>(() => (was ? { name: was.destination, lat: was.dest_lat, lng: was.dest_lng, country: '' } : wanted().to))
  const [end, setEnd] = useState<'from' | 'to'>('from')
  const [day, setDay] = useState(() => ymd(!before ? inDays(1) : editing ? before : nextDay(before)))
  const [time, setTime] = useState(before ? hm(before) : '')
  const [seats, setSeats] = useState(was?.seats_total ?? 3)
  const [price, setPrice] = useState(was ? String(was.price) : '')
  const [note, setNote] = useState(was?.note ?? '')
  const [chosen, setChosen] = useState<string | null>(was?.currency ?? null)
  const [car, setCar] = useState({ car: profile?.car ?? '', plate: profile?.plate ?? '' })
  const currency = chosen ?? localCurrency(from) ?? guessCurrency()

  const cash = (n: number) => money(n, currency)
  const distance = has(from) && has(to) ? km({ origin_lat: from.lat, origin_lng: from.lng, dest_lat: to.lat, dest_lng: to.lng }) : null
  const needsPin = !has(from) && from.name.trim() ? 'start' : !has(to) && to.name.trim() ? 'destination' : null
  const when = day && time ? new Date(`${day}T${time}`) : null
  const same = editing && !!when && Math.abs(+when - +before!) < 6e4 // the time it already had
  const soon = when && when.getTime() < Date.now() + (same ? 0 : 10 * 6e4), late = when && when.getTime() > Date.now() + 60 * 864e5
  const timeOk = !!when && !soon && !late, routeOk = distance !== null && distance >= 1
  const taken = editing ? trip!.seats_taken : 0
  const live = reqs.filter((r) => ['asked', 'accepted'].includes(r.status))

  // What riders are told. They keep the price they asked at, so that is not news to them.
  const rerouted = !!was && [from.name.trim(), to.name.trim(), from.lat, from.lng, to.lat, to.lng].join('|') !== [was.origin, was.destination, was.origin_lat, was.origin_lng, was.dest_lat, was.dest_lng].join('|')
  const renoted = !!was && note.trim() !== (was.note ?? '')
  const news = editing && when && (!same || rerouted || renoted) ? ['Hi, I have changed the trip.',
    !same && (day === ymd(before!) ? `We now leave at ${time} instead of ${clock(was!.departs_at)} on ${date(when)}.` : `We now leave on ${date(when)} at ${time}, not ${date(before!)} at ${clock(was!.departs_at)}.`), rerouted && `It now goes from ${from.name.trim()} to ${to.name.trim()}.`,
    renoted && (note.trim() ? `Please note: ${note.trim()}` : 'My earlier note no longer applies.'), (!same || rerouted) && 'Does it still work for you?'].filter(Boolean).join(' ') : ''
  const leave = useBack(was ? `/trips/${was.id}` : '/find')

  const submit = () => act(async () => {
    if (!has(from) || !has(to) || !when) throw new Error('Something is missing. Go back and check each step.')
    if (noCar && profile && !editing) { await api.saveProfile({ ...profile, car: car.car.trim(), plate: car.plate.trim().toUpperCase() }) }
    const all = {
      p_origin: from.name, p_destination: to.name, p_origin_lat: from.lat, p_origin_lng: from.lng, p_dest_lat: to.lat, p_dest_lng: to.lng,
      p_departs_at: same ? was!.departs_at : when.toISOString(), p_seats: seats, p_currency: currency, p_price: Number(price), p_note: note.trim() || null,
    }
    if (editing) {
      if (news || seats !== was!.seats_total || Number(price) !== Number(was!.price) || currency !== was!.currency) await api.edit({ ...all, p_trip: was!.id, p_news: news || null })
      return leave() // the trip page is where this was opened from
    }
    const id = await api.post(all)
    if (noCar) await reload()
    go(`/trips/${id}`, { replace: true, state: { posted: true } }) // going back leads to their trips, not to a finished form
  })

  const steps: Step[] = [
    ...(noCar && !editing ? [{ key: 'car', title: 'What are you driving?', hint: 'Riders see the car straight away, and the plate once you say yes to them.', ok: carOk(car.car) && car.plate.trim().length > 1,
      body: <><CarField value={car.car} onChange={(c) => setCar({ ...car, car: c })} />
        <Field label="Number plate" maxLength={20} autoCapitalize="characters" value={car.plate} good={car.plate.trim().length > 3} onChange={(e) => setCar({ ...car, plate: e.target.value })} /></> }] : []),
    { key: 'route', title: 'Where are you going?', ok: routeOk,
      hint: needsPin ? `Pick a result, or tap the map to place your ${needsPin}.` : distance === null ? 'Search for an area or street, or tap the map.' : distance < 1 ? 'Your start and destination are the same place.' : `About ${distance} km in a straight line.`,
      body: <><PlaceInput label="Leaving from" value={from} onChange={setFrom} onFocus={() => setEnd('from')} other={to} locate /><PlaceInput label="Going to" value={to} onChange={setTo} onFocus={() => setEnd('to')} other={from} /></> },
    { key: 'when', title: was && !editing ? 'When do you leave this time?' : 'When do you leave?', ok: timeOk, hint: soon && same ? 'That time has passed. Pick a new one.' : soon ? 'That is too soon. Give riders at least 10 minutes.' : late ? 'Trips can be posted up to 60 days ahead.' : when ? `${dayName(when.toISOString())} at ${time}` : 'Pick a day, then a time.',
      body: <><div className="chips" role="group" aria-label="Day">{WEEK.map((n) => { const d = inDays(n); return <button key={n} type="button" aria-pressed={day === ymd(d)} onClick={() => setDay(ymd(d))}>{n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}</button> })}</div>
        <label>Another day<input type="date" value={day} min={ymd(new Date())} max={ymd(inDays(60))} onChange={(e) => setDay(e.target.value)} /></label>
        <div className="chips" role="group" aria-label="Common times">{['05:30', '06:30', '08:00', '12:00', '17:00'].map((t) => <button key={t} type="button" aria-pressed={time === t} onClick={() => setTime(t)}>{t}</button>)}</div>
        <label>Leaving at<input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label></> },
    { key: 'seats', title: `${seats} ${seats === 1 ? 'seat' : 'seats'} to share`, hint: taken ? `${taken} ${taken === 1 ? 'is' : 'are'} already taken, so you cannot go below ${taken}.` : 'Tap how many riders you can take. Leave your own seat out.', ok: seats >= taken, body: <SeatPick value={seats} min={taken || 1} max={8} onChange={setSeats} /> },
    { key: 'price', title: 'Your price per seat', hint: live.length ? `${names(live.map((r) => r.rider_name.split(' ')[0]!))} ${live.length === 1 ? 'keeps' : 'keep'} the price they asked at. New riders pay this one.` : 'Riders pay this price. Keep it fair, and more of them will come along.', ok: Number(price) >= 0.1,
      body: <>{Number(price) > 0 && <div className="price-big" aria-live="polite"><b>{cash(Number(price))}</b><span>{seats === 1 ? 'for the one seat' : `a seat. A full car brings ${cash(Number(price) * seats)}`}</span></div>}
        <Field label="Price per seat" type="number" inputMode="decimal" min={0.1} max={10000000} step="0.01" value={price} good={Number(price) >= 0.1} onChange={(e) => setPrice(e.target.value)} />
        {!live.length && <label>Currency<select value={currency} onChange={(e) => setChosen(e.target.value)}>{CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}</select></label>}</> },
    { key: 'review', title: editing ? 'Change your trip' : was ? 'Post it again?' : 'Ready to share?', hint: editing ? 'Tap what you want to change, then save.' : was ? 'The same trip as before. Change anything you like.' : undefined,
      ok: routeOk && timeOk && seats >= taken && Number(price) >= 0.1 && (!noCar || editing || (carOk(car.car) && car.plate.trim().length > 1)),
      body: <><ul className="sum">
          {([...(was && noCar && !editing ? [['car', 'Car', car.car || 'Add your car']] as const : []), ['route', 'Route', `${from.name} to ${to.name}`], ['when', 'Leaving', when && timeOk ? `${was ? shortDay(when.toISOString()) : dayName(when.toISOString())} at ${time}` : 'Pick a new time'], ['seats', 'Seats', String(seats)], ['price', 'Price', `${cash(Number(price) || 0)} a seat`]] as const).map(([k, t, v]) => <li key={k}><span><small>{t}</small><b>{v}</b></span><button type="button" aria-label={`Change ${t.toLowerCase()}`} onClick={() => setAt(steps.findIndex((s) => s.key === k))}>Change</button></li>)}
        </ul><label>Anything riders should know<textarea rows={2} maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} placeholder="One small bag each. We can meet at the main gate." /></label>
        {news && live.length > 0 && <div className="tell" role="status"><b>{names(live.map((r) => r.rider_name.split(' ')[0]!))} will get this in your chat</b><p>{news}</p></div>}</> },
  ]

  return (
    <div className="find">
      <div className="find-list">
        <h1 className="sr">{editing ? 'Change your trip' : was ? 'Post your trip again' : 'Post a ride'}</h1>
        <Flow steps={steps} at={at} onAt={(n) => { setError(null); setAt(n) }} onDone={() => void submit()} busy={busy} error={error} finish={editing ? 'Save changes' : 'Post ride'}
          hub={was ? steps.length - 1 : undefined} onLeave={was ? leave : undefined} />
      </div>
      <TripMap trips={[{ id: 0, label: 'Your trip', from: has(from) ? [from.lat, from.lng] : null, to: has(to) ? [to.lat, to.lng] : null }]}
        onTap={(lat, lng) => {
          if (steps[at].key !== 'route') return
          const target = needsPin === 'start' ? 'from' : needsPin === 'destination' ? 'to' : end
          const [old, set, fallback] = target === 'from' ? [from, setFrom, 'Pinned start'] as const : [to, setTo, 'Pinned destination'] as const
          // Keep a name you typed yourself; otherwise ask what this spot is called.
          if (old.name.trim() && !has(old)) return set({ name: old.name, lat, lng, country: '' })
          set({ name: fallback, lat, lng, country: '' })
          void nameSpot(lat, lng, fallback).then((p) => set((now) => (now.lat === lat && now.lng === lng ? p : now)))
        }} />
    </div>
  )
}
