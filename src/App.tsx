import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { CarFront, CirclePlus, Search, UserRound } from 'lucide-react'
import { useSession } from './lib/session'
import { Landing } from './pages/Landing'
import { SignIn } from './pages/SignIn'
import { Me } from './pages/Me'
import { Mine } from './pages/Mine'

// The map library is only needed on these screens.
const Find = lazy(() => import('./pages/Find'))
const Post = lazy(() => import('./pages/Post'))
const TripPage = lazy(() => import('./pages/Trip'))

function Shell() {
  const { uid } = useSession()
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="bar">
        <Link to={uid ? '/find' : '/'} className="brand">Togethere</Link>
        <nav aria-label="Main">
          <NavLink to="/find"><Search aria-hidden />Find</NavLink>
          <NavLink to="/post"><CirclePlus aria-hidden />Post</NavLink>
          <NavLink to="/mine"><CarFront aria-hidden />My trips</NavLink>
          <NavLink to="/me"><UserRound aria-hidden />Me</NavLink>
        </nav>
      </header>
      <main id="main"><Suspense fallback={<p className="wait">Loading…</p>}><Outlet /></Suspense></main>
    </>
  )
}

function SignedIn() {
  const { uid, profile, loading } = useSession()
  const here = useLocation()
  if (loading) return <p className="wait">Checking sign-in…</p>
  if (!uid) return <Navigate to="/sign-in" replace state={{ from: here.pathname }} />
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
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return (
    <Catch>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/sign-in" element={<SignIn />} />
        <Route element={<SignedIn />}>
          <Route path="/find" element={<Find />} />
          <Route path="/post" element={<Post />} />
          <Route path="/mine" element={<Mine />} />
          <Route path="/me" element={<Me />} />
          <Route path="/trips/:id" element={<TripPage />} />
        </Route>
        <Route path="*" element={<div className="wait"><h1>Wrong turn</h1><p>There is no page here.</p><Link className="btn" to="/">Go to the start</Link></div>} />
      </Routes>
    </Catch>
  )
}
