import { useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { OwnerDisc } from '../components/Discs'
import { Problem } from '../components/ui'
import '../components/discs.css'
import { backend, explain } from '../lib/backend'
import { api, useAction } from '../lib/data'
import { useSession } from '../lib/session'

export function SignIn() {
  const [params] = useSearchParams()
  const [isNew, setIsNew] = useState(params.get('new') === '1')
  const [f, setF] = useState({ name: '', phone: '', email: '', password: '' })
  const [done, setDone] = useState(false)
  const { uid, loading, reload } = useSession()
  const { busy, error, act, setError } = useAction()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/find'
  if (!loading && (done || (uid && !busy))) return <Navigate to={from} replace />

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const submit = () => act(async () => {
    const auth = backend().auth
    const email = f.email.trim()
    if (isNew) {
      const made = await auth.signUp.email({ email, password: f.password, name: f.name.trim() })
      if (made.error) throw new Error(explain(made.error))
    }
    let { data } = await auth.getSession()
    if (!data?.session) {
      const res = await auth.signIn.email({ email, password: f.password })
      if (res.error) throw new Error(explain(res.error))
      ;({ data } = await auth.getSession())
    }
    const id = data?.session?.user?.id
    if (!id) throw new Error('Your browser blocked the sign-in. Allow site data for Togethere and try again.')
    if (isNew) await api.saveProfile({ id, full_name: f.name.trim(), phone: f.phone.trim(), car: null, plate: null })
    await reload()
    setDone(true)
  })

  return (
    <div className="gate">
      <Link to="/" className="brand">Togethere</Link>
      <form onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <h1>{isNew ? 'Create your account' : 'Welcome back'}</h1>
        {isNew && <>
          <label>Your name<input required minLength={2} maxLength={80} autoComplete="name" value={f.name} onChange={set('name')} /></label>
          <label>Phone number<input required type="tel" pattern="\+?[0-9 ]{7,20}" title="Digits only, such as 024 123 4567" autoComplete="tel" value={f.phone} onChange={set('phone')} />
            <small>Shared only with people you agree a trip with.</small></label>
        </>}
        <label>Email<input required type="email" autoComplete="email" value={f.email} onChange={set('email')} /></label>
        <label>Password<input required type="password" minLength={8} autoComplete={isNew ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} />
          {isNew && <small>At least 8 characters.</small>}</label>
        <Problem>{error}</Problem>
        <button className="btn red wide" disabled={busy}>{busy ? 'One moment…' : isNew ? 'Create account' : 'Sign in'}</button>
        <p>{isNew ? 'Already have an account?' : 'New here?'}{' '}
          <button type="button" className="link" onClick={() => { setIsNew(!isNew); setError(null) }}>{isNew ? 'Sign in' : 'Create an account'}</button></p>
      </form>
      <div className="gate-art" aria-hidden="true"><span /><div><OwnerDisc /></div></div>
    </div>
  )
}
