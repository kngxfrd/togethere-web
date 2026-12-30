import { useState, type InputHTMLAttributes } from 'react'
import { useNavigate } from 'react-router-dom'
import { Field } from '../components/Flow'
import { Car } from '../components/Car'
import { CarField } from '../components/CarField'
import { PhoneField } from '../components/PhoneField'
import { carOk } from '../lib/car'
import { Problem } from '../components/ui'
import { Install } from '../lib/install'
import { api, useAction, type Profile } from '../lib/data'
import { newTel, readTel, telOk, telText, type Tel } from '../lib/dial'
import { useSession } from '../lib/session'

/** Shows a detail; press it to change it, right where it is. */
function Row({ label, value, empty, check, help, save, ...input }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value'> & {
  label: string; value: string; empty: string; check: (v: string) => boolean; help?: string; save: (v: string) => Promise<unknown>
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const { busy, error, act, setError } = useAction()
  if (draft === null) return <li><button type="button" className="row-show" onClick={() => setDraft(value)}><span><small>{label}</small><b>{value || empty}</b></span><i>{value ? 'Edit' : 'Add'}</i></button></li>
  return (
    <li><form className="row-edit" onSubmit={(e) => { e.preventDefault(); if (check(draft)) void act(() => save(draft.trim())).then((ok) => { if (ok) setDraft(null) }) }}>
      <Field {...input} autoFocus label={label} value={draft} good={check(draft)} help={help} onChange={(e) => { setError(null); setDraft(e.target.value) }} onKeyDown={(e) => { if (e.key === 'Escape') setDraft(null) }} />
      <Problem>{error}</Problem>
      <div className="row"><button className="btn" disabled={busy || !check(draft)}>{busy ? 'Saving…' : 'Save'}</button><button type="button" className="btn quiet" onClick={() => setDraft(null)}>Cancel</button></div>
    </form></li>
  )
}

function CarRow({ value, save }: { value: string; save: (v: string) => Promise<unknown> }) {
  const [draft, setDraft] = useState<string | null>(null)
  const { busy, error, act } = useAction()
  if (draft === null) return <li><button type="button" className="row-show" onClick={() => setDraft(value)}><span><small>Colour and model</small><b>{value || 'Not added yet'}</b></span><i>{value ? 'Edit' : 'Add'}</i></button></li>
  return (
    <li><form className="row-edit" onSubmit={(e) => { e.preventDefault(); void act(() => save(draft)).then((ok) => { if (ok) setDraft(null) }) }}>
      <CarField value={draft} onChange={setDraft} /><Problem>{error}</Problem>
      <div className="row"><button className="btn" disabled={busy || !carOk(draft)}>{busy ? 'Saving…' : 'Save'}</button><button type="button" className="btn quiet" onClick={() => setDraft(null)}>Cancel</button></div>
    </form></li>
  )
}

function PhoneRow({ value, save }: { value: string; save: (v: string) => Promise<unknown> }) {
  const [draft, setDraft] = useState<Tel | null>(null)
  const { busy, error, act, setError } = useAction()
  if (!draft) return <li><button type="button" className="row-show" onClick={() => setDraft(readTel(value, newTel().country))}><span><small>Phone number</small><b>{value}</b></span><i>Edit</i></button></li>
  return (
    <li><form className="row-edit" onSubmit={(e) => { e.preventDefault(); if (telOk(draft)) void act(() => save(telText(draft))).then((ok) => { if (ok) setDraft(null) }) }}>
      <PhoneField autoFocus value={draft} onChange={(t) => { setError(null); setDraft(t) }} />
      <Problem>{error}</Problem><p className="fx-help">Shared only with people you ride with.</p>
      <div className="row"><button className="btn" disabled={busy || !telOk(draft)}>{busy ? 'Saving…' : 'Save'}</button><button type="button" className="btn quiet" onClick={() => setDraft(null)}>Cancel</button></div>
    </form></li>
  )
}

export function Me() {
  const { uid, profile, reload, signOut } = useSession()
  const [said, setSaid] = useState('')
  const { busy, error, act } = useAction()
  const go = useNavigate()
  const p: Profile = profile ?? { id: uid!, full_name: '', phone: '', role: 'commuter', car: null, plate: null }
  // Signed in without a profile yet (a sign-up that was cut short): both are needed at once.
  const [fresh, setFresh] = useState({ full_name: '' })
  const [tel, setTel] = useState<Tel>(newTel)
  const nameOk = (v: string) => v.trim().length > 1
  const save = async (change: Partial<Profile>) => { await api.saveProfile({ ...p, ...change }); await reload(); setSaid('Saved') }
  if (!profile) return (
    <div className="page narrow"><h1>Nearly there</h1>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); void act(() => save({ full_name: fresh.full_name.trim(), phone: telText(tel) })) }}>
        <Field label="Your name" autoComplete="name" value={fresh.full_name} good={nameOk(fresh.full_name)} onChange={(e) => setFresh({ full_name: e.target.value })} />
        <PhoneField value={tel} onChange={setTel} />
        <Problem>{error}</Problem><button className="btn wide" disabled={busy || !nameOk(fresh.full_name) || !telOk(tel)}>Save</button>
      </form></div>
  )
  return (
    <div className="page narrow">
      <h1>Me</h1>
      <div className="id-card"><i aria-hidden="true">{p.full_name.charAt(0).toUpperCase()}</i><div><b>{p.full_name}</b><span>{p.car ?? 'Riding with others'}</span></div>{p.plate && <span className="plate small">{p.plate}</span>}</div>
      {p.car && <div className="id-car"><Car car={p.car} /></div>}
      <section><h2>About you</h2>
        <ul className="rows">
          <Row label="Your name" value={p.full_name} empty="" maxLength={80} autoComplete="name" check={nameOk} save={(v) => save({ full_name: v })} />
          <PhoneRow value={p.phone} save={(v) => save({ phone: v })} />
        </ul>
        <div className="chips" role="group" aria-label="I mostly">{([['commuter', 'I mostly need rides'], ['driver', 'I mostly drive']] as const).map(([v, t]) => <button key={v} type="button" aria-pressed={p.role === v} disabled={busy} onClick={() => void act(() => save({ role: v }))}>{t}</button>)}</div>
      </section>
      <section><h2>Your car</h2>
        <p className="hint">Riders see the car on your trips, and the plate once you say yes to them.</p>
        <ul className="rows">
          <CarRow value={p.car ?? ''} save={(v) => save({ car: v })} />
          <Row label="Number plate" value={p.plate ?? ''} empty="Not added yet" maxLength={20} autoCapitalize="characters" check={(v) => v.trim().length > 1} save={(v) => save({ plate: v.toUpperCase() })} />
        </ul></section>
      <Problem>{error}</Problem>
      <p role="status" className="ok">{said}</p>
      <section className="safety"><h2>Stay safe</h2>
        <ul><li>Meet in a public place and match the number plate before you get in.</li><li>Open your trip and press “Share this trip” so someone you trust knows the plan.</li><li>Only read out your code once you are at the car.</li><li>Chat before you travel, and stop if something feels wrong.</li><li>Your phone number is hidden until a ride is confirmed, and again once the trip ends.</li></ul></section>
      <div><button type="button" className="btn quiet" onClick={() => go(p.role === 'driver' ? '/post' : '/find', { state: { tour: true } })}>Take the tour again</button></div>
      <Install />
      <hr />
      <button className="btn quiet" onClick={() => void signOut().then(() => go('/'))}>Sign out</button>
    </div>
  )
}
