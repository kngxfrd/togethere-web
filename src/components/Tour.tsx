import { motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Car } from './Car'
import { useSession } from '../lib/session'
import './tour.css'

type Stop = { at?: string; title: string; say: string }
const KEY = 'togethere:tour:'
const seen = (uid: string) => { try { return localStorage.getItem(KEY + uid) === '1' } catch { return true } }
const markSeen = (uid: string) => { try { localStorage.setItem(KEY + uid, '1') } catch { /* it will simply show again */ } }
const nav = (to: string) => `.bar nav a[href$="${to}"]`

const RIDING = (name: string): Stop[] => [
  { title: `Welcome, ${name}.`, say: 'Here is how to get a ride. It takes half a minute.' },
  { at: '.seek', title: 'Say where you’re going', say: 'Type your area, street or school. You will see rides that start and end near you.' },
  { at: '.rides li, .empty', title: 'Know the car before it comes', say: 'Each ride is drawn in the car’s real colour and shape, so you know what to look for at the pickup.' },
  { at: nav('/mine'), title: 'Follow your offers', say: 'Offer what you would pay. The owner’s answer shows up here, and so does your boarding code once you agree.' },
  { at: nav('/chats'), title: 'Plan the pickup', say: 'You can chat as soon as you both agree. Phone numbers open up then too.' },
  { at: nav('/post'), title: 'Driving somewhere yourself?', say: 'Share your empty seats and split the cost of the trip.' },
  { at: nav('/me'), title: 'That’s it', say: 'Your details live here, and you can take this tour again whenever you like.' },
]
const DRIVING = (name: string): Stop[] => [
  { title: `Welcome, ${name}.`, say: 'Here is how to fill your empty seats. It takes half a minute.' },
  { at: '.flow, .seek', title: 'Post a trip you’re already making', say: 'Route, time, seats and price, one question at a time. We suggest a fair price from what the trip costs you.' },
  { at: nav('/mine'), title: 'Offers land here', say: 'Take an offer, answer with your own price, or pass. Nothing is booked until you both agree.' },
  { at: nav('/chats'), title: 'Plan the pickup', say: 'You can chat as soon as you both agree. Then check riders in with the code they read out.' },
  { at: nav('/find'), title: 'Need a ride yourself?', say: 'Leave the car at home and join someone going your way.' },
  { at: nav('/me'), title: 'That’s it', say: 'Change your car or its colour here, and take this tour again whenever you like.' },
]

/** Walks a new person round the real screen, one lit-up part at a time. Shows once. */
export function Tour() {
  const { uid, profile } = useSession()
  const { pathname, state } = useLocation()
  const again = !!(state as { tour?: boolean } | null)?.tour
  const still = useReducedMotion()
  const box = useRef<HTMLDialogElement>(null)
  const [stops, setStops] = useState<Stop[] | null>(null)
  const [i, setI] = useState(0)
  const [hole, setHole] = useState<DOMRect | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const stop = stops?.[i]

  useEffect(() => {
    if (!uid || !profile || !['/find', '/post'].includes(pathname) || (!again && seen(uid))) return
    const name = profile.full_name.split(' ')[0]
    const t = setTimeout(() => { setI(0); setStops((pathname === '/post' ? DRIVING : RIDING)(name)) }, 650)
    return () => clearTimeout(t)
  }, [uid, profile, pathname, again])
  const end = useCallback(() => { if (uid) markSeen(uid); box.current?.close(); setStops(null) }, [uid])

  useEffect(() => { if (stops && !box.current?.open) box.current?.showModal() }, [stops])
  useEffect(() => {
    if (!stop) return
    const find = () => (stop.at ? document.querySelector(stop.at) : null)
    find()?.scrollIntoView({ block: 'nearest' })
    const look = () => { const r = find()?.getBoundingClientRect() ?? null; setHole((o) => (o && r && o.x === r.x && o.y === r.y && o.width === r.width && o.height === r.height ? o : r)); setSize((o) => (o.w === innerWidth && o.h === innerHeight ? o : { w: innerWidth, h: innerHeight })) }
    look()
    const t = setInterval(look, 200) // the list may still be loading, or the window may turn
    return () => clearInterval(t)
  }, [stop])
  if (!stops || !stop) return null

  const last = i === stops.length - 1, pad = 8, { w, h } = size
  const lit = hole && { x: Math.max(4, hole.x - pad), y: Math.max(4, hole.y - pad), width: Math.min(w - 8, hole.width + pad * 2), height: Math.min(h * 0.6, hole.height + pad * 2) }
  const wide = Math.min(368, w - 32)
  const left = lit ? Math.min(Math.max(16, lit.x + lit.width / 2 - wide / 2), w - wide - 16) : (w - wide) / 2
  const below = lit ? lit.y + lit.height / 2 < h / 2 : true
  const place = lit ? (below ? { top: Math.min(lit.y + lit.height + 16, h - 250) } : { bottom: h - lit.y + 16 }) : { top: Math.max(24, h / 2 - 210) }
  const go = (n: number) => (n >= stops.length ? end() : setI(Math.max(0, n)))
  return (
    <dialog ref={box} className="tour" aria-label="A quick tour" onCancel={(e) => { e.preventDefault(); end() }} onKeyDown={(e) => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1) }}>
      {lit ? <motion.div className="tour-hole" initial={false} animate={lit} transition={still ? { duration: 0 } : { type: 'spring', stiffness: 210, damping: 26 }} /> : <div className="tour-dim" />}
      <motion.div key={i} className="tour-card" style={{ left, width: wide, ...place }} initial={still ? false : { opacity: 0, y: below ? 14 : -14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
        {!stop.at && <div className="tour-car"><Car car={profile?.car || 'Yellow Hatchback'} /></div>}
        <div aria-live="polite"><h2>{stop.title}</h2><p>{stop.say}</p></div>
        <div className="tour-do">
          <span className="tour-dots" role="img" aria-label={`${i + 1} of ${stops.length}`}>{stops.map((s, n) => <i key={s.title} className={n <= i ? 'on' : ''} />)}</span>
          {!last && <button type="button" className="link" onClick={end}>Skip</button>}
          <button type="button" className="btn" autoFocus onClick={() => go(i + 1)}>{i === 0 ? 'Show me' : last ? 'Start' : 'Next'}</button>
        </div>
      </motion.div>
    </dialog>
  )
}
