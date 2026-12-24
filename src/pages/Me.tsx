import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Problem } from '../components/ui'
import { api, useAction } from '../lib/data'
import { useSession } from '../lib/session'

export function Me() {
  const { uid, profile, reload, signOut } = useSession()
  const [f, setF] = useState({ full_name: profile?.full_name ?? '', phone: profile?.phone ?? '', car: profile?.car ?? '', plate: profile?.plate ?? '' })
  const [saved, setSaved] = useState(false)
  const { busy, error, act } = useAction()
  const go = useNavigate()
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setSaved(false); setF({ ...f, [k]: e.target.value }) }
  return (
    <div className="page narrow">
      <h1>Me</h1>
      <form className="stack" onSubmit={(e) => {
        e.preventDefault()
        void act(async () => {
          await api.saveProfile({ id: uid!, full_name: f.full_name.trim(), phone: f.phone.trim(), car: f.car.trim() || null, plate: f.plate.trim().toUpperCase() || null })
          await reload()
        }).then(setSaved)
      }}>
        <label>Your name<input required minLength={2} maxLength={80} value={f.full_name} onChange={set('full_name')} autoComplete="name" /></label>
        <label>Phone number<input required type="tel" pattern="\+?[0-9 ]{7,20}" title="Digits only, such as 024 123 4567" value={f.phone} onChange={set('phone')} autoComplete="tel" />
          <small>Shared only with people you agree a trip with.</small></label>
        <h2>Your car</h2>
        <p className="hint">Only needed if you want to post trips. Riders see the car on the trip, and the plate once you agree.</p>
        <label>Colour and model<input maxLength={60} value={f.car} onChange={set('car')} placeholder="Blue Toyota Vitz" /></label>
        <label>Number plate<input maxLength={20} value={f.plate} onChange={set('plate')} placeholder="GT 1234-26" /></label>
        <Problem>{error}</Problem>
        <div className="row"><button className="btn red" disabled={busy}>Save</button>{saved && <span role="status" className="ok">Saved</span>}</div>
      </form>
      <hr />
      <button className="btn quiet" onClick={() => void signOut().then(() => go('/'))}>Sign out</button>
    </div>
  )
}
