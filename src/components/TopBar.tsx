import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from './Logo'
import { INTRO } from './Splash'
import { useSession } from '../lib/session'
import type { Doors } from '../pages/More'
import './topbar.css'

const PARTS = [['#how', 'How it works'], ['#safety', 'Safety'], ['#routes', 'Rides'], ['#questions', 'Questions']] as const

/** A word that widens under the pointer. Its widest form holds the space, so nothing else moves. */
const Wide = ({ children }: { children: string }) => <span className="reach" data-word={children}><span>{children}</span></span>

/** Sits on the opening photo with no box around it, then stays with you down the page
    in the colour of whatever is behind it. */
export function TopBar({ doors, uid }: { doors: Doors; uid: string | null }) {
  const still = useReducedMotion()
  const { loading, known } = useSession()
  const menu = useRef<HTMLDialogElement>(null)
  const [at, setAt] = useState('photo')
  useEffect(() => {
    const on = () => {
      const y = window.scrollY
      const over = [...document.querySelectorAll<HTMLElement>('[data-tone]')].find((e) => { const r = e.getBoundingClientRect(); return r.top <= 40 && r.bottom > 40 })
      const tone = y < 24 ? 'photo' : over?.dataset.tone ?? 'light'
      setAt(tone)
    }
    on(); window.addEventListener('scroll', on, { passive: true })
    const mo = new MutationObserver(on) // a section can change colour just after the scrolling stops
    mo.observe(document.querySelector('main')!, { subtree: true, attributeFilter: ['data-tone'] })
    return () => { window.removeEventListener('scroll', on); mo.disconnect() }
  }, [])
  const shut = () => menu.current?.close()
  const me = uid || (loading && known) ? { to: '/mine', name: 'My trips' } : { to: '/sign-in', name: 'Sign in' }
  return (
    <motion.header className="top" data-at={at} initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: INTRO + 0.5 }}>
      <nav className="top-parts" aria-label="On this page">{PARTS.map(([to, name]) => <a key={to} href={to}><Wide>{name}</Wide></a>)}</nav>
      <Link to="/" className="top-logo" aria-label="Togethere"><Logo /></Link>
      <div className="top-do">
        <Link className="top-me" to={me.to}><Wide>{me.name}</Wide></Link>
        <Link className="top-post" to={doors.post} state={doors.postState}><Wide>Post a ride</Wide></Link>
        <Link className="pill" to={doors.find} state={doors.findState}>Find a ride</Link>
        <button type="button" className="top-menu" aria-haspopup="dialog" onClick={() => menu.current?.showModal()}><span className="sr">Menu</span><i aria-hidden="true" /></button>
      </div>
      <dialog ref={menu} className="menu" aria-label="Menu" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) shut() }}>
        <div className="menu-top"><Link to="/" className="top-logo" aria-label="Togethere"><Logo /></Link><button type="button" className="top-menu open" onClick={shut}><span className="sr">Close menu</span><i aria-hidden="true" /></button></div>
        <nav aria-label="Menu">{PARTS.map(([to, name]) => <a key={to} href={to}>{name}</a>)}<Link to={me.to}>{me.name}</Link></nav>
        <div className="menu-do">
          <Link to={doors.find} state={doors.findState}><b>Find a ride</b><ArrowRight size={24} aria-hidden="true" /></Link>
          <Link to={doors.post} state={doors.postState}><b>Post a ride</b><ArrowRight size={24} aria-hidden="true" /></Link>
        </div>
      </dialog>
    </motion.header>
  )
}
