import type { CSSProperties } from 'react'
import type { Side } from '../lib/data'
import { money, stepOf } from '../lib/money'

type Props = {
  currency: string
  min: number
  max: number
  rider: number
  driver: number
  split?: number | null
  agreed?: boolean
  past?: { by: Side; price: number }[]
  /** Which side the viewer moves, if it is their turn. */
  drag?: Side
  onDrag?: (price: number) => void
  riderName: string
  driverName: string
  riderLabel?: string
  driverLabel?: string
}
const initial = (name: string) => name.trim().charAt(0).toUpperCase()

/**
 * A price between two people. Left is cheaper, right is dearer; each offer
 * brings them closer, and agreeing puts them side by side. The tick marks an
 * even split of what the trip costs.
 */
export function MeetLine(p: Props) {
  const at = (v: number) => 14 + 72 * Math.min(1, Math.max(0, (v - p.min) / Math.max(0.01, p.max - p.min)))
  const pos = (v: number) => ({ '--at': `${at(v)}%` }) as CSSProperties
  const cash = (n: number) => money(n, p.currency)
  const dragged = p.drag === 'rider' ? p.rider : p.driver
  return (
    <div className={`meet ${p.agreed ? 'is-agreed' : ''}`}>
      <div className="meet-line" />
      {p.past?.map((o, i) => <i key={i} className={`meet-past ${o.by}`} style={pos(o.price)} />)}
      {p.split ? <div className="meet-split" style={pos(p.split)}><span>{cash(p.split)} even split</span></div> : null}
      <div className="meet-who rider" style={pos(p.rider)}>
        <span className="meet-price"><b>{cash(p.rider)}</b><small>{p.agreed ? 'agreed' : p.riderLabel ?? 'You offer'}</small></span><strong>{initial(p.riderName)}</strong>
      </div>
      <div className="meet-who driver" style={pos(p.driver)}>
        <span className="meet-price"><b>{cash(p.driver)}</b><small>{p.driverLabel ?? 'Owner asks'}</small></span><strong>{initial(p.driverName)}</strong>
      </div>
      {p.drag && (
        <input type="range" className="meet-range" min={p.min} max={p.max} step={stepOf(p.max)} value={dragged}
          aria-label="Your price per seat" aria-valuetext={cash(dragged)} onChange={(e) => p.onDrag?.(Number(e.target.value))} />
      )}
    </div>
  )
}

export function priceRange(asking: number, split: number | null, prices: number[] = []) {
  const all = [asking, ...(split ? [split] : []), ...prices].map(Number)
  const top = Math.max(...all) * 1.04, s = stepOf(top), round = (n: number) => Math.round(n * s * 100) / 100
  return { min: Math.max(s, round(Math.floor((Math.min(...all, asking * 0.7) * 0.85) / s))), max: round(Math.ceil(top / s)) }
}
