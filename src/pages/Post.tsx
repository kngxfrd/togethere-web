import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PlaceInput } from '../components/PlaceInput'
import { TripMap } from '../components/TripMap'
import { Problem, Stepper } from '../components/ui'
import { api, cedis, evenSplit, km, useAction } from '../lib/data'
import type { Place } from '../lib/places'
import { useSession } from '../lib/session'

type Spot = { name: string; lat?: number; lng?: number }
const has = (s: Spot): s is Place => s.lat !== undefined && s.lng !== undefined
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16)

export default function Post() {
  const { profile } = useSession()
  const go = useNavigate()
  const { busy, error, act } = useAction()
  const [from, setFrom] = useState<Spot>({ name: '' })
  const [to, setTo] = useState<Spot>({ name: '' })
  const [end, setEnd] = useState<'from' | 'to'>('from')
  const [when, setWhen] = useState('')
  const [seats, setSeats] = useState(3)
  const [cost, setCost] = useState('')
  const [price, setPrice] = useState('')
  const [note, setNote] = useState('')

  if (!profile?.car || !profile.plate) return (
    <div className="page narrow empty"><h1>Tell riders what to look for</h1>
      <p>Add your car and number plate before you post a trip. Riders see the car straight away, and the plate once you agree on a price.</p>
      <Link className="btn red" to="/me">Add my car</Link></div>
  )

  const split = evenSplit({ trip_cost: Number(cost) || null, seats_total: seats })
  const distance = has(from) && has(to) ? km({ origin_lat: from.lat, origin_lng: from.lng, dest_lat: to.lat, dest_lng: to.lng }) : null
  const needsPin = !has(from) && from.name.trim() ? 'start' : !has(to) && to.name.trim() ? 'destination' : null

  const submit = () => act(async () => {
    if (!has(from) || !has(to)) throw new Error('Choose both places from the list, or tap the map to place their pins.')
    if (distance !== null && distance < 1) throw new Error('The start and destination are the same place.')
    const id = await api.post({
      p_origin: from.name, p_destination: to.name, p_origin_lat: from.lat, p_origin_lng: from.lng, p_dest_lat: to.lat, p_dest_lng: to.lng,
      p_departs_at: new Date(when).toISOString(), p_seats: seats, p_asking_price: Number(price), p_trip_cost: cost ? Number(cost) : null, p_note: note || null,
    })
    go(`/trips/${id}`)
  })

  return (
    <div className="find">
      <form className="find-list stack" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <h1>Post a trip</h1>
        <PlaceInput label="Leaving from" value={from} onChange={setFrom} onFocus={() => setEnd('from')} />
        <PlaceInput label="Going to" value={to} onChange={setTo} onFocus={() => setEnd('to')} />
        <p className="hint">{needsPin ? `Tap the map to place your ${needsPin}.` : 'Not on the list? Type the name, then tap the map to place it.'}
          {distance ? ` About ${distance} km in a straight line.` : ''}</p>
        <label>Leaving at<input required type="datetime-local" value={when} min={local(new Date(Date.now() + 11 * 6e4))} onChange={(e) => setWhen(e.target.value)} /></label>
        <div className="field"><span>Seats for riders</span><Stepper label="Seats for riders" value={seats} min={1} max={8} onChange={setSeats} /></div>
        <label>What the trip costs you, in cedis
          <input type="number" inputMode="decimal" min={1} max={50000} step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} />
          <small>Fuel and tolls. Optional. Riders see the even split, which helps you agree faster.</small></label>
        {split && <div className="split-note"><p>Shared between you and {seats} {seats === 1 ? 'rider' : 'riders'}, an even split is <b>{cedis(split)}</b> each.</p>
          <button type="button" className="btn quiet" onClick={() => setPrice(String(split))}>Ask {cedis(split)}</button></div>}
        <label>Your asking price per seat, in cedis
          <input required type="number" inputMode="decimal" min={1} max={10000} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
          <small>Riders can offer less. You decide what to accept.</small></label>
        <label>Anything riders should know<textarea rows={2} maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} placeholder="One small bag each. Stopping at Nkawkaw." /></label>
        <Problem>{error}</Problem>
        <button className="btn red wide" disabled={busy}>{busy ? 'Posting…' : 'Post trip'}</button>
      </form>
      <TripMap trips={[{ id: 0, label: 'Your trip', from: has(from) ? [from.lat, from.lng] : null, to: has(to) ? [to.lat, to.lng] : null }]}
        onTap={(lat, lng) => {
          const target = needsPin === 'start' ? 'from' : needsPin === 'destination' ? 'to' : end
          if (target === 'from') setFrom({ name: from.name || 'Pinned start', lat, lng })
          else setTo({ name: to.name || 'Pinned destination', lat, lng })
        }} />
    </div>
  )
}
