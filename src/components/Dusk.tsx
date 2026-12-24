import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { useRef, useState, type ReactNode } from 'react'
import { INTRO } from './Splash'
import './dusk.css'

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const span = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)))
const ease = (t: number) => t * t * (3 - 2 * t)

/* Where things are in the photos, as a share of their size. */
const OUT = { ratio: 2300 / 2173, sky: 0.2957, x: 0.525, heads: 0.497, glass: { x: 0.686, y: 0.905 } }
const IN = { ratio: 2000 / 1429, sun: { x: 0.243, y: 0.4 }, mid: { x: 0.42, y: 0.41 } }

/** Places both photos for any window: the headline gets open sky, and the pair sits below it. */
function frame(w: number, h: number) {
  const tall = w <= h, low = !tall && h <= 520
  const headY = h * (tall ? 0.455 : low ? 0.41 : w > h * 2 ? 0.36 : 0.415)
  const W = Math.max(w, ((h - headY) / (1 - OUT.heads)) * OUT.ratio, (headY / OUT.heads) * OUT.ratio), H = W / OUT.ratio
  const left = Math.min(0, Math.max(w - W, w / 2 - OUT.x * W)), top = headY - OUT.heads * H
  // The second photo is black at its edges, so it can float on black without a seam.
  const W2 = Math.max(w * (tall ? 2.05 : 1), h * (tall ? 0.95 : 1.4)), H2 = W2 / IN.ratio
  const left2 = Math.min(0, Math.max(w - W2, w / 2 - (tall ? 0.33 : 0.5) * W2)), top2 = tall ? h * 0.4 - IN.mid.y * H2 : Math.min(0, h * 0.4 - IN.mid.y * H2)
  return { W, H, left, top, W2, H2, left2, top2, gx: left + OUT.glass.x * W, gy: top + OUT.glass.y * H, sx: left2 + IN.sun.x * W2, sy: top2 + IN.sun.y * H2 }
}

/** The opening shot. Two people agree outside; scroll, and the camera goes in through the
    window and rides with them, until the sun fills the screen and becomes the next section. */
export function Dusk({ view: { w, h }, children, foot }: { view: { w: number; h: number }; children: ReactNode; foot: ReactNode }) {
  const still = useReducedMotion()
  const box = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: box, offset: ['start start', 'end end'] })
  const none = useMotionValue(0) // with animations off, the first photo simply stays
  const p = useSpring(still ? none : scrollYProgress, { stiffness: 110, damping: 28, mass: 0.4 })
  const f = frame(w, h)
  const go = useTransform(p, (v) => ease(span(v, 0.02, 0.46)))
  const scale = useTransform(go, (t) => Math.pow(6.5, t))
  const x = useTransform(go, (t) => (w / 2 - f.gx) * ease(span(t, 0, 0.7)))
  const y = useTransform(go, (t) => (h / 2 - f.gy) * ease(span(t, 0, 0.7)))
  const black = useTransform(p, (v) => ease(span(v, 0.27, 0.42)))
  const say = useTransform(p, (v) => 1 - span(v, 0.03, 0.13)), sayY = useTransform(p, [0, 0.14], [0, -h * 0.12])
  const inside = useTransform(p, (v) => ease(span(v, 0.4, 0.56))), near = useTransform(p, (v) => mix(1.32, 1, 1 - Math.pow(1 - span(v, 0.38, 0.86), 3)))
  const line = useTransform(p, (v) => ease(span(v, 0.55, 0.66)) * (1 - span(v, 0.8, 0.86))), lineY = useTransform(p, (v) => mix(34, 0, ease(span(v, 0.55, 0.68))))
  const far = Math.hypot(Math.max(f.sx, w - f.sx), Math.max(f.sy, h - f.sy)) + 30
  const sun = useTransform(p, (v) => `circle(${(Math.pow(span(v, 0.82, 0.985), 2.2) * far).toFixed(1)}px at ${f.sx.toFixed(1)}px ${f.sy.toFixed(1)}px)`)
  const [gone, setGone] = useState(false)
  useMotionValueEvent(p, 'change', (v) => setGone(v > 0.11))
  return (
    <section ref={box} className={still ? 'dusk still' : 'dusk'} data-tone="dark">
      <div className="dusk-pin">
        <motion.div className="dusk-out" style={{ x, y, scale, transformOrigin: `${f.gx}px ${f.gy}px` }}>
          <motion.img src="/photos/agree.webp" alt="Two people sitting side by side on the roof of a car, watching the sun go down." fetchPriority="high"
            style={{ left: f.left, top: f.top, width: f.W, height: f.H, boxShadow: `0 ${f.H * 0.3}px #1c2122`, transformOrigin: `${f.W * OUT.x}px ${f.H * 0.7}px` }}
            initial={still ? false : { scale: 1.12 }} animate={{ scale: 1 }} transition={{ duration: 3.2, delay: INTRO * 0.6, ease: [0.16, 1, 0.3, 1] }} />
        </motion.div>
        <motion.div className="dusk-shade" style={{ opacity: say }} />
        <motion.div className="dusk-black" style={{ opacity: black }} />
        {!still && <>
          <motion.div className="dusk-in" style={{ opacity: inside, scale: near, transformOrigin: `${f.sx}px ${f.sy}px` }}>
            <img src="/photos/go.webp" alt="Three friends in the front of a car, driving into a low sun." style={{ left: f.left2, top: f.top2, width: f.W2, height: f.H2 }} />
          </motion.div>
          <motion.p className="dusk-line" style={{ opacity: line, y: lineY }}>And nobody drives alone.</motion.p>
          <motion.div className="dusk-sun" style={{ clipPath: sun }} />
        </>}
        <motion.div className="dusk-say" style={{ opacity: say, y: sayY }}>{children}</motion.div>
        <motion.div className="dusk-foot" style={{ opacity: say }} inert={gone || undefined}>{foot}</motion.div>
      </div>
    </section>
  )
}
