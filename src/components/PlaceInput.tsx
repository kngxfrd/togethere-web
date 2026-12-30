import { LocateFixed, MapPin, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useMemo, useState } from 'react'
import { geocode } from '../lib/geocode'
import { away, countryName, homeCountry, placeHere, plain, search, usePlaces, type Place } from '../lib/places'

type Value = { name: string; lat?: number; lng?: number; country?: string }
const at = (v?: Value): [number, number] | null => (v?.lat !== undefined && v.lng !== undefined ? [v.lat, v.lng] : null)

/** Finds an area, street, school or landmark. `other` is the far end of the trip. `onClear` puts an x in the box. */
export function PlaceInput({ label, value, onChange, onFocus, onClear, other, locate, placeholder = 'Area, street or landmark' }: {
  label: string; value: Value; other?: Value; locate?: boolean; placeholder?: string; onChange: (p: Place | { name: string }) => void; onFocus?: () => void; onClear?: (byKey: boolean) => void
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [used, setUsed] = useState(false)
  const [hot, setHot] = useState(-1)
  const [live, setLive] = useState<{ q: string; list: Place[] } | null>(null)
  const [finding, setFinding] = useState(false)
  const [lost, setLost] = useState('')
  const own = usePlaces(used)
  const picked = value.country !== undefined
  const q = value.name.trim()
  const asking = open && !picked && q.length > 1
  const around = at(other)
  const near = around?.join()
  const home = other?.country || homeCountry()

  // Our own list answers at once; streets and landmarks follow from the live search.
  useEffect(() => {
    if (!asking || q.length < 3) return
    const stop = new AbortController()
    const t = setTimeout(() => { geocode(q, around, stop.signal).then((list) => setLive({ q, list })).catch(() => {}) }, 300)
    return () => { clearTimeout(t); stop.abort() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, asking, near])
  const hits = useMemo(() => {
    if (!asking) return []
    const mine = search(own, q, { home, around })
    const more = (live && plain(q).startsWith(plain(live.q).slice(0, 3)) ? live.list : [])
      .filter((p) => !mine.some((m) => plain(m.title ?? m.name) === plain(p.title ?? p.name) && away([m.lat, m.lng], [p.lat, p.lng]) < 6))
    const top = mine.filter((m) => plain(m.title ?? m.name).startsWith(plain(q))).slice(0, 4)
    return [...top, ...more, ...mine.filter((m) => !top.includes(m))].slice(0, 8)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asking, own, q, live, home, near])

  const show = asking && (hits.length > 0 || used)
  const choose = (p: Place) => { onChange(p); setOpen(false); setHot(-1) }
  const here = async () => {
    setFinding(true); setLost('')
    try { choose(await placeHere()) } catch (e) { setLost((e as Error).message) } finally { setFinding(false) }
  }
  return (
    <div className="place">
      <label htmlFor={id}>{label}</label>
      <div className="place-box">
        <input
          id={id} value={value.name} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" maxLength={80} role="combobox" aria-expanded={show}
          aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={hot >= 0 && show ? `${id}-${hot}` : undefined} placeholder={placeholder}
          onFocus={(e) => { setUsed(true); setOpen(true); onFocus?.(); if (picked) e.target.select() }} onBlur={() => setOpen(false)}
          onChange={(e) => {
            setLost(''); setOpen(true); setHot(-1)
            // Editing a chosen place lets go of its pin; a pin you placed yourself stays put.
            onChange(picked ? { name: e.target.value } : { ...value, name: e.target.value })
          }}
          onKeyDown={(e) => {
            if (!hits.length || !show) return
            if (e.key === 'ArrowDown') { e.preventDefault(); setHot((hot + 1) % hits.length) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHot((hot - 1 + hits.length) % hits.length) }
            else if (e.key === 'Enter') { e.preventDefault(); choose(hits[Math.max(0, hot)]) }
            else if (e.key === 'Escape') setOpen(false)
          }}
        />
        {locate && <button type="button" className="place-here" aria-label="Use my location" title="Use my location" disabled={finding} onClick={() => void here()}><LocateFixed aria-hidden size={19} className={finding ? 'seeking' : ''} /></button>}
        <AnimatePresence initial={false}>
          {onClear && <motion.button key="x" type="button" className="place-clear" aria-label="Clear both places" title="Clear both" onMouseDown={(e) => e.preventDefault()} onClick={(e) => onClear(e.detail === 0)}
            initial={{ scale: 0, rotate: -120 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: -90, transition: { duration: 0.2 } }} transition={{ type: 'spring', stiffness: 420, damping: 22 }}><span><X aria-hidden size={10} strokeWidth={3.5} /></span></motion.button>}
        </AnimatePresence>
      </div>
      {lost && <p className="place-lost" role="status">{lost}</p>}
      {show && (
        <div className="place-list">
          <ul id={`${id}-list`} role="listbox" aria-label="Suggestions">
            {hits.map((p, i) => (
              <li key={`${p.name}${p.lat}${p.lng}`} id={`${id}-${i}`} role="option" aria-selected={i === hot} onMouseDown={(e) => { e.preventDefault(); choose(p) }}>
                <MapPin aria-hidden size={18} /><span><b>{p.title ?? p.name}</b><small>{p.detail ?? countryName(p.country)}</small></span>
                {around && <em>{Math.round(away(around, [p.lat, p.lng]))} km</em>}
              </li>
            ))}
          </ul>
          {!hits.length && <p>No match yet. Try the nearest junction, school or town.</p>}
        </div>
      )}
    </div>
  )
}
