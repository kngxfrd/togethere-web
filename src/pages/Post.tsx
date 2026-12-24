import { useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Field, Flow, SeatPick, type Step } from '../components/Flow'
import { PlaceInput } from '../components/PlaceInput'
import { TripMap } from '../components/TripMap'
import { api, dayName, evenSplit, km, useAction } from '../lib/data'
import { CURRENCIES, guessCurrency, money, stepOf } from '../lib/money'
import { localCurrency, nameSpot, type Place } from '../lib/places'
import { CarField } from '../components/CarField'
import { carOk } from '../lib/car'
import { wanted } from '../lib/wanted'
import { useSession } from '../lib/session'

type Spot = { name: string; lat?: number; lng?: number; country?: string }
const has = (s: Spot): s is Place => s.lat !== undefined && s.lng !== undefined
const ymd = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d }
const WEEK = Array.from({ length: 7 }, (_, i) => i)

export default function Post() {
  const { profile, reload } = useSession()
  const go = useNavigate()
  const { busy, error, act, setError } = useAction()
  const [at, setAt] = useState(0)
  const [from, setFrom] = useState<Spot>(() => wanted().from) // the trip they typed on the way in
  const [to, setTo] = useState<Spot>(() => wanted().to)
  const [end, setEnd] = useState<'from' | 'to'>('from')
  const [day, setDay] = useState(ymd(inDays(1)))
  const [time, setTime] = useState('')
  const [seats, setSeats] = useState(3)
  const [cost, setCost] = useState('')
  const [asked, setAsked] = useState('')
  const [note, setNote] = useState('')
  const [chosen, setChosen] = useState<string | null>(null)
  const [noCar] = useState(!profile?.car || !profile.plate)
  const [car, setCar] = useState({ car: profile?.car ?? '', plate: profile?.plate ?? '' })
  const currency = chosen ?? localCurrency(from) ?? guessCurrency()

  const split = evenSplit({ trip_cost: Number(cost) || null, seats_total: seats })
  const price = asked || (split ? String(split) : '')
  const cash = (n: number) => money(n, currency)
  const distance = has(from) && has(to) ? km({ origin_lat: from.lat, origin_lng: from.lng, dest_lat: to.lat, dest_lng: to.lng }) : null
  const needsPin = !has(from) && from.name.trim() ? 'start' : !has(to) && to.name.trim() ? 'destination' : null
  const when = day && time ? new Date(`${day}T${time}`) : null
  const soon = when && when.getTime() < Date.now() + 10 * 6e4, late = when && when.getTime() > Date.now() + 60 * 864e5
  const base = split ?? (Number(price) || 0), low = base * 0.5, high = Math.max(base * 1.8, Number(price)), tick = stepOf(high)

  const submit = () => act(async () => {
    if (!has(from) || !has(to) || !when) throw new Error('Something is missing. Go back and check each step.')
    if (noCar && profile) { await api.saveProfile({ ...profile, car: car.car.trim(), plate: car.plate.trim().toUpperCase() }) }
    const id = await api.post({
      p_origin: from.name, p_destination: to.name, p_origin_lat: from.lat, p_origin_lng: from.lng, p_dest_lat: to.lat, p_dest_lng: to.lng,
      p_departs_at: when.toISOString(), p_seats: seats, p_currency: currency, p_asking_price: Number(price), p_trip_cost: cost ? Number(cost) : null, p_note: note.trim() || null,
    })
    if (noCar) await reload()
    go(`/trips/${id}`)
  })

  const steps: Step[] = [
    ...(noCar ? [{ key: 'car', title: 'What are you driving?', hint: 'Riders see the car straight away, and the plate once you agree on a price.', ok: carOk(car.car) && car.plate.trim().length > 1,
      body: <><CarField value={car.car} onChange={(c) => setCar({ ...car, car: c })} />
        <Field label="Number plate" maxLength={20} autoCapitalize="characters" value={car.plate} good={car.plate.trim().length > 3} onChange={(e) => setCar({ ...car, plate: e.target.value })} /></> }] : []),
    { key: 'route', title: 'Where are you going?', ok: distance !== null && distance >= 1,
      hint: needsPin ? `Pick a result, or tap the map to place your ${needsPin}.` : distance === null ? 'Search for an area or street, or tap the map.' : distance < 1 ? 'Your start and destination are the same place.' : `About ${distance} km in a straight line.`,
      body: <><PlaceInput label="Leaving from" value={from} onChange={setFrom} onFocus={() => setEnd('from')} other={to} locate /><PlaceInput label="Going to" value={to} onChange={setTo} onFocus={() => setEnd('to')} other={from} /></> },
    { key: 'when', title: 'When do you leave?', ok: !!when && !soon && !late, hint: soon ? 'That is too soon. Give riders at least 10 minutes.' : late ? 'Trips can be posted up to 60 days ahead.' : when ? `${dayName(when.toISOString())} at ${time}` : 'Pick a day, then a time.',
      body: <><div className="chips" role="group" aria-label="Day">{WEEK.map((n) => { const d = inDays(n); return <button key={n} type="button" aria-pressed={day === ymd(d)} onClick={() => setDay(ymd(d))}>{n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}</button> })}</div>
        <label>Another day<input type="date" value={day} min={ymd(new Date())} max={ymd(inDays(60))} onChange={(e) => setDay(e.target.value)} /></label>
        <div className="chips" role="group" aria-label="Common times">{['05:30', '06:30', '08:00', '12:00', '17:00'].map((t) => <button key={t} type="button" aria-pressed={time === t} onClick={() => setTime(t)}>{t}</button>)}</div>
        <label>Leaving at<input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label></> },
    { key: 'seats', title: `${seats} ${seats === 1 ? 'seat' : 'seats'} to share`, hint: 'Tap how many riders you can take. Leave your own seat out.', ok: true, body: <SeatPick value={seats} max={8} onChange={setSeats} /> },
    { key: 'cost', title: 'What does the trip cost you?', hint: 'Fuel and tolls. We use it to suggest a fair price, and riders see the split.', ok: !cost || Number(cost) > 0, next: cost ? 'Continue' : 'Skip',
      body: <><Field label="What the trip costs you" type="number" inputMode="decimal" min={0.1} max={50000000} step="0.01" value={cost} good={Number(cost) > 0} onChange={(e) => setCost(e.target.value)} />
        <label>Currency<select value={currency} onChange={(e) => setChosen(e.target.value)}>{CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}</select></label>
        {split && <div className="price-big" aria-live="polite"><b>{cash(split)}</b><span>each, split evenly between you and {seats} {seats === 1 ? 'rider' : 'riders'}</span></div>}</> },
    { key: 'price', title: 'Your price per seat', hint: 'Riders can offer less. You decide what to accept.', ok: Number(price) >= 0.1,
      body: <>{Number(price) > 0 && <div className="price-big" aria-live="polite"><b>{cash(Number(price))}</b><span>{cost ? `A full car brings ${cash(Number(price) * seats)} towards ${cash(Number(cost))}` : `A full car brings ${cash(Number(price) * seats)}`}</span>
          {split && <input className="slide" type="range" aria-label="Slide to set your price" min={Math.max(tick, Math.round(low / tick) * tick)} max={Math.ceil(high / tick) * tick} step={tick} value={Number(price)} style={{ '--fill-to': `${((Number(price) - low) / (high - low)) * 100}%` } as CSSProperties} onChange={(e) => setAsked(e.target.value)} />}</div>}
        <Field label="Your asking price" type="number" inputMode="decimal" min={0.1} max={10000000} step="0.01" value={price} good={Number(price) >= 0.1} onChange={(e) => setAsked(e.target.value)} />
        {split && Number(price) !== split && <button type="button" className="btn quiet" onClick={() => setAsked(String(split))}>Use the even split, {cash(split)}</button>}</> },
    { key: 'review', title: 'Ready to share?', ok: true,
      body: <><ul className="sum">
          {([['route', 'Route', `${from.name} to ${to.name}`], ['when', 'Leaving', when ? `${dayName(when.toISOString())} at ${time}` : ''], ['seats', 'Seats', String(seats)], ['price', 'Price', `${cash(Number(price) || 0)} a seat`]] as const).map(([k, t, v]) => <li key={k}><span><small>{t}</small><b>{v}</b></span><button type="button" aria-label={`Change ${t.toLowerCase()}`} onClick={() => setAt(steps.findIndex((s) => s.key === k))}>Change</button></li>)}
        </ul><label>Anything riders should know<textarea rows={2} maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} placeholder="One small bag each. Stopping once for food." /></label></> },
  ]

  return (
    <div className="find">
      <div className="find-list">
        <h1 className="sr">Post a ride</h1>
        <Flow steps={steps} at={at} onAt={(n) => { setError(null); setAt(n) }} onDone={() => void submit()} busy={busy} error={error} finish="Post ride" />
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
