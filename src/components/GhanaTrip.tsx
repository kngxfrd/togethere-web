import { useReducedMotion, type MotionValue } from 'motion/react'
import { useEffect, useRef } from 'react'
import { DOTS } from '../lib/ghana'

export const STOPS = [
  { name: 'Kumasi', lng: -1.62, lat: 6.69, up: true, below: true },
  { name: 'Ejisu', lng: -1.36, lat: 6.73, up: true },
  { name: 'Nkawkaw', lng: -0.77, lat: 6.55, up: true },
  { name: 'Suhum', lng: -0.45, lat: 6.04, up: false },
  { name: 'Accra', lng: -0.19, lat: 5.6, up: false },
]
const INK = '#15161a'
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number) => Math.min(1, Math.max(0, v))

// One smooth line through the stops, sampled once.
const PATH = (() => {
  const P = STOPS.map((s) => [s.lng, s.lat])
  const out: { x: number; y: number; d: number }[] = []
  let d = 0
  for (let i = 0; i < P.length - 1; i++) {
    const [a, b, c, e] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t
      const at = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - e[n]) * t2 + (3 * b[n] - a[n] - 3 * c[n] + e[n]) * t3)
      const x = at(0), y = at(1), last = out.at(-1)
      if (last) d += Math.hypot(x - last.x, y - last.y)
      out.push({ x, y, d })
    }
  }
  return out.map((p) => ({ ...p, d: p.d / d }))
})()
/** How far along the trip each stop is, 0 to 1. */
export const STOP_AT = STOPS.map((_, i) => (i === STOPS.length - 1 ? 1 : PATH[i * 40].d))
const pointAt = (t: number) => PATH.find((p) => p.d >= t) ?? PATH[PATH.length - 1]

/** Dotted Ghana. `zoom` 0..1 moves from the country to the road, `trip` 0..1 drives it. */
export function GhanaTrip({ zoom, trip, small }: { zoom: MotionValue<number>; trip: MotionValue<number>; small: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const still = useReducedMotion()
  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d')!
    let W = 0, H = 0, raf = 0, seen = false
    const mouse = { x: -999, y: -999, on: 0 }
    const size = () => {
      const r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio)
      W = r.width; H = r.height; c.width = W * k; c.height = H * k; g.setTransform(k, 0, 0, k, 0, 0)
    }
    const draw = (now: number) => {
      const z = zoom.get(), t = trip.get(), time = still ? 0 : now / 1000
      const far = (small ? H * 0.46 : H * 0.88) / 6.45
      const near = small ? Math.min(W * 0.62, H * 0.36) / 1.43 : Math.min((W * 0.41) / 1.43, (H * 0.62) / 1.14)
      const s = far * Math.pow(near / far, z)
      const cx = lerp(small ? W * 0.5 : W * 0.73, small ? W * 0.5 : W * 0.725, z), cy = lerp(small ? H * 0.28 : H * 0.5, small ? H * 0.28 : H * 0.5, z)
      const ox = lerp(-1.03, -0.9, z), oy = lerp(7.95, 6.2, z)
      const X = (lng: number) => cx + (lng - ox) * s, Y = (lat: number) => cy - (lat - oy) * s
      const car = pointAt(t), carX = X(car.x), carY = Y(car.y)
      g.clearRect(0, 0, W, H)
      mouse.on += ((mouse.x > -900 ? 1 : 0) - mouse.on) * 0.1
      const base = lerp(1.7, 3.1, z), gap = s * 0.088
      g.fillStyle = INK
      for (const [lng, lat] of DOTS) {
        let x = X(lng), y = Y(lat)
        if (x < -9 || y < -9 || x > W + 9 || y > H + 9) continue
        // dots swell round the car, and shy away from the pointer
        const near2 = Math.exp(-((x - carX) ** 2 + (y - carY) ** 2) / (2 * (gap * 2.6) ** 2)) * z
        const mx = x - mouse.x, my = y - mouse.y, md = Math.hypot(mx, my)
        if (md < 120 && md > 0.1) { const f = (1 - md / 120) ** 2 * 20 * mouse.on; x += (mx / md) * f; y += (my / md) * f }
        const wave = 0.5 + 0.5 * Math.sin(time * 1.5 - lat * 1.5 + lng * 0.8)
        // and fade out where the words are
        const clear = small ? clamp((H * 0.5 - y) / (H * 0.07)) : clamp((x - W * 0.41) / (W * 0.1))
        if (!clear) continue
        g.globalAlpha = (0.34 + 0.3 * wave + 0.36 * near2) * clear
        g.beginPath(); g.arc(x, y, base * (0.8 + 0.28 * wave) + near2 * gap * 0.24, 0, 7); g.fill()
      }
      g.globalAlpha = clamp(z * 2.4 - 1)
      if (g.globalAlpha > 0) {
        g.lineCap = g.lineJoin = 'round'
        const line = (to: number, w: number, color: string, dash: number[] = []) => {
          g.beginPath(); g.setLineDash(dash); g.lineWidth = w; g.strokeStyle = color
          PATH.forEach((p, i) => { if (p.d <= to) (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y))) })
          g.stroke(); g.setLineDash([])
        }
        line(1, 13, '#ffbe0b'); line(1, 2.5, INK, [2, 9]); line(t, 7, INK)
        const label = small ? 14 : 18
        STOPS.forEach((p, i) => {
          const x = X(p.lng), y = Y(p.lat), here = clamp((t - STOP_AT[i]) * 26 + (i ? 0 : 1)), pop = still ? 0 : Math.sin(here * Math.PI) * 7
          g.fillStyle = '#ffbe0b'; g.beginPath(); g.arc(x, y, 12 + pop, 0, 7); g.fill()
          g.fillStyle = here > 0 ? '#fff' : '#ffbe0b'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 7 + pop, 0, 7); g.fill(); g.stroke()
          g.font = `650 ${label}px 'Mona Sans Variable', sans-serif`
          const wide = g.measureText(p.name).width, right = !small || i < 3
          const lx = p.up ? x - wide / 2 : right ? x + 24 : x - wide - 24, ly = 'below' in p ? y + 24 + label : p.up ? y - 27 : y + label * 0.35
          g.fillStyle = '#ffbe0b'; g.beginPath(); g.roundRect(lx - 8, ly - label, wide + 16, label * 1.45, 99); g.fill()
          g.fillStyle = INK; g.fillText(p.name, lx, ly)
        })
        const beat = still ? 0 : (time * 0.9) % 1
        g.fillStyle = INK; const a = g.globalAlpha
        g.globalAlpha = a * (1 - beat) * 0.28; g.beginPath(); g.arc(carX, carY, 14 + beat * 34, 0, 7); g.fill()
        g.globalAlpha = a; g.beginPath(); g.arc(carX, carY, 14, 0, 7); g.fill()
        g.fillStyle = '#fff'; g.beginPath(); g.arc(carX, carY, 5, 0, 7); g.fill()
      }
      g.globalAlpha = 1
      if (seen) raf = requestAnimationFrame(draw)
    }
    size()
    const io = new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) raf = requestAnimationFrame(draw) })
    io.observe(c)
    const ro = new ResizeObserver(size); ro.observe(c)
    const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || still) return; const r = c.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top }
    const out = () => { mouse.x = -999 }
    window.addEventListener('pointermove', move); document.addEventListener('pointerleave', out)
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); window.removeEventListener('pointermove', move); document.removeEventListener('pointerleave', out) }
  }, [zoom, trip, small, still])
  return <canvas ref={canvas} className="ghana" role="img" aria-label="A dotted map of Ghana. A car drives from Kumasi to Accra, stopping at Ejisu, Nkawkaw and Suhum." />
}
