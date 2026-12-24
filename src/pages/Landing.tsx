import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { OwnerDisc, RiderDisc } from '../components/Discs'
import { GhanaTrip, STOPS, STOP_AT } from '../components/GhanaTrip'
import { cedis } from '../lib/data'
import { useSession } from '../lib/session'
import { Phone } from '../stageshow/phone'
import '../components/discs.css'
import './landing.css'

const ASK = 120, FLOOR = 102, MIN = 50, MAX = 126, FIRST = 70
const OUT = [0.16, 1, 0.3, 1] as const
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const span = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)))
const smooth = (t: number) => t * t * (3 - 2 * t)

function useView() {
  const read = () => ({ w: document.documentElement.clientWidth, h: window.innerHeight })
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

/** A price whose digits roll when they change. */
function Digits({ value }: { value: number }) {
  const d = String(value).split('')
  return (
    <span className="digits"><span className="sr">{cedis(value)}</span><i aria-hidden="true">GH₵</i>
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
  const start = uid ? '/find' : '/sign-in?new=1'
  return (
    <div className="lp">
      <header className="lp-top">
        <Link to="/" className="lp-word">Togethere</Link>
        <nav aria-label="On this page"><a href="#bargain">Bargain</a><a href="#how">How it works</a></nav>
        <Link className="lp-in" to={uid ? '/find' : '/sign-in'}>{uid ? 'Open the app' : 'Sign in'}</Link>
      </header>
      <main>
        <Opening start={start} />
        <Fill />
        <How start={start} />
        <Road start={start} post={uid ? '/post' : start} />
      </main>
      <footer className="lp-foot">
        <p className="lp-word">Togethere</p>
        <p>Riders pay the car owner directly. We take no payments and do not check licences, so meet in a public place and match the plate before you get in.</p>
        <p>Photos by <a href="https://unsplash.com/@omotayo_ty">Omotayo Tajudeen</a>, <a href="https://unsplash.com/@juneheredia">June Heredia</a> and <a href="https://unsplash.com/@kingtobie">Tobias Nii Kwatei Quartey</a> on Unsplash.</p>
      </footer>
    </div>
  )
}

/* ------------------------------------- one owner, then two people talking */

function Opening({ start }: { start: string }) {
  const still = useReducedMotion()
  const box = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: box, offset: ['start start', 'end end'] })
  const p = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 })
  const { w, h } = useView()
  const small = w < 800

  const [mine, setMine] = useState(FIRST)
  const [theirs, setTheirs] = useState(ASK)
  const [rounds, setRounds] = useState(0)
  const [agreed, setAgreed] = useState(false)
  const hello = 'Kumasi to Accra, one seat.'
  const [line, setLine] = useState(hello)
  const [live, setLive] = useState(false)
  const riderAt = useSpring(FIRST, { stiffness: 190, damping: 22 })
  const ownerAt = useSpring(ASK, { stiffness: 80, damping: 15 })
  const close = useSpring(0, { stiffness: 120, damping: 13 })
  useEffect(() => { riderAt.set(mine) }, [mine, riderAt])
  useEffect(() => { ownerAt.set(theirs) }, [theirs, ownerAt])
  useEffect(() => { close.set(agreed ? 1 : 0) }, [agreed, close])

  const deal = (price: number) => { setMine(price); setTheirs(price); setAgreed(true); setLine('Deal. See you at 06:30.') }
  // The same rules as the practice driver in the database.
  const offer = () => {
    if (mine >= FLOOR || mine >= theirs) return deal(Math.min(mine, theirs))
    const next = rounds >= 2 ? FLOOR : Math.max(FLOOR, Math.round((theirs + mine) / 2))
    setLine(next === theirs ? `${cedis(next)} is my last price.` : `Ah, add small. ${cedis(next)}?`)
    setTheirs(next); setRounds(rounds + 1)
  }
  const again = () => { setMine(FIRST); setTheirs(ASK); setRounds(0); setAgreed(false); setLine(hello) }

  const enter = useMotionValue(still ? 1 : 0)
  useEffect(() => {
    if (still) return
    const a = animate(enter, 1, { duration: 1.5, delay: 0.15, ease: OUT })
    return () => a.stop()
  }, [enter, still])
  const lean = useSpring(0, { stiffness: 50, damping: 16 })

  // The hero circle is sized so the photo's top edge is the top of the window:
  // the fist goes right off the page. In the bargain it becomes one of a pair.
  const big = small ? Math.min(w * 0.86, h * 0.5) : Math.min(h * 0.72, w * 0.46)
  const disc = small ? w * 0.39 : Math.min(h * 0.37, w * 0.235)
  const heroY = small ? h * 0.44 : big / 0.72 * 0.52
  const dealY = small ? h * 0.46 : h * 0.47
  const go = useTransform(p, (v) => smooth(span(v, 0.1, 0.56)))
  // Two people start apart; every cedi closes the gap, a deal makes them overlap.
  const reachX = small ? w * 0.275 : Math.min(w * 0.3, h * 0.6)
  const touch = disc * 0.53
  const away = (price: number, end: number) => mix(touch, reachX, Math.min(1, Math.abs(price - 95) / Math.abs(end - 95)))
  const ownerX = useTransform(() => {
    const deal = mix(away(Math.max(95, ownerAt.get()), ASK), disc * 0.33, close.get())
    return mix(w / 2, w / 2 + deal, go.get()) + lean.get() * 14 * (1 - go.get())
  })
  const riderX = useTransform(() => mix(-disc, w / 2 - mix(away(Math.min(95, riderAt.get()), FIRST - 20), disc * 0.33, close.get()), smooth(span(go.get(), 0.4, 1))))
  const ownerScale = useTransform(() => mix(mix(0.55, 1, enter.get()), disc / big, go.get()))
  const y = useTransform(go, (t) => mix(heroY, dealY, t))
  const rise = useTransform(() => `${(1 - enter.get()) * 42}%`)
  const haloR = useTransform(() => mix(mix(0.2, 1, enter.get()) * big, disc * (small ? 2.15 : 1.95), go.get()))
  const haloX = useTransform(() => mix(w / 2 - big * 0.1, w / 2, go.get()) - haloR.get() / 2 - lean.get() * 26 * (1 - go.get()))
  const haloY = useTransform(() => mix(heroY + big * 0.075, dealY + disc * (small ? 0.2 : 0.12), go.get()) - haloR.get() / 2)
  const haloS = useTransform(() => mix(1, mix(0.0, 1, Math.max(0, close.get())), smooth(span(go.get(), 0.15, 0.8))))

  const heroOut = useTransform(p, [0.05, 0.24], [1, 0])
  const left = useTransform(p, [0, 0.32], [0, -w * 0.34])
  const right = useTransform(p, [0, 0.32], [0, w * 0.34])
  const dealIn = useTransform(p, [0.44, 0.58], [0, 1])
  useMotionValueEvent(p, 'change', (v) => setLive(v > 0.48))
  const [gone, setGone] = useState(false)
  useMotionValueEvent(go, 'change', (v) => setGone(v > 0.12))
  const wide = useTransform(() => ownerX.get() - riderX.get())

  return (
    <section ref={box} className="open" onPointerMove={(e) => { if (e.pointerType === 'mouse' && !still) lean.set(e.clientX / w - 0.5) }}>
      <span id="bargain" className="anchor" />
      <div className="open-pin">
        <motion.div className="halo" style={{ width: haloR, height: haloR, x: haloX, y: haloY, scale: haloS }} />
        <motion.span className="tie" style={{ x: riderX, y: dealY, width: wide, opacity: dealIn }} />

        <h1 className="open-title" aria-label="Agree, then go.">
          <motion.span style={{ x: left, opacity: heroOut }} aria-hidden="true"><Rise delay={0.35}>Agree,</Rise></motion.span>
        </h1>

        <motion.div className="who" style={{ width: disc, height: disc, x: riderX, y: dealY }}><RiderDisc /></motion.div>
        <motion.div className="who" style={{ width: big, height: big, x: ownerX, y, scale: ownerScale, '--rise': rise } as never}><OwnerDisc reach={!gone || agreed} /></motion.div>

        <div className="open-title over" aria-hidden="true">
          <motion.span style={{ x: right, opacity: heroOut }}><Rise delay={0.5}>then go.</Rise></motion.span>
        </div>

        <motion.div className="open-say" style={{ opacity: heroOut }} inert={live || undefined}>
          <p>Car owners share the trips they are already making. You offer a fare, they answer, and nobody moves until you both agree.</p>
          <Link className="pill" to={start}>Find a ride</Link>
        </motion.div>
        <motion.p className="open-where" style={{ opacity: heroOut }}><span>Kumasi</span><i /><span>Accra</span></motion.p>

        <motion.div className="deal-head" style={{ opacity: dealIn }}><h2>The fare is a conversation.</h2></motion.div>
        {agreed
          ? <motion.div className="tag both" style={{ x: w / 2, y: dealY + disc * 0.5, opacity: dealIn }}><Digits value={mine} /><small>agreed</small></motion.div>
          : <motion.div className="tag me" style={{ x: riderX, y: dealY + disc * 0.5, opacity: dealIn }}><Digits value={mine} /><small>You offer</small></motion.div>}
        {!agreed && <motion.div className="tag them" style={{ x: ownerX, y: dealY + disc * 0.5, opacity: dealIn }}><Digits value={theirs} /><small>Yaw asks</small></motion.div>}
        <motion.div className="speech" style={{ x: ownerX, y: dealY - disc * 0.5, opacity: dealIn }} aria-live="polite">
          <AnimatePresence mode="wait">
            <motion.p key={line} initial={{ opacity: 0, y: 12, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ type: 'spring', stiffness: 380, damping: 26 }}>{line}</motion.p>
          </AnimatePresence>
        </motion.div>

        <motion.div className="deal-do" style={{ opacity: dealIn }} inert={!live || undefined}>
          {agreed
            ? <div><Link className="pill" to={start}>Find a real ride</Link><button className="pill line" onClick={again}>Bargain again</button></div>
            : <><input type="range" min={MIN} max={MAX} value={mine} aria-label="Your offer per seat" aria-valuetext={cedis(mine)}
                style={{ '--fill': `${span(mine, MIN, MAX) * 100}%` } as CSSProperties} onChange={(e) => setMine(Math.min(Number(e.target.value), theirs))} />
              <div><button className="pill" onClick={offer}>Offer {cedis(mine)}</button>{rounds > 0 && <button className="pill line" onClick={() => deal(theirs)}>Take {cedis(theirs)}</button>}</div></>}
        </motion.div>
      </div>
    </section>
  )
}

/* ---------------------- one car, Kumasi to Accra, filling up on the way */

const COST = 320
const JOINS = ['Yaw sets off alone.', 'Kofi gets in at Ejisu.', 'Akosua gets in at Nkawkaw.', 'Esi gets in at Suhum.', 'Four people. One car. Accra.']

function Fill() {
  const box = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: box, offset: ['start start', 'end end'] })
  const p = useSpring(scrollYProgress, { stiffness: 130, damping: 30, mass: 0.4 })
  const { w, h } = useView()
  const small = w < 800
  const from = small ? w * 0.42 : Math.min(h * 0.36, w * 0.23)
  const to = small ? Math.min(w * 0.42, h * 0.25) : Math.min(h * 0.38, w * 0.21)
  const full = Math.hypot(w, h) / 2 + 20
  // The circle floods the window, and drains into the next section's circle.
  const clipPath = useTransform(p, (v) => {
    const r = v < 0.5 ? mix(from, full, smooth(span(v, 0, 0.13))) : mix(full, to, smooth(span(v, 0.89, 1)))
    return `circle(${r}px at 50% 50%)`
  })
  const zoom = useTransform(p, (v) => smooth(span(v, 0.12, 0.32)))
  const trip = useTransform(p, (v) => span(v, 0.33, 0.8))
  const open = useTransform(p, [0.05, 0.13, 0.86, 0.92], [0, 1, 1, 0])
  const [at, setAt] = useState(0)
  useMotionValueEvent(trip, 'change', (t) => { let n = 0; STOP_AT.forEach((s, i) => { if (i && t >= s - 0.004) n = i }); setAt(n) })
  const aboard = Math.min(4, at + 1)
  return (
    <section ref={box} className="fill" id="fill">
      <div className="fill-pin">
        <motion.div className="fill-in" style={{ clipPath }}>
          <GhanaTrip zoom={zoom} trip={trip} small={small} />
          <motion.div className="fill-copy" style={{ opacity: open }}>
            <h2>Every seat you fill brings the fare down.</h2>
            <div className="fill-now">
              <Digits value={Math.round(COST / aboard)} />
              <p className="fill-each">{aboard === 1 ? 'alone' : 'each'}</p>
            </div>
            <div className="fill-seats" aria-hidden="true">{['Y', 'K', 'A', 'E'].map((n, i) => (
              <motion.span key={n} animate={i < aboard ? { scale: 1, y: 0, opacity: 1 } : { scale: 0.2, y: -34, opacity: 0 }} transition={{ type: 'spring', stiffness: 340, damping: 17 }}>{n}</motion.span>
            ))}</div>
            <div className="fill-line" aria-live="polite"><AnimatePresence mode="wait">
              <motion.p key={at} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.22 }}>{JOINS[Math.min(at, STOPS.length - 1)]}</motion.p>
            </AnimatePresence></div>
            <p className="fill-note">Example: a trip that costs GH₵320.</p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}

/* ------------------------------------------------ post, offer, board */

const STEPS = [
  { word: 'Post.', tone: '#ffbe0b', text: 'Driving to Accra anyway? Say when, how many seats, and what the trip costs you. Togethere works out the even split.' },
  { word: 'Offer.', tone: '#ff5a36', text: 'Riders send a price. You take turns to accept, answer or walk away, and only the person whose turn it is can move.' },
  { word: 'Board.', tone: '#2f5bff', text: 'Once you agree, you each get a number to call. At pickup the rider reads out a code, so the right person is in the right car.' },
] as const

function How({ start }: { start: string }) {
  const box = useRef<HTMLElement>(null)
  const { scrollYProgress: p } = useScroll({ target: box, offset: ['start start', 'end end'] })
  const [step, setStep] = useState(0)
  useMotionValueEvent(p, 'change', (v) => setStep(v < 0.34 ? 0 : v < 0.67 ? 1 : 2))
  const { w, h } = useView()
  const s = STEPS[step]
  const small = w < 800
  const phoneW = Math.min(small ? h * 0.265 : h * 0.375, 340)
  const ring = small ? Math.min(w * 0.84, h * 0.5) : Math.min(h * 0.76, w * 0.42)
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
              <p>{s.text}</p>{step === 2 && <Link className="pill" to={start}>Create an account</Link>}
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="how-mid">
          <motion.div className="how-sun" style={{ width: ring, height: ring }} animate={{ backgroundColor: s.tone }} transition={{ duration: 0.6 }} />
          <motion.div className="moon" style={{ x: rx, y: ry }}><RiderDisc /></motion.div>
          <motion.div className="moon" style={{ x: ox, y: oy }}><OwnerDisc reach={false} /></motion.div>
          <motion.div className="how-phone" style={{ rotate: tilt }}>
            <Phone width={phoneW} frame="silver" time="6:12">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.div key={step} className="scr" initial={{ y: '104%' }} animate={{ y: 0 }} exit={{ y: '-30%', opacity: 0 }} transition={{ duration: 0.65, ease: OUT }}>
                  {step === 0 ? <PostScreen /> : step === 1 ? <OfferScreen /> : <BoardScreen />}
                </motion.div>
              </AnimatePresence>
            </Phone>
          </motion.div>
        </div>
        <h2 className="how-word" aria-label="Post, offer, board">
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
    <div className="scr-row"><span>Trip cost</span><b>GH₵320</b></div>
    <div className="scr-split"><span>Even split</span><strong>GH₵80</strong></div>
    <div className="scr-btn">Post trip</div>
  </>
}
function OfferScreen() {
  return <>
    <div className="scr-h">Kofi offers</div>
    <div className="scr-big"><span>GH₵</span>100</div>
    <div className="scr-lane">
      <motion.i initial={{ left: '8%' }} animate={{ left: '46%' }} transition={{ delay: 0.5, duration: 1, ease: OUT }} />
      <motion.em initial={{ left: '92%' }} animate={{ left: '58%' }} transition={{ delay: 0.5, duration: 1, ease: OUT }} />
    </div>
    <div className="scr-row"><span>You asked</span><b>GH₵120</b></div>
    <div className="scr-row"><span>He offered</span><b>GH₵85</b></div>
    <div className="scr-row"><span>You answered</span><b>GH₵105</b></div>
    <div className="scr-btn">Take GH₵100</div>
    <div className="scr-btn two">Answer</div>
  </>
}
function BoardScreen() {
  return <>
    <div className="scr-h">You’re riding with Yaw</div>
    <div className="scr-code"><span>Read this out</span><strong>{'5183'.split('').map((d, i) => <motion.b key={i} initial={{ y: 26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35 + i * 0.09, type: 'spring', stiffness: 260, damping: 18 }}>{d}</motion.b>)}</strong></div>
    <div className="scr-row"><span>Look for</span><b>Silver saloon</b></div>
    <div className="scr-row"><span>Plate</span><b>AS 4027-26</b></div>
    <div className="scr-row"><span>Agreed</span><b>GH₵100</b></div>
    <div className="scr-btn">Call Yaw</div>
  </>
}

/* ------------------------------- the circle opens onto a real roundabout */

// Where the roundabout sits in the photo, and the photo's shape.
const RING = { x: 0.528, y: 0.602 }, SHAPE = 1402 / 789
const SHARP = 'https://images.unsplash.com/photo-1563382454-400a632d7c4e?w=2600&q=72&auto=format&fit=crop&ar=1402:789'

function Road({ start, post }: { start: string; post: string }) {
  const box = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: box, offset: ['start start', 'end end'] })
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 })
  const { w, h } = useView()
  const small = w < 800
  const r0 = small ? w * 0.33 : Math.min(h * 0.33, w * 0.19)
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
  const shade = useTransform(p, [0.45, 0.7], [0, 1])
  const type = useTransform(p, [0.52, 0.84], ['60%', '0%'])
  const typeIn = useTransform(p, [0.52, 0.7], [0, 1])
  const act = useTransform(p, [0.74, 0.88], [0, 1])
  const [ready, setReady] = useState(false)
  useMotionValueEvent(p, 'change', (v) => setReady(v > 0.76))
  const [sharp, setSharp] = useState(false)
  return (
    <section ref={box} className="rd">
      <div className="rd-pin">
        <motion.p className="rd-word a" style={{ x: introL }} aria-hidden="true">Going</motion.p>
        <motion.p className="rd-word b" style={{ x: introR }} aria-hidden="true">your way?</motion.p>
        <motion.div className="rd-hole" style={{ clipPath }}>
          <motion.div className="rd-photo" style={{ width: cover, height: tall, x: px, y: py, scale: zoom }}>
            <img src="/photos/road.webp" alt="A highway roundabout in Ghana seen from above, forest on one side and the city on the other." />
            <img src={SHARP} alt="" loading="lazy" className={sharp ? 'on' : ''} onLoad={() => setSharp(true)} />
          </motion.div>
          <motion.div className="rd-shade" style={{ opacity: shade }} />
          <motion.div className="rd-end" style={{ opacity: typeIn, y: type }}>
            <h2>Same road.<br />Fair price.</h2>
          </motion.div>
          <motion.div className="rd-act" style={{ opacity: act }} inert={!ready || undefined}>
            <Link className="pill sun-pill" to={start}>Find a ride</Link><Link className="pill white" to={post}>Share your trip</Link>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
