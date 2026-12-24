import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** The main action, built from the logo: two halves with a gap that closes when you reach for it. */
export function Go({ to, state, children, dark }: { to: string; state?: object; children: ReactNode; dark?: boolean }) {
  return (
    <Link className={dark ? 'duo on-dark' : 'duo'} to={to} state={state}>
      <span>{children}</span><i aria-hidden="true"><ArrowRight size={19} strokeWidth={2} /></i>
    </Link>
  )
}

/** One button that comes apart into two: find a ride, or post one. */
export function GetGoing({ open, onOpen, onFind, onPost }: { open: boolean; onOpen: (o: boolean) => void; onFind: () => void; onPost: () => void }) {
  const still = useReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    box.current?.querySelector<HTMLElement>('.split button')?.focus({ preventScroll: true })
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) onOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { onOpen(false); requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('.duo')?.focus()) } }
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [open, onOpen])
  const spring = { type: 'spring' as const, stiffness: 330, damping: 23 }
  const part = (x: number) => ({ initial: still ? false as const : { x, scaleX: 0.55, opacity: 0.4 }, animate: { x: 0, scaleX: 1, opacity: 1 }, transition: spring })
  return (
    <div ref={box} className="get-going">
      <AnimatePresence mode="popLayout" initial={false}>
        {open ? (
          <motion.div key="two" className="split" role="group" aria-label="What would you like to do?" exit={{ opacity: 0, transition: { duration: 0.1 } }}>
            <motion.button type="button" {...part(46)} style={{ originX: 1 }} onClick={onFind}><b>Find a ride</b><span>I need a seat</span></motion.button>
            <motion.button type="button" {...part(-46)} style={{ originX: 0 }} onClick={onPost}><b>Post a ride</b><span>I have a car</span></motion.button>
          </motion.div>
        ) : (
          <motion.button key="one" type="button" className="duo big" aria-expanded={false} onClick={() => onOpen(true)} initial={still ? false : { scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.06 } }} transition={spring}>
            <span>Get going</span><i aria-hidden="true"><ArrowRight size={21} strokeWidth={2} /></i>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}
