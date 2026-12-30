import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { backend } from './backend'
import { api, type Profile } from './data'

type Session = {
  uid: string | null
  profile: Profile | null
  loading: boolean
  /** Signed out because nobody used the app for a day. */
  away: boolean
  /** This device was signed in lately. True before the check is done, so the page can say "My trips" straight away. */
  known: boolean
  reload: (justSignedIn?: boolean) => Promise<void>
  /** Someone is signing in with their own details: drop any check of the last person that is still running. */
  startOver: () => void
  signOut: () => Promise<void>
}
const Ctx = createContext<Session | null>(null)

// A sign-in lasts until the app has not been used for a day. The backend ends it too (amplify.jsonc, auth.session).
const DAY = 24 * 36e5, KEY = 'togethere:here'
const lastHere = () => { try { return Number(localStorage.getItem(KEY)) || 0 } catch { return 0 } }
const here = () => { try { localStorage.setItem(KEY, String(Date.now())) } catch { /* the backend still keeps the time */ } }
const gone = () => { try { localStorage.removeItem(KEY) } catch { /* nothing was kept */ } }
const tooLong = () => { const t = lastHere(); return t > 0 && Date.now() - t > DAY }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Who is signed in. A sleeping database can miss the first call, so it asks again before giving up. */
async function whoIsHere(wanted: () => boolean) {
  for (let n = 0; ; n++) {
    try {
      const { data, error } = await backend().auth.getSession()
      if (error && n < 2 && !(Number((error as { status?: number }).status) in { 400: 1, 401: 1, 403: 1 })) throw error
      const id = data?.session?.user?.id ?? null
      return { id, profile: id ? await api.profile(id) : null }
    } catch (e) {
      if (n >= 2 || !navigator.onLine || !wanted()) throw e
      await wait(900 * (n + 1))
    }
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [uid, setUid] = useState<string | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [away, setAway] = useState(false)
  const [known] = useState(() => lastHere() > 0 && !tooLong())
  const leaving = useRef(false), turn = useRef(0) // only the newest check may say who is here

  const leave = useCallback(async (why: 'asked' | 'away') => {
    if (leaving.current) return
    leaving.current = true
    try {
      if (why === 'asked') await backend().auth.signOut()
      else await Promise.race([backend().auth.signOut(), wait(4000)]).catch(() => {}) // offline: it is asked again next time
    } finally { leaving.current = false }
    if (why === 'asked') gone()
    setUid(null); setProfile(null); setAway(why === 'away')
  }, [])

  const reload = useCallback(async (justSignedIn = false) => {
    if (justSignedIn) { here(); setAway(false) }
    const mine = ++turn.current
    try {
      if (tooLong()) { await leave('away'); return }
      const now = await whoIsHere(() => mine === turn.current)
      if (mine !== turn.current) return
      setProfile(now.profile)
      setUid(now.id)
      if (now.id) here(); else gone()
    } catch (e) {
      console.error(e)
    } finally {
      if (mine === turn.current) setLoading(false)
    }
  }, [leave])
  const startOver = useCallback(() => { turn.current++; setLoading(false) }, [])
  useEffect(() => { void reload() }, [reload])

  // Using the app keeps you signed in. Coming back after a day does not.
  useEffect(() => {
    if (!uid) return
    const on = () => {
      if (document.visibilityState === 'hidden') return
      if (tooLong()) void leave('away')
      else if (Date.now() - lastHere() > 6e4) here()
    }
    const all = ['pointerdown', 'keydown', 'visibilitychange', 'focus'] as const
    all.forEach((e) => window.addEventListener(e, on, true))
    return () => all.forEach((e) => window.removeEventListener(e, on, true))
  }, [uid, leave])

  const signOut = useCallback(() => leave('asked'), [leave])
  return <Ctx.Provider value={{ uid, profile, loading, away, known, reload, startOver, signOut }}>{children}</Ctx.Provider>
}

export function useSession() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useSession needs a SessionProvider')
  return s
}
