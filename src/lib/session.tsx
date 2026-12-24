import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { backend } from './backend'
import { api, type Profile } from './data'

type Session = {
  uid: string | null
  profile: Profile | null
  loading: boolean
  reload: () => Promise<void>
  signOut: () => Promise<void>
}
const Ctx = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [uid, setUid] = useState<string | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const reload = async () => {
    try {
      const { data } = await backend().auth.getSession()
      const id = data?.session?.user?.id ?? null
      setProfile(id ? await api.profile(id) : null)
      setUid(id)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { void reload() }, [])

  const signOut = async () => {
    await backend().auth.signOut()
    setUid(null); setProfile(null)
  }
  return <Ctx.Provider value={{ uid, profile, loading, reload, signOut }}>{children}</Ctx.Provider>
}

export function useSession() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useSession needs a SessionProvider')
  return s
}
