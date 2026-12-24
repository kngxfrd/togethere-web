import { useId, useState } from 'react'
import { PLACES, type Place } from '../lib/places'

/** Type a town, or type any spot and place its pin on the map. */
export function PlaceInput({ label, value, onChange, onFocus }: {
  label: string; value: { name: string }; onChange: (p: Place | { name: string }) => void; onFocus?: () => void
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [hot, setHot] = useState(-1)
  const q = value.name.trim().toLowerCase()
  const hits = PLACES.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 6)
  const show = open && hits.length > 0 && !(hits.length === 1 && hits[0].name === value.name)
  const choose = (p: Place) => { onChange(p); setOpen(false); setHot(-1) }
  return (
    <div className="place">
      <label htmlFor={id}>{label}</label>
      <input
        id={id} value={value.name} autoComplete="off" maxLength={80} role="combobox" aria-expanded={show}
        aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={hot >= 0 && show ? `${id}-${hot}` : undefined}
        placeholder="Town, campus or junction"
        onFocus={() => { setOpen(true); onFocus?.() }} onBlur={() => setOpen(false)}
        onChange={(e) => {
          const exact = PLACES.find((p) => p.name.toLowerCase() === e.target.value.trim().toLowerCase())
          onChange(exact ?? { ...value, name: e.target.value }); setOpen(true); setHot(-1)
        }}
        onKeyDown={(e) => {
          if (!show) return
          if (e.key === 'ArrowDown') { e.preventDefault(); setHot((hot + 1) % hits.length) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHot((hot - 1 + hits.length) % hits.length) }
          else if (e.key === 'Enter' && hot >= 0) { e.preventDefault(); choose(hits[hot]) }
          else if (e.key === 'Escape') setOpen(false)
        }}
      />
      {show && (
        <ul id={`${id}-list`} role="listbox" className="place-list">
          {hits.map((p, i) => (
            <li key={p.name} id={`${id}-${i}`} role="option" aria-selected={i === hot}
              onMouseDown={(e) => { e.preventDefault(); choose(p) }}>{p.name}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
