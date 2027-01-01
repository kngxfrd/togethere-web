import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, Check } from 'lucide-react'
import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Problem } from './ui'
import './flow.css'

export type Step = { key: string; title: string; hint?: ReactNode; ok: boolean; next?: string; body: ReactNode }

/** The logo as a progress bar: its two halves close in and meet on the last step. */
export function Meet({ done, label }: { done: number; label: string }) {
  const apart = 74 * (1 - done)
  const ease = { type: 'spring' as const, stiffness: 170, damping: 17 }
  return (
    <svg className="meet-bar" viewBox="0 0 210 30" role="img" aria-label={label}>
      <line x1="0" y1="29.5" x2="210" y2="29.5" />
      <motion.path initial={false} animate={{ x: 74 - apart }} transition={ease} d="M15 0A15 15 0 0 0 15 30H30V15A15 15 0 0 0 15 0Z" fill="#15161a" />
      <motion.path initial={false} animate={{ x: 74 + apart }} transition={ease} d="M47 0A15 15 0 0 1 47 30H32V15A15 15 0 0 1 47 0Z" fill="#ffbe0b" />
    </svg>
  )
}

/** One question at a time. Enter moves on, and nothing is sent until the last step.
    With `hub`, that step is home: every other one is opened from it and goes back to it. */
export function Flow({ steps, at, onAt, onDone, busy, error, finish, onLeave, hub }: {
  steps: Step[]; at: number; onAt: (n: number) => void; onDone: () => void; busy?: boolean; error?: string | null; finish: string; onLeave?: () => void; hub?: number
}) {
  const still = useReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  const [way, setWay] = useState(1)
  const first = useRef(true)
  const s = steps[at], last = at === (hub ?? steps.length - 1)
  const move = (n: number) => { setWay(n > at ? 1 : -1); onAt(n) }
  const back = () => (hub !== undefined ? (last ? onLeave?.() : move(hub)) : at > 0 ? move(at - 1) : onLeave?.())
  useEffect(() => {
    // Put the cursor in the new question, but do not grab it when the page opens.
    const form = box.current?.closest('form'), inDialog = !!form?.closest('dialog')
    if (first.current) { first.current = false; if (!inDialog) return }
    const top = form?.getBoundingClientRect().top ?? 0
    if (!inDialog && top < 56) scrollTo(0, scrollY + top - 76) // start each question from its top
    const t = setTimeout(() => box.current?.querySelector<HTMLElement>('input:not([type=radio]):not([readonly]), textarea, h2')?.focus({ preventScroll: true }), still ? 0 : 260)
    return () => clearTimeout(t)
  }, [s.key, still])
  return (
    <form className="flow" noValidate onSubmit={(e) => { e.preventDefault(); if (!s.ok || busy) return; if (last) onDone(); else move(hub ?? at + 1) }}>
      <div className="flow-top">
        {at > 0 || onLeave ? <button type="button" className="flow-back" aria-label="Back" onClick={back}><ArrowLeft aria-hidden size={20} /></button> : <span />}
        {hub === undefined && <><Meet done={steps.length > 1 ? at / (steps.length - 1) : 1} label={`Step ${at + 1} of ${steps.length}`} />
          <span className="flow-count" aria-hidden="true">{at + 1}/{steps.length}</span></>}
      </div>
      <div className="flow-mid" ref={box}>
        <AnimatePresence mode="wait" initial={false} custom={way}>
          <motion.div key={s.key} className="flow-step" initial={still ? false : { opacity: 0, x: way * 46 }} animate={{ opacity: 1, x: 0 }} exit={still ? undefined : { opacity: 0, x: way * -34 }} transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}>
            <h2 tabIndex={-1}>{s.title}</h2>
            {s.hint && <p className="hint">{s.hint}</p>}
            {s.body}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flow-foot">
        <Problem>{error}</Problem>
        <button className="btn wide" disabled={!s.ok || busy}>{busy ? 'One moment…' : last ? finish : hub !== undefined ? 'Done' : s.next ?? 'Continue'}</button>
      </div>
    </form>
  )
}

/** A text box whose label moves out of the way, and that says when it is happy. */
export function Field({ label, good, help, end, count, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string; good?: boolean; help?: ReactNode; end?: ReactNode; count?: boolean }) {
  const id = useId()
  const [left, setLeft] = useState(false)
  const text = String(input.value ?? '')
  const bad = left && !!text && good === false
  return (
    <div className={`fx ${bad ? 'bad' : ''} ${good && text ? 'good' : ''}`}>
      <div className="fx-box">
        <input {...input} id={id} placeholder=" " aria-invalid={bad || undefined} aria-describedby={help ? `${id}-h` : undefined} onBlur={(e) => { setLeft(true); input.onBlur?.(e) }} />
        <label htmlFor={id}>{label}</label>
        {count && input.maxLength && text.length > input.maxLength * 0.7 && <span className="fx-count" aria-hidden="true">{text.length}/{input.maxLength}</span>}
        {end ?? <motion.span className="fx-tick" aria-hidden="true" initial={false} animate={{ scale: good && text ? 1 : 0 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}><Check size={15} strokeWidth={3} /></motion.span>}
      </div>
      {help && <p id={`${id}-h`} className="fx-help">{help}</p>}
    </div>
  )
}

/** Two big answers, in the shape of the logo. */
export function Pair<T extends string>({ label, value, options, onPick }: { label: string; value: T | null; options: [T, string, string][]; onPick: (v: T) => void }) {
  return (
    <div className="pair" role="radiogroup" aria-label={label}>
      {options.map(([v, title, text]) => <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onPick(v)}><b>{title}</b><span>{text}</span></button>)}
    </div>
  )
}

/** Tap the seats you are offering. */
export function SeatPick({ value, min = 1, max, onChange }: { value: number; min?: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="seat-pick" role="radiogroup" aria-label="Seats for riders">
      {Array.from({ length: max }, (_, i) => (
        <button key={i} type="button" role="radio" aria-checked={value === i + 1} aria-label={`${i + 1} ${i ? 'seats' : 'seat'}`} className={i < value ? 'on' : ''} disabled={i + 1 < min} onClick={() => onChange(i + 1)}>{i + 1}</button>
      ))}
    </div>
  )
}

/** Four boxes for a boarding code. Checks itself on the last digit. */
export function CodeBoxes({ label, value, onChange, onFull, wrong }: { label: string; value: string; onChange: (v: string) => void; onFull: (v: string) => void; wrong?: boolean }) {
  const id = useId()
  return (
    <div className={`boxes ${wrong ? 'wrong' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div>
        <input id={id} inputMode="numeric" autoComplete="off" maxLength={4} value={value} onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); onChange(v); if (v.length === 4) onFull(v) }} />
        {[0, 1, 2, 3].map((i) => <span key={i} aria-hidden="true" className={i === Math.min(3, value.length) ? 'here' : ''}>{value[i] ?? ''}</span>)}
      </div>
    </div>
  )
}
