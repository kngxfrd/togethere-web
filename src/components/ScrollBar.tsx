import { useEffect, useRef } from 'react'
import './scrollbar.css'

const PAD = 6

/** The site's own scroll bar: two halves of the logo travelling together. The
    one behind falls back a little when you scroll fast, then catches up.
    Wheel, touch and keyboard scrolling stay the browser's own. */
export function ScrollBar() {
  const rail = useRef<HTMLDivElement>(null)
  const lead = useRef<HTMLSpanElement>(null)
  const mate = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const root = document.documentElement, bar = rail.current!, a = lead.current!, b = mate.current!
    const calm = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0, idle = 0, follow = -1, size = 60, room = 0, far = 0, grab: number | null = null
    root.classList.add('own-scroll')

    const draw = () => {
      frame = 0
      const y = PAD + (far > 0 ? Math.min(1, Math.max(0, scrollY / far)) * room : 0)
      follow = follow < 0 || calm.matches ? y : follow + (y - follow) * 0.22
      // Whichever half is behind falls back a little: black going down, yellow going up.
      const lag = Math.max(-18, Math.min(18, (y - follow) * 0.6))
      a.style.transform = `translateY(${Math.max(PAD, y - Math.max(0, lag))}px)`
      b.style.transform = `translateY(${Math.min(innerHeight - PAD - size * 0.3 + 3, y + size * 0.7 + 3 - Math.min(0, lag))}px)`
      // Coloured by whatever is behind it, like the header.
      const mid = y + size / 2
      const over = [...document.querySelectorAll<HTMLElement>('main [data-tone]')].find((e) => { const r = e.getBoundingClientRect(); return r.top <= mid && r.bottom > mid })
      bar.dataset.tone = over?.dataset.tone ?? 'light'
      if (Math.abs(y - follow) > 0.3) frame = requestAnimationFrame(draw)
    }
    const ask = () => { frame ||= requestAnimationFrame(draw) }
    const measure = () => {
      const h = innerHeight
      far = root.scrollHeight - h
      size = Math.max(54, Math.min(120, (h * h) / root.scrollHeight))
      room = h - PAD * 2 - size
      a.style.height = `${size * 0.7}px`
      b.style.height = `${size * 0.3 - 3}px`
      bar.hidden = far < 4
      ask()
    }
    const scrolled = () => {
      bar.dataset.on = ''
      clearTimeout(idle); idle = window.setTimeout(() => { if (grab === null) delete bar.dataset.on }, 900)
      ask()
    }
    const go = (top: number) => scrollTo({ top: ((top - PAD) / room) * far, behavior: 'instant' })
    const down = (e: PointerEvent) => {
      if (e.button) return
      e.preventDefault()
      const y = PAD + (scrollY / far) * room
      grab = e.clientY >= y && e.clientY <= y + size ? e.clientY - y : size / 2
      bar.setPointerCapture(e.pointerId); bar.dataset.grab = ''
      go(e.clientY - grab)
    }
    const move = (e: PointerEvent) => { if (grab !== null) go(e.clientY - grab) }
    const up = () => { grab = null; delete bar.dataset.grab; scrolled() }

    const watch = new ResizeObserver(measure)
    watch.observe(document.body)
    measure()
    addEventListener('scroll', scrolled, { passive: true })
    addEventListener('resize', measure)
    bar.addEventListener('pointerdown', down); bar.addEventListener('pointermove', move)
    bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up)
    return () => {
      root.classList.remove('own-scroll'); watch.disconnect(); cancelAnimationFrame(frame); clearTimeout(idle)
      removeEventListener('scroll', scrolled); removeEventListener('resize', measure)
      bar.removeEventListener('pointerdown', down); bar.removeEventListener('pointermove', move)
      bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up)
    }
  }, [])

  return <div className="road" ref={rail} aria-hidden="true"><span className="road-lead" ref={lead} /><span className="road-mate" ref={mate} /></div>
}
