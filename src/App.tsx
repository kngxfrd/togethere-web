import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { CarFront, CirclePlus, MessageCircle, Search, UserRound } from 'lucide-react'
import { Loader } from './components/Loader'
import { Logo } from './components/Logo'
import { ScrollBar } from './components/ScrollBar'
import { Tour } from './components/Tour'
import { useOnline } from './lib/install'
import { api, usePoll, useWaiting } from './lib/data'
import { movedPage } from './lib/fresh'
import { useSession } from './lib/session'
import { Landing } from './pages/Landing'
import { SignIn } from './pages/SignIn'
import { Chats } from './pages/Chats'
import { Me } from './pages/Me'
import { Mine } from './pages/Mine'

// The map library is only needed on these screens.
const findPage = () => import('./pages/Find')
const Find = lazy(findPage)
if (location.pathname.startsWith('/find')) void findPage().catch(() => {}) // fetched while we look for the sign-in, so the app opens in one go
const Post = lazy(() => import('./pages/Post'))
const TripPage = lazy(() => import('./pages/Trip'))

/** How many messages are waiting, checked gently while the app is in use. */
function Unread() {
  const { uid } = useSession()
  const { pathname } = useLocation()
  const count = useWaiting()
  usePoll(async () => { if (!pathname.startsWith('/chats')) await api.chats() }, [uid, pathname], 20000) // the chats screen keeps its own list fresh
  return count ? <em className="nav-new" aria-label={`${count} new`}>{count > 99 ? '99+' : count}</em> : null
}

function Shell() {
  const { uid, profile } = useSession()
  const online = useOnline()
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="bar">
        <Link to={uid ? '/find' : '/'} className="brand"><Logo /></Link>
        <nav aria-label="Main">
          <NavLink to="/find"><Search aria-hidden />Find</NavLink>
          <NavLink to="/post"><CirclePlus aria-hidden />Post</NavLink>
          <NavLink to="/mine"><CarFront aria-hidden />My trips</NavLink>
          <NavLink to="/chats"><MessageCircle aria-hidden />Chats{profile && <Unread />}</NavLink>
          <NavLink to="/me"><UserRound aria-hidden />Me</NavLink>
        </nav>
      </header>
      {!online && <p className="offline" role="status">You are offline. Trips will refresh when you are back.</p>}
      <main id="main"><Suspense fallback={<Loader quiet />}><Outlet /></Suspense></main>
      <Tour />
    </>
  )
}

function SignedIn() {
  const { uid, profile, loading } = useSession()
  const here = useLocation()
  if (loading) return <div className="opening"><Loader quiet /></div>
  if (!uid) return <Navigate to="/sign-in" replace state={{ from: here.pathname + here.search }} />
  if (!profile && here.pathname !== '/me') return <Navigate to="/me" replace />
  return <Shell />
}

class Catch extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() {
    if (!this.state.broken) return this.props.children
    return <div className="wait"><h1>This screen stopped working</h1><p>Reloading usually fixes it.</p>
      <button className="btn" onClick={() => location.assign('/')}>Reload Togethere</button></div>
  }
}

export function App() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0); movedPage() }, [pathname])
  return (
    <Catch>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/sign-in" element={<SignIn />} />
        <Route element={<SignedIn />}>
          <Route path="/find" element={<Find />} />
          <Route path="/post" element={<Post />} />
          <Route path="/mine" element={<Mine />} />
          <Route path="/chats/:id?" element={<Chats />} />
          <Route path="/me" element={<Me />} />
          <Route path="/trips/:id" element={<TripPage />} />
          <Route path="/trips/:id/edit" element={<Post />} />
        </Route>
        <Route path="*" element={<div className="wait"><h1>Wrong turn</h1><p>There is no page here.</p><Link className="btn" to="/">Go to the start</Link></div>} />
      </Routes>
      <ScrollBar />
    </Catch>
  )
}
