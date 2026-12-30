import { ChevronDown } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { codeOf, COUNTRIES, nameOf, readTel, telHelp, telOk, telTidy, type Tel } from '../lib/dial'
import { Flag, FlyingFlag } from './Flag'
import { Field } from './Flow'
import './phone.css'

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** A phone number with its country code: pick the country, or paste a number that already has one. */
export function PhoneField({ value, onChange, autoFocus }: { value: Tel; onChange: (t: Tel) => void; autoFocus?: boolean }) {
  const id = useId(), still = useReducedMotion()
  const [open, setOpen] = useState(false)
  const [find, setFind] = useState('')
  const [at, setAt] = useState(0)
  const [over, setOver] = useState(false)
  const [breeze, setBreeze] = useState(true) // the flag flies for a moment when it is put up
  const box = useRef<HTMLDivElement>(null), opener = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null)
  const { country, typed } = value
  useEffect(() => { setBreeze(true); const t = setTimeout(() => setBreeze(false), 2200); return () => clearTimeout(t) }, [country])
  const shown = useMemo(() => {
    const q = plain(find.trim())
    if (!q) return [...COUNTRIES.filter((c) => c.id === country), ...COUNTRIES.filter((c) => c.id !== country)]
    if (/^\+?\d+$/.test(q)) return COUNTRIES.filter((c) => c.code.startsWith(`+${q.replace('+', '')}`)).sort((a, b) => a.code.length - b.code.length || Number(b.known) - Number(a.known))
    return COUNTRIES.filter((c) => plain(c.name).includes(q) || c.id.toLowerCase() === q)
      .sort((a, b) => Number(plain(b.name).startsWith(q)) - Number(plain(a.name).startsWith(q)))
  }, [find, country])
  useEffect(() => { if (open) box.current?.querySelector<HTMLInputElement>('.tel-find input')?.focus({ preventScroll: true }) }, [open])
  useEffect(() => { if (open) list.current?.children[at]?.scrollIntoView({ block: 'nearest' }) }, [open, at])

  const show = (on: boolean) => { setOpen(on); setFind(''); setAt(0) }
  const pick = (c: string) => { onChange(telTidy({ country: c, typed })); show(false); box.current?.querySelector<HTMLInputElement>('.tel-number input')?.focus() }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((n) => Math.max(0, Math.min(shown.length - 1, n + (e.key === 'ArrowDown' ? 1 : -1)))) }
    else if (e.key === 'Enter') { e.preventDefault(); if (shown[at]) pick(shown[at].id) }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); show(false); opener.current?.focus() }
  }
  return (
    <div className="tel" ref={box} onBlur={(e) => { if (open && e.relatedTarget && !box.current?.contains(e.relatedTarget)) show(false) }}>
      <div className="tel-row">
        <button ref={opener} type="button" className="tel-code" aria-expanded={open} aria-controls={`${id}-l`} aria-label={`Country code: ${nameOf(country)}, ${codeOf(country)}`} onClick={() => show(!open)} onPointerEnter={(e) => setOver(e.pointerType === 'mouse')} onPointerLeave={() => setOver(false)}>
          <motion.span key={country} className="tel-flag" initial={still ? false : { scale: 0.3, rotate: -14 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 15 }}><FlyingFlag country={country} flying={open || breeze || over} /></motion.span>
          <b>{codeOf(country)}<ChevronDown aria-hidden size={16} /></b>
        </button>
        <div className="tel-number">
          <Field autoFocus={autoFocus} label="Phone number" type="tel" inputMode="tel" autoComplete="tel" value={typed} good={telOk(value)}
            onChange={(e) => onChange(readTel(e.target.value, country))} onBlur={() => onChange(telTidy(value))} />
        </div>
      </div>
      {open ? (
        <div className="tel-pick">
          <div className="tel-find"><Field label="Search country or code" value={find} role="combobox" aria-expanded="true" aria-controls={`${id}-l`} aria-activedescendant={shown[at] ? `${id}-${shown[at].id}` : undefined} autoComplete="off" autoCorrect="off" spellCheck={false} end={<i />}
            onChange={(e) => { setFind(e.target.value); setAt(0) }} onKeyDown={keys} /></div>
          {/* A press, by mouse or finger, must not take the focus: losing it closes the list before the choice counts. */}
          <ul ref={list} id={`${id}-l`} role="listbox" aria-label="Countries" onMouseDown={(e) => e.preventDefault()}>
            {shown.map((c, n) => <li key={c.id} id={`${id}-${c.id}`} role="option" aria-selected={c.id === country} className={n === at ? 'on' : ''} onClick={() => pick(c.id)}><i><Flag country={c.id} /></i><span>{c.name}</span><b>{c.code}</b></li>)}
          </ul>
          {!shown.length && <p className="fx-help">No country matches. Try its name or its code.</p>}
        </div>
      ) : <p className="fx-help">{nameOf(country)}: {telHelp(country)}</p>}
    </div>
  )
}
