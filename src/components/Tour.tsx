import { ArrowLeft } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Car } from './Car'
import type { Profile } from '../lib/data'
import { useSession } from '../lib/session'
import './tour.css'

type Stop = { at?: string; title: string; say: string }
const KEY = 'togethere:tour:'
const seen = (uid: string) => { try { return localStorage.getItem(KEY + uid) === '1' } catch { return true } }
const markSeen = (uid: string) => { try { localStorage.setItem(KEY + uid, '1') } catch { /* it will simply show again */ } }
// "Seen" is kept on the device, so on a new phone an old account would get the tour again. It is only for new people.
const isNew = (p: Profile) => !p.created_at || Date.now() - +new Date(p.created_at) < 2 * 864e5
const nav = (to: string) => `.bar nav a[href$="${to}"]`

const RIDING = (p: Profile): Stop[] => [
  { title: `Welcome, ${p.full_name.trim().split(/\s+/)[0]}.`, say: 'Here is how to get a ride. It takes half a minute.' },
  { at: '.find .seek', title: 'Say where you’re going', say: 'Type an area, street or school. You will see rides that start and end near it.' },
  { at: '.sift-near', title: 'See rides around you', say: 'Press this and allow your location. You will see who is leaving close to where you are.' },
  { at: '.rides li, .find .empty, .find .loader-in', title: 'Rides show up here', say: 'Each one shows the car in its real colour and shape, so you know what to look for.' },
  { at: nav('/mine'), title: 'Your seats', say: 'Ask for a seat on any ride. The driver’s answer and your boarding code land in My trips.' },
  { at: nav('/chats'), title: 'Get to know each other', say: 'A chat opens as soon as you ask, so you can build trust and agree where to meet.' },
  { at: nav('/post'), title: 'Driving somewhere yourself?', say: 'Post your trip and share the seats you’re not using.' },
  { at: nav('/me'), title: 'That’s it', say: 'Your details live here, and you can take this tour again whenever you like.' },
]
const DRIVING = (p: Profile): Stop[] => [
  { title: `Welcome, ${p.full_name.trim().split(/\s+/)[0]}.`, say: 'Here is how to fill your empty seats. It takes half a minute.' },
  { at: '.find .flow-step', title: 'Post a trip you’re making', say: 'Where, when and how many seats, one question at a time.' },
  { at: nav('/mine'), title: 'Requests land here', say: 'See who would like to ride, then say yes or no. Nothing is booked until you do.' },
  { at: nav('/chats'), title: 'Talk before you say yes', say: 'Get to know each rider and agree where to meet. At pickup, check them in with the code they read out.' },
  { at: nav('/find'), title: 'Need a ride yourself?', say: 'Leave the car at home. In Find, “Rides around me” shows who is leaving close to you.' },
  { at: nav('/me'), title: 'That’s it', say: `${p.car ? 'Change your car or its colour here' : 'Add your car here'}, and take this tour again whenever you like.` },
]

type Box = { x: number; y: number; width: number; height: number }
type Spot = { lit: Box | null; left: number; top: number; wide: number }
const GAP = 14, EDGE = 12

/** Where the light and the card go. The card never sits on what it is talking about. */
function arrange(on: DOMRect | null, inNav: boolean, w: number, h: number, tall: number, pad: number): Spot & { snug: boolean } {
  const wide = Math.min(368, w - EDGE * 2)
  if (!on || !on.width) return { lit: null, left: (w - wide) / 2, top: Math.max(EDGE, (h - tall) / 2), wide, snug: true }
  const bar = document.querySelector('.bar')!.getBoundingClientRect(), tabs = document.querySelector('.bar nav')!.getBoundingClientRect()
  const roof = Math.max(0, bar.bottom), floor = tabs.top > h / 2 ? tabs.top : h // on a phone the menu is at the bottom
  const lo = inNav ? 4 : roof + 4, hi = inNav ? h - 4 : floor - 4
  const x = Math.max(4, on.x - pad), y = Math.max(lo, on.y - pad)
  const lit = { x, y, width: Math.min(w - 4, on.right + pad) - x, height: Math.max(0, Math.min(hi, on.bottom + pad) - y) }
  const middle = Math.min(Math.max(EDGE, lit.x + lit.width / 2 - wide / 2), w - wide - EDGE)
  const whole = on.y - pad >= lo - 5 && on.bottom + pad <= hi + 5
  const under = lit.y + lit.height + GAP, over = lit.y - GAP - tall
  if (under + tall <= floor - EDGE) return { lit, left: middle, top: under, wide, snug: whole }
  if (over >= EDGE) return { lit, left: middle, top: over, wide, snug: whole }
  const beside = w - (lit.x + lit.width) - GAP - EDGE
  if (beside >= 280) return { lit, left: lit.x + lit.width + GAP, top: Math.max(EDGE, Math.min(lit.y, floor - EDGE - tall)), wide: Math.min(368, beside), snug: whole }
  // No room at all: keep the card at the bottom and light the part above it.
  const top = Math.max(EDGE, floor - EDGE - tall)
  return { lit: { ...lit, height: Math.max(0, top - GAP - lit.y) }, left: middle, top, wide, snug: false }
}

/** Walks a new person round the real screen, one lit-up part at a time. Shows once. */
export function Tour() {
  const { uid, profile } = useSession()
  const { pathname, state } = useLocation()
  const go = useNavigate()
  const again = !!(state as { tour?: boolean } | null)?.tour
  const still = useReducedMotion()
  const box = useRef<HTMLDialogElement>(null), card = useRef<HTMLDivElement>(null)
  const who = useRef(profile)
  const [stops, setStops] = useState<Stop[] | null>(null)
  const [on, setOn] = useState('') // the page it was started on
  const [i, setI] = useState(0)
  const [spot, setSpot] = useState<Spot | null>(null)
  const stop = stops?.[i], ready = !!profile
  useEffect(() => { who.current = profile })

  useEffect(() => {
    const p = who.current
    if (!uid || !ready || !p || !['/find', '/post'].includes(pathname) || (!again && (seen(uid) || !isNew(p)))) return
    const t = setTimeout(() => { setI(0); setSpot(null); setOn(pathname); setStops((pathname === '/post' ? DRIVING : RIDING)(p)) }, 650)
    return () => clearTimeout(t)
  }, [uid, ready, pathname, again])
  const end = useCallback(() => {
    if (uid) markSeen(uid)
    box.current?.close(); setStops(null)
    if (location.pathname === on || pathname === on) window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' })
    // Forget that it was asked for, or a reload or the Back button would start it again.
    if (again && pathname === on) go(pathname, { replace: true, state: null })
  }, [uid, on, pathname, again, go, still])
  // Someone pressed Back in the browser: the tour is about a page that is gone.
  useEffect(() => { if (stops && pathname !== on) end() }, [stops, pathname, on, end])

  useEffect(() => { if (stops && !box.current?.open) box.current?.showModal() }, [stops])
  // The card takes the focus, so it is read out and no button wears a focus ring until Tab is used.
  useEffect(() => { if (stop) card.current?.focus({ preventScroll: true }) }, [stop])
  useEffect(() => {
    if (!stop) return
    let brought: Element | null = null
    const look = () => {
      const el = stop.at ? document.querySelector(stop.at) : null, inNav = !!el?.closest('.bar'), tall = card.current?.offsetHeight ?? 0
      const see = () => arrange(el?.getBoundingClientRect() ?? null, inNav, innerWidth, innerHeight, tall, el?.closest('.bar, .sift') ? 3 : 8)
      let next = see()
      if (el && !inNav && !next.snug && brought !== el) {
        window.scrollBy({ top: el.getBoundingClientRect().top - document.querySelector('.bar')!.getBoundingClientRect().bottom - 16, behavior: 'instant' })
        next = see()
      }
      brought = el
      setSpot((o) => (o && JSON.stringify(o) === JSON.stringify(next) ? o : next))
    }
    look()
    const t = setInterval(look, 150) // the list may still be loading, or the phone may turn
    addEventListener('resize', look)
    return () => { clearInterval(t); removeEventListener('resize', look) }
  }, [stop])
  if (!stops || !stop) return null

  const last = i === stops.length - 1, lit = spot?.lit
  const move = (n: number) => (n >= stops.length ? end() : setI(Math.max(0, n)))
  // Pressing the lit-up part feels right, so it moves on too.
  const press = (e: MouseEvent) => { if (lit && !card.current?.contains(e.target as Node) && e.clientX >= lit.x && e.clientX <= lit.x + lit.width && e.clientY >= lit.y && e.clientY <= lit.y + lit.height) move(i + 1) }
  return (
    <dialog ref={box} className="tour" aria-label="A quick tour" onClick={press} onCancel={(e) => { e.preventDefault(); end() }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight' || (e.key === 'Enter' && e.target === card.current)) { e.preventDefault(); move(i + 1) } else if (e.key === 'ArrowLeft') move(i - 1) }}>
      {lit ? <motion.div className="tour-hole" initial={false} animate={lit} transition={still ? { duration: 0 } : { type: 'spring', stiffness: 230, damping: 29 }} /> : <div className="tour-dim" />}
      <div className="tour-place" style={spot ? { left: spot.left, top: spot.top, width: spot.wide } : { left: EDGE, top: EDGE, width: Math.min(368, innerWidth - EDGE * 2), opacity: 0 }}>
        <motion.div key={i} ref={card} tabIndex={-1} role="group" aria-labelledby="tour-title" aria-describedby="tour-say" className="tour-card" initial={still ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
          {!stop.at && <div className="tour-car"><Car car={profile?.car || 'Yellow Hatchback'} /></div>}
          <div><h2 id="tour-title">{stop.title}</h2><p id="tour-say">{stop.say}</p></div>
          <div className="tour-do">
            {!last && <button type="button" className="tour-skip" onClick={end}>Skip</button>}
            <span className="tour-dots" role="img" aria-label={`${i + 1} of ${stops.length}`}>{stops.map((s, n) => <i key={s.title} className={n === i ? 'on' : ''} />)}</span>
            {i > 0 && <button type="button" className="tour-back" aria-label="Back" onClick={() => move(i - 1)}><ArrowLeft aria-hidden size={18} /></button>}
            <button type="button" className="btn" onClick={() => move(i + 1)}>{i === 0 ? 'Show me' : last ? 'Start' : 'Next'}</button>
          </div>
        </motion.div>
      </div>
    </dialog>
  )
}
