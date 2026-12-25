import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MapTrip, STOPS, STOP_AT } from '../components/MapTrip'
import { Logo } from '../components/Logo'
import { useSession } from '../lib/session'
import { Phone } from '../stageshow/phone'
import { GetGoing, Go } from '../components/Go'
import { CarFront, UserRound } from 'lucide-react'
import { Car } from '../components/Car'
import '../components/car.css'
import { TopBar } from '../components/TopBar'
import { Dusk } from '../components/Dusk'
import { INTRO, Splash } from '../components/Splash'
import { More, type Doors } from './More'
import './landing.css'

const OUT = [0.16, 1, 0.3, 1] as const
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const span = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)))
const smooth = (t: number) => t * t * (3 - 2 * t)

/** Where the floating bar ends, with a little air below it. */
const under = (w: number, h: number) => (w <= h ? 70 : h <= 520 ? 60 : 78)

function useView() {
  // The pinned sections are 100lvh tall: the whole screen, also behind a phone's address bar.
  const read = () => {
    const probe = document.createElement('i')
    probe.style.cssText = 'position:absolute;visibility:hidden;height:100vh;height:100lvh'
    document.body.append(probe)
    const h = probe.offsetHeight; probe.remove()
    return { w: document.documentElement.clientWidth, h: h || window.innerHeight }
  }
  const [v, set] = useState(read)
  useEffect(() => {
    let last = read()
    // A phone's address bar changes the height while scrolling; ignore that.
    const on = () => { const n = read(); if (n.w !== last.w || Math.abs(n.h - last.h) > 140) { last = n; set(n) } }
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return v
}

/** Type that rises out of its own baseline. */
function Rise({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const still = useReducedMotion()
  return (
    <span className="rise">
      <motion.span initial={still ? false : { y: '110%' }} animate={{ y: 0 }} transition={{ duration: 1.1, delay, ease: OUT }}>{children}</motion.span>
    </span>
  )
}

/** The example price of a seat. The driver sets the real one. */
const SEAT = 80

/** A number whose digits roll when they change. */
function Digits({ value }: { value: number }) {
  const d = String(value).split('')
  return (
    <span className="digits"><span className="sr">{value}</span>
      {d.map((n, i) => (
        <span key={d.length - i} className="digit" aria-hidden="true"><AnimatePresence initial={false} mode="popLayout">
          <motion.b key={n} initial={{ y: '-65%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '65%', opacity: 0 }} transition={{ duration: 0.2 }}>{n}</motion.b>
        </AnimatePresence></span>
      ))}
    </span>
  )
}

export function Landing() {
  const { uid } = useSession()
  const doors: Doors = uid ? { find: '/find', post: '/post' }
    : { find: '/sign-in?new=1', post: '/sign-in?new=1', postState: { from: '/post' }, findState: { from: '/find' } }
  return (
    <div className="lp">
      <Splash />
      <TopBar doors={doors} uid={uid} />
      <main>
        <Opening doors={doors} />
        <Fill />
        <How doors={doors} />
        <More doors={doors} />
        <Road doors={doors} />
      </main>
      <footer className="lp-foot">
        <div><p className="lp-word"><Logo /></p><p>Empty seats, filled by people going the same way. Started in Ghana, made for any road.</p></div>
        <nav aria-label="Use Togethere"><h2>Go</h2><Link to={doors.find} state={doors.findState}>Find a ride</Link><Link to={doors.post} state={doors.postState}>Post a ride</Link><Link to={uid ? '/mine' : '/sign-in'}>{uid ? 'My trips' : 'Sign in'}</Link></nav>
        <nav aria-label="Learn more"><h2>Learn</h2><a href="#how">How it works</a><a href="#safety">Safety</a><a href="#routes">Rides</a><a href="#questions">Questions</a></nav>
        <div className="lp-small"><p>Riders pay the car owner directly. We take no payments and do not check licences, so meet in a public place and match the plate before you get in.</p>
          <p>Photos by <a href="https://unsplash.com/@kylo8">Kylo</a>, <a href="https://unsplash.com/@annietheby">Annie Williams</a> and <a href="https://unsplash.com/@kingtobie">Tobias Nii Kwatei Quartey</a> on Unsplash. Place search by <a href="https://photon.komoot.io">Photon</a>, <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>, <a href="https://whosonfirst.org/docs/licenses">Who’s On First</a> and <a href="https://www.geonames.org">GeoNames</a>.</p></div>
      </footer>
    </div>
  )
}

function Opening({ doors }: { doors: Doors }) {
  const go = useNavigate()
  const [pick, setPick] = useState(false)
  return (
    <Dusk view={useView()} foot={<>
      <div className="dusk-tell">
        <p>Cars set off every day with empty seats while the queue for the bus gets longer. Find someone going your way, get to know them, and ride along.</p>
        <small>Any country, any currency. The driver sets the price, and you pay them directly.</small>
      </div>
      <GetGoing open={pick} onOpen={setPick} onFind={() => go(doors.find, { state: doors.findState })} onPost={() => go(doors.post, { state: doors.postState })} />
    </>}>
      <h1 style={{ animationDelay: `${INTRO + 0.2}s` }}><Rise delay={INTRO + 0.15}>Fill the car.</Rise> <Rise delay={INTRO + 0.27}>Free the road.</Rise></h1>
    </Dusk>
  )
}

/* ---------------------- one car, Kumasi to Accra, filling up on the way */

const JOINS = ['You set off with three empty seats.', 'One rider gets in at Ejisu.', 'Another at Nkawkaw.', 'A third at Suhum.', 'Four people, three of them off the bus queue.']

function Fill() {
  const box = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: box, offset: ['start start', 'end end'] })
  const p = useSpring(scrollYProgress, { stiffness: 130, damping: 30, mass: 0.4 })
  const { w, h } = useView()
  const small = w <= h
  const to = small ? Math.min(w * 0.42, h * 0.25) : Math.min(h * 0.38, w * 0.21)
  const full = Math.hypot(w, h) / 2 + 20
  // The sun has filled the window; at the end it drains into the next section's circle.
  const clipPath = useTransform(p, (v) => {
    const r = mix(full, to, smooth(span(v, 0.89, 1)))
    return `circle(${r}px at 50% 50%)`
  })
  const zoom = useTransform(p, (v) => smooth(span(v, 0.12, 0.32)))
  const trip = useTransform(p, (v) => span(v, 0.33, 0.8))
  const open = useTransform(p, [0, 0.035, 0.86, 0.92], [0, 1, 1, 0])
  const [at, setAt] = useState(0)
  const [sunny, setSunny] = useState(true)
  useMotionValueEvent(p, 'change', (v) => setSunny(v < 0.915)) // after that the yellow is only a circle
  useMotionValueEvent(trip, 'change', (t) => { let n = 0; STOP_AT.forEach((s, i) => { if (i && t >= s - 0.004) n = i }); setAt(n) })
  const aboard = Math.min(4, at + 1)
  return (
    <section ref={box} className="fill" id="fill" data-tone={sunny ? 'sun' : undefined}>
      <div className="fill-pin">
        <motion.div className="fill-in" style={{ clipPath }}>
          <MapTrip zoom={zoom} trip={trip} small={small} />
          <motion.div className="fill-copy" style={{ opacity: open }}>
            <h2>The car is going anyway. Fill it.</h2>
            <div className="fill-now">
              <Digits value={aboard} />
              <p className="fill-each">{aboard === 1 ? 'person in the car' : 'people in the car'}</p>
            </div>
            <div className="fill-seats" aria-hidden="true">{['1', '2', '3', '4'].map((n, i) => (
              <motion.span key={n} animate={i < aboard ? { scale: 1, y: 0, opacity: 1 } : { scale: 0.2, y: -34, opacity: 0 }} transition={{ type: 'spring', stiffness: 340, damping: 17 }}>{n}</motion.span>
            ))}</div>
            <div className="fill-line" aria-live="polite"><AnimatePresence mode="wait">
              <motion.p key={at} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.22 }}>{JOINS[Math.min(at, STOPS.length - 1)]}</motion.p>
            </AnimatePresence></div>
            <p className="fill-sum"><span>GH₵{SEAT} a seat <i aria-hidden="true">×</i> {aboard - 1} {aboard === 2 ? 'rider' : 'riders'}</span><span className="fill-total"><i aria-hidden="true">=</i> GH₵<Digits value={SEAT * (aboard - 1)} /> <small>for the driver</small></span></p>
            <p className="fill-note">The same car, fuel and bit of road, for four people in place of one. An example price: yours is up to you, in any currency.</p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}

/* ------------------------------------------------- post, chat, ride */

const STEPS = [
  { word: 'Post.', tone: '#ffbe0b', text: 'Driving there anyway? Say where, when, how many seats and the price of a seat. It takes a minute.' },
  { word: 'Chat.', tone: '#e4e3de', text: 'A rider asks for a seat and the two of you can talk straight away. Get to know each other, then pick a meeting point.' },
  { word: 'Ride.', tone: '#15161a', text: 'When the driver says yes, you each get a number to call. At pickup the rider reads out a code, so the right person is in the right car.' },
] as const

function How({ doors }: { doors: Doors }) {
  const box = useRef<HTMLElement>(null)
  const { scrollYProgress: p } = useScroll({ target: box, offset: ['start start', 'end end'] })
  const [step, setStep] = useState(0)
  useMotionValueEvent(p, 'change', (v) => setStep(v < 0.34 ? 0 : v < 0.67 ? 1 : 2))
  const { w, h } = useView()
  const s = STEPS[step]
  const small = w <= h
  const word = Math.min(w * 0.24, h * 0.13) * 1.22
  const room = h - Math.max(h * 0.045, under(w, h)) - 30 - word - Math.max(h * 0.22, 172)
  const phoneW = small ? Math.min(room / 2.2, w * 0.62) : Math.min(h * 0.36, (h - under(w, h) - 18) / 2.17)
  const ring = small ? Math.min(w * 0.84, room * 0.94) : Math.min((h - under(w, h)) * 0.8, w * 0.37)
  const turn = useSpring(p, { stiffness: 70, damping: 20 })
  const tilt = useTransform(turn, [0, 0.34, 0.67, 1], [-6, 0, 4, 0])
  // The two people ride the edge of the circle and meet at the top.
  const orbit = (from: number, to: number) => (v: number) => {
    const a = (mix(from, to, smooth(span(v, 0.02, 0.8))) * Math.PI) / 180
    return { x: (Math.cos(a) * ring) / 2, y: (Math.sin(a) * ring) / 2 }
  }
  const o = orbit(38, -29), r = orbit(212, 311)
  const ox = useTransform(turn, (v) => o(v).x), oy = useTransform(turn, (v) => o(v).y)
  const rx = useTransform(turn, (v) => r(v).x), ry = useTransform(turn, (v) => r(v).y)
  return (
    <section ref={box} className="how" id="how">
      <div className="how-pin">
        <div className="how-text">
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.28 }}>
              <p>{s.text}</p><Link className="pill" to={step === 0 ? doors.post : doors.find} state={step === 0 ? doors.postState : doors.findState}>{step === 0 ? 'Post a ride' : 'Find a ride'}</Link>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="how-mid">
          <motion.div className="how-sun" style={{ width: ring, height: ring }} animate={{ backgroundColor: s.tone }} transition={{ duration: 0.6 }} />
          <motion.div className="moon" style={{ x: rx, y: ry }} aria-hidden="true"><UserRound /></motion.div>
          <motion.div className="moon owner" style={{ x: ox, y: oy }} aria-hidden="true"><CarFront /></motion.div>
          <motion.div className="how-phone" style={{ rotate: tilt }}>
            <Phone width={phoneW} frame="silver" time="6:12">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.div key={step} className="scr" initial={{ y: '104%' }} animate={{ y: 0 }} exit={{ y: '-30%', opacity: 0 }} transition={{ duration: 0.65, ease: OUT }}>
                  {step === 0 ? <PostScreen /> : step === 1 ? <ChatScreen /> : <BoardScreen />}
                </motion.div>
              </AnimatePresence>
            </Phone>
          </motion.div>
        </div>
        <h2 className="how-word" aria-label="Post, chat, ride">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={s.word} aria-hidden="true" initial={{ y: '105%' }} animate={{ y: 0 }} exit={{ y: '-105%' }} transition={{ duration: 0.6, ease: OUT }}>{s.word}</motion.span>
          </AnimatePresence>
        </h2>
      </div>
    </section>
  )
}

function PostScreen() {
  return <>
    <div className="scr-h">Your trip</div>
    <div className="scr-route"><i /><div>KNUST</div><div>Accra</div></div>
    <div className="scr-row"><span>Leaving</span><b>Tomorrow, 06:30</b></div>
    <div className="scr-row"><span>Seats</span><b>3</b></div>
    <div className="scr-split"><span>Price per seat</span><strong>GH₵80</strong></div>
    <div className="scr-btn">Post ride</div>
  </>
}
const TALK: [boolean, string][] = [[true, 'Hi! Is there room for one bag?'], [false, 'Yes, one each is fine. Where are you?'], [true, 'KNUST. Main gate?'], [false, 'Perfect. See you at 06:30.']]
function ChatScreen() {
  return <>
    <div className="scr-h">Your driver</div>
    <div className="scr-talk">{TALK.map(([me, t], i) => <motion.p key={t} className={me ? 'me' : ''} initial={{ opacity: 0, y: 24, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.35 + i * 0.32, type: 'spring', stiffness: 260, damping: 22 }}>{t}</motion.p>)}</div>
    <div className="scr-btn two">Write a message</div>
  </>
}
function BoardScreen() {
  return <>
    <div className="scr-h">You’re going</div>
    <div className="scr-code"><span>Read this out</span><strong>{'5183'.split('').map((d, i) => <motion.b key={i} initial={{ y: 26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35 + i * 0.09, type: 'spring', stiffness: 260, damping: 18 }}>{d}</motion.b>)}</strong></div>
    <div className="scr-car"><Car car="Yellow Hatchback" /></div>
    <div className="scr-row"><span>Look for</span><b>Yellow hatchback</b></div>
    <div className="scr-row"><span>Meet at</span><b>Main gate</b></div>
    <div className="scr-btn">Call the driver</div>
  </>
}

/* ------------------------------- the circle opens onto a real roundabout */

// Where the roundabout sits in the photo, and the photo's shape.
const RING = { x: 0.528, y: 0.602 }, SHAPE = 1402 / 789

function Road({ doors }: { doors: Doors }) {
  const box = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: box, offset: ['start start', 'end end'] })
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 })
  const { w, h } = useView()
  const small = w <= h
  const r0 = small ? Math.min(w * 0.33, h * 0.2) : Math.min(h * 0.33, w * 0.19)
  const full = Math.hypot(w, h) / 2 + 20
  const open = useTransform(p, (v) => smooth(span(v, 0.1, 0.62)))
  const clipPath = useTransform(open, (t) => `circle(${mix(r0, full, t)}px at 50% 50%)`)
  // Cover the window, but keep the roundabout in the middle to begin with.
  const cover = Math.max(w, h * SHAPE), tall = cover / SHAPE
  const zoom = useTransform(open, (t) => mix((r0 * 2) / (cover * 0.31), 1, t))
  const px = useTransform(() => { const z = zoom.get(); const c = w / 2 - RING.x * cover * z; return Math.min(0, Math.max(w - cover * z, mix(c, (w - cover) / 2, open.get()))) })
  const py = useTransform(() => {
    const z = zoom.get(), r = Math.min(h / 2, mix(r0, full, open.get()))
    // Never let the photo's edge show inside the opening.
    return Math.min(h / 2 - r, Math.max(h / 2 + r - tall * z, mix(h / 2 - RING.y * tall * z, h - tall, open.get())))
  })
  const introL = useTransform(p, [0, 0.42], [0, -w * 0.36])
  const introR = useTransform(p, [0, 0.42], [0, w * 0.36])
  const intro = useTransform(p, [0.06, 0.17], [1, 0])
  const shade = useTransform(p, [0.45, 0.7], [0, 1])
  const type = useTransform(p, [0.52, 0.84], ['60%', '0%'])
  const typeIn = useTransform(p, [0.52, 0.7], [0, 1])
  const act = useTransform(p, [0.74, 0.88], [0, 1])
  const [ready, setReady] = useState(false)
  const [dusky, setDusky] = useState(false)
  useMotionValueEvent(p, 'change', (v) => setDusky(v > 0.52))
  useMotionValueEvent(p, 'change', (v) => setReady(v > 0.76))
  return (
    <section ref={box} className="rd" data-tone={dusky ? 'dark' : undefined}>
      <div className="rd-pin">
        <motion.p className="rd-word a" style={{ x: introL, opacity: intro }} aria-hidden="true">Going</motion.p>
        <motion.p className="rd-word b" style={{ x: introR, opacity: intro }} aria-hidden="true">your way?</motion.p>
        <motion.div className="rd-hole" style={{ clipPath }}>
          <motion.div className="rd-photo" style={{ width: cover, height: tall, x: px, y: py, scale: zoom }}>
            <img src="/photos/road.webp" alt="A highway roundabout in Ghana seen from above, forest on one side and the city on the other." />
          </motion.div>
          <motion.div className="rd-shade" style={{ opacity: shade }} />
          <div className="rd-end">
            <motion.h2 style={{ opacity: typeIn, y: type }}>Share<br />the road.</motion.h2>
            <motion.div className="rd-act" style={{ opacity: act }} inert={!ready || undefined}>
              <Go to={doors.find} state={doors.findState} dark>Find a ride</Go><Link className="pill ghost" to={doors.post} state={doors.postState}>Post a ride</Link>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
