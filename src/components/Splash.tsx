import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import './loader.css'

const OUT = [0.16, 1, 0.3, 1] as const
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
let shown = still
try { shown ||= sessionStorage.getItem('togethere:intro') === '1' } catch { /* storage is off: show it */ }
/** Seconds the page should hold its own entrance for. */
let played = false // once per visit, not each time you come back to the front page
export const INTRO = shown ? 0 : 1.55

/** Two bubbles meet, say the name, and open onto the page. Once per visit. */
export function Splash() {
  const [on, setOn] = useState(INTRO > 0 && !played)
  const page = useRef<HTMLDivElement>(null)
  // It covers the screen without being `fixed`: Safari on iPhone paints its own
  // bars in the colour of a fixed layer it sees while loading, and keeps it.
  useEffect(() => {
    const stay = () => { if (page.current) page.current.style.top = `${scrollY}px` }
    stay(); addEventListener('scroll', stay, { passive: true })
    return () => removeEventListener('scroll', stay)
  }, [])
  useEffect(() => {
    if (!on) return
    try { sessionStorage.setItem('togethere:intro', '1') } catch { /* fine without */ }
    const t = setTimeout(() => { played = true; setOn(false) }, INTRO * 1000)
    return () => clearTimeout(t)
  }, [on])
  return (
    <AnimatePresence>
      {on && (
        <motion.div ref={page} className="splash" aria-hidden="true" onClick={() => setOn(false)} initial={{ clipPath: 'inset(0% 0% 0% 0%)' }} exit={{ clipPath: 'inset(0% 0% 100% 0%)' }} transition={{ duration: 0.75, ease: [0.76, 0, 0.24, 1] }}>
          <div className="splash-row">
            <svg viewBox="0 0 62 30">
              <motion.path d="M15 0A15 15 0 0 0 15 30H30V15A15 15 0 0 0 15 0Z" fill="#15161a" initial={{ x: '-60vw' }} animate={{ x: [null, 0, -5, 0] }} transition={{ duration: 0.85, times: [0, 0.62, 0.8, 1], ease: 'easeOut' }} />
              <motion.path d="M47 0A15 15 0 0 1 47 30H32V15A15 15 0 0 1 47 0Z" fill="#fff" initial={{ x: '60vw' }} animate={{ x: [null, 0, 5, 0] }} transition={{ duration: 0.85, times: [0, 0.62, 0.8, 1], ease: 'easeOut' }} />
            </svg>
            <motion.div className="splash-word" initial={{ width: 0 }} animate={{ width: 'auto' }} transition={{ duration: 0.65, delay: 0.62, ease: OUT }}><span>Togethere</span></motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
