import { useEffect, useRef, useState } from 'react'

let flags: Record<string, string> | null = null, coming: Promise<void> | null = null
export const loadFlags = () => (coming ??= import('../lib/flags').then((m) => { flags = m.FLAGS }, () => { coming = null }))

function useArt(country: string) {
  const [, seen] = useState(!!flags)
  useEffect(() => { let on = true; if (!flags) void loadFlags().then(() => { if (on) seen(true) }); return () => { on = false } }, [])
  // Firefox only draws an SVG on a canvas when it is given a size.
  return flags?.[country] && `data:image/svg+xml,${encodeURIComponent(flags[country].replace('<svg ', '<svg width="513" height="342" '))}`
}

/** A country's flag, filling whatever it is put in. */
export function Flag({ country }: { country: string }) {
  const art = useArt(country)
  return art ? <img className="flag" src={art} alt="" draggable={false} /> : null
}

const W = 22, H = 15, SWAY = 1, ROOM = 1.5 // the flag, how far the cloth moves, and the space it needs to move in
/** A small flag that ripples like cloth. It flies while `flying`, then the wind drops and it comes to rest. */
export function FlyingFlag({ country, flying }: { country: string; flying: boolean }) {
  const art = useArt(country)
  const cloth = useRef<HTMLCanvasElement>(null), wind = useRef(flying)
  const blow = useRef<() => void>(() => {})
  useEffect(() => { wind.current = flying; blow.current() }, [flying])
  useEffect(() => {
    const c = cloth.current, g = c?.getContext('2d')
    if (!art || !c || !g) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const d = Math.min(4, Math.max(2, Math.ceil(devicePixelRatio || 1)))
    c.width = W * d; c.height = (H + ROOM * 2) * d
    const flat = document.createElement('canvas'); flat.width = W * d; flat.height = H * d
    let frame = 0, last = 0, speed = still ? 0 : 1, turn = 0.62
    const draw = () => {
      g.clearRect(0, 0, c.width, c.height)
      for (let x = 0; x < c.width; x++) {
        const at = (x / c.width - turn) * Math.PI * 2
        g.drawImage(flat, x, 0, 1, flat.height, x, (ROOM + Math.sin(at) * SWAY) * d, 1, flat.height)
      }
      // Light and shade follow the slope of the cloth.
      const shade = g.createLinearGradient(0, 0, c.width, 0)
      for (let n = 0; n <= 12; n++) { const up = Math.cos((n / 12 - turn) * Math.PI * 2); shade.addColorStop(n / 12, up > 0 ? `rgb(255 255 255 / ${up * 0.16})` : `rgb(0 0 0 / ${-up * 0.2})`) }
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = shade; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'
    }
    const step = (now: number) => {
      const dt = Math.min(50, now - last) / 1000; last = now
      speed += ((wind.current ? 1 : 0) - speed) * Math.min(1, dt * 3.2)
      turn = (turn + speed * dt * 0.95) % 1
      draw()
      frame = wind.current || speed > 0.02 ? requestAnimationFrame(step) : 0
    }
    const go = () => { if (!frame && !still) { last = performance.now(); frame = requestAnimationFrame(step) } }
    const img = new Image()
    img.onload = () => { flat.getContext('2d')!.drawImage(img, 0, 0, flat.width, flat.height); draw(); blow.current = go; if (wind.current) go() }
    img.src = art
    return () => { cancelAnimationFrame(frame); blow.current = () => {}; img.onload = null }
  }, [art])
  return art ? <canvas ref={cloth} className="flying" aria-hidden="true" /> : null
}
