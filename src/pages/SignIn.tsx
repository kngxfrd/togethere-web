import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { Field, Flow, Meet, Pair, type Step } from '../components/Flow'
import { CarField } from '../components/CarField'
import { loadFlags } from '../components/Flag'
import { PhoneField } from '../components/PhoneField'
import { carOk } from '../lib/car'
import { Loader } from '../components/Loader'
import { Logo, Mark } from '../components/Logo'
import { backend, explain } from '../lib/backend'
import { api, useAction, type Role } from '../lib/data'
import { newTel, telOk, telText, type Tel } from '../lib/dial'
import { useSession } from '../lib/session'

const mailOk = (s: string) => /^\S+@\S+\.\S{2,}$/.test(s.trim())
const rest = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function SignIn() {
  const from = (useLocation().state as { from?: string } | null)?.from
  const [params] = useSearchParams()
  const [mode, setMode] = useState<'new' | 'in' | null>(params.get('new') === '1' ? 'new' : 'in')
  const [at, setAt] = useState(0)
  const [f, setF] = useState({ name: '', email: '', password: '', car: '', plate: '' })
  const [tel, setTel] = useState<Tel>(newTel)
  const [role, setRole] = useState<Role | null>(null)
  const [see, setSee] = useState(false)
  const [taken, setTaken] = useState(false)
  const [hello, setHello] = useState('')
  const [done, setDone] = useState(false)
  const { uid, loading, reload, startOver, profile, away, known } = useSession()
  const { busy, error, act, setError } = useAction()
  const sheet = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = sheet.current; if (!d) return; if (mode && !d.open) d.showModal(); if (!mode && d.open) d.close() }, [mode, loading])

  const joined = mode === 'new'
  useEffect(() => { if (joined) void loadFlags() }, [joined]) // ready before the phone question
  if (!loading && (done || (uid && !busy))) {
    const drives = (profile?.role ?? role) === 'driver'
    return <Navigate to={from && !(joined && drives && from === '/find') ? from : drives ? (joined ? '/post' : '/mine') : '/find'} replace />
  }

  // This device was signed in lately: wait for that check instead of asking for details that may not be needed.
  if (loading && known && !busy) return <div className="opening"><Loader quiet /></div>

  const open = (m: 'new' | 'in' | null) => { setMode(m); setAt(0); setError(null); setTaken(false) }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setError(null); setTaken(false); setF({ ...f, [k]: e.target.value }) }
  const first = f.name.trim().split(/\s+/)[0]
  const submit = () => act(async () => {
    startOver()
    const auth = backend().auth
    const email = f.email.trim()
    if (joined) {
      const made = await auth.signUp.email({ email, password: f.password, name: f.name.trim() })
      if (made.error) {
        if (/ALREADY_EXISTS/.test((made.error as { code?: string }).code ?? '')) { setTaken(true); setAt(steps.findIndex((s) => s.key === 'email')) }
        throw new Error(explain(made.error))
      }
    }
    // Never carry on as whoever used this device last: only the account typed here counts.
    let { data } = await auth.getSession()
    if (!joined && data?.session) { await auth.signOut(); data = { ...data, session: null } }
    if (!data?.session || data.session.user?.email?.toLowerCase() !== email.toLowerCase()) {
      const res = await auth.signIn.email({ email, password: f.password })
      if (res.error) throw new Error(explain(res.error))
      ;({ data } = await auth.getSession())
    }
    const id = data?.session?.user?.id
    if (!id) throw new Error('Your browser blocked the sign-in. Allow site data for Togethere and try again.')
    if (joined) await api.saveProfile({ id, full_name: f.name.trim(), phone: telText(tel), role: role ?? 'commuter', car: f.car.trim() || null, plate: f.plate.trim().toUpperCase() || null })
    setHello(joined ? `You’re in, ${first}.` : 'Welcome back.')
    await reload(true)
    await rest(1100)
    setDone(true)
  })

  const long = f.password.length
  const eye = <button type="button" className="fx-end" aria-pressed={see} onClick={() => setSee(!see)}>{see ? 'Hide' : 'Show'}</button>
  const steps: Step[] = joined ? [
    { key: 'role', title: 'What brings you here?', hint: 'Pick one to start. You can always do both.', ok: !!role,
      body: <Pair label="What brings you here?" value={role} onPick={(v) => { setRole(v); setTimeout(() => setAt(1), 260) }} options={[['commuter', 'I need rides', 'Find a car going my way'], ['driver', 'I have a car', 'Fill my empty seats']]} /> },
    { key: 'name', title: first.length > 1 ? `Hi, ${first}.` : 'What’s your name?', hint: 'People see this when you ask for a seat or share a ride.', ok: f.name.trim().length > 1,
      body: <Field label="Your name" autoComplete="name" autoCapitalize="words" maxLength={80} count value={f.name} good={f.name.trim().length > 1} onChange={set('name')} /> },
    { key: 'phone', title: 'Where can they reach you?', hint: 'Your number stays hidden until the driver says yes.', ok: telOk(tel),
      body: <PhoneField value={tel} onChange={(t) => { setError(null); setTel(t) }} /> },
    ...(role === 'driver' ? [{ key: 'car', title: 'What do you drive?', hint: 'Riders see the car straight away, and the plate once you say yes to them.', ok: (!f.car && !f.plate.trim()) || (carOk(f.car) && f.plate.trim().length > 1), next: f.car || f.plate.trim() ? 'Continue' : 'Skip for now',
      body: <><CarField value={f.car} onChange={(car) => set('car')({ target: { value: car } })} /><Field label="Number plate" maxLength={20} autoCapitalize="characters" value={f.plate} good={f.plate.trim().length > 3} onChange={set('plate')} /></> }] : []),
    { key: 'email', title: 'What’s your email?', hint: 'You’ll use it to sign in.', ok: mailOk(f.email),
      body: <><Field label="Email" type="email" inputMode="email" autoComplete="email" value={f.email} good={mailOk(f.email)} onChange={set('email')} />{taken && <button type="button" className="btn quiet" onClick={() => { open('in'); setAt(1) }}>Sign in with this email</button>}</> },
    { key: 'password', title: 'Choose a password', hint: 'Longer is stronger. A few words together work well.', ok: long >= 8,
      body: <><input type="email" className="sr" autoComplete="username" value={f.email} readOnly tabIndex={-1} aria-hidden="true" /><Field label="Password" type={see ? 'text' : 'password'} minLength={8} autoComplete="new-password" value={f.password} good={long >= 8} end={eye} onChange={set('password')}
        help={long === 0 ? 'At least 8 characters.' : long < 8 ? `${8 - long} more to go.` : long < 12 ? 'Good.' : 'Strong.'} />
        <div className={`meter ${long >= 8 ? 'enough' : ''}`} aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} className={i < long ? 'on' : ''} />)}</div></> },
  ] : [
    { key: 'in-email', title: 'Sign in to Togethere', hint: away ? 'You were away for more than a day, so please sign in again.' : undefined, ok: mailOk(f.email), next: 'Next', body: <Field label="Email" type="email" inputMode="email" autoComplete="username" value={f.email} good={mailOk(f.email)} onChange={set('email')} /> },
    { key: 'in-password', title: 'Enter your password', hint: <>For {f.email.trim()}</>, ok: long > 0, body: <><input type="email" className="sr" autoComplete="username" value={f.email} readOnly tabIndex={-1} aria-hidden="true" /><Field label="Password" type={see ? 'text' : 'password'} minLength={8} autoComplete="current-password" value={f.password} end={eye} onChange={set('password')} /></> },
  ]

  return (
    <div className="gate">
      <Link to="/" className="brand"><Logo /></Link>
      <div className="gate-art" aria-hidden="true"><Mark /></div>
      <main className="gate-in">
        <h1>Going somewhere?</h1>
        <h2>Join today.</h2>
        <button className="btn" onClick={() => open('new')}>Create account</button>
        <small>We never take payments, and your number stays hidden until a ride is confirmed.</small>
        <p>Already have an account?</p>
        <button className="btn quiet" onClick={() => open('in')}>Sign in</button>
      </main>
      <dialog ref={sheet} className="sheet" aria-label={joined ? 'Create your account' : 'Sign in'} onCancel={(e) => { if (busy) e.preventDefault() }} onClose={() => setMode(null)}>
        {hello ? <div className="hello" role="status"><Meet done={1} label="Done" /><h2>{hello}</h2></div> : <>
          {at === 0 && <button type="button" className="sheet-x" aria-label="Close" onClick={() => open(null)}><X aria-hidden size={21} /></button>}
          <Flow key={mode ?? 'none'} steps={steps} at={Math.min(at, steps.length - 1)} onAt={(n) => { setError(null); setAt(n) }} onDone={() => void submit()} busy={busy} error={error} finish={joined ? 'Create account' : 'Sign in'} />
          {at === 0 && <p className="flow-swap">{joined ? 'Already have an account?' : 'New here?'} <button type="button" className="link" onClick={() => open(joined ? 'in' : 'new')}>{joined ? 'Sign in' : 'Create an account'}</button></p>}
        </>}
      </dialog>
    </div>
  )
}
