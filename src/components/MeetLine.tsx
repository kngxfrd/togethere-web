import type { CSSProperties } from 'react'
import { cedis, type Side } from '../lib/data'

type Props = {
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
  const at = (v: number) => 14 + 72 * Math.min(1, Math.max(0, (v - p.min) / Math.max(1, p.max - p.min)))
  const pos = (v: number) => ({ '--at': `${at(v)}%` }) as CSSProperties
  const dragged = p.drag === 'rider' ? p.rider : p.driver
  return (
    <div className={`meet ${p.agreed ? 'is-agreed' : ''}`}>
      <div className="meet-line" />
      {p.past?.map((o, i) => <i key={i} className={`meet-past ${o.by}`} style={pos(o.price)} />)}
      {p.split ? <div className="meet-split" style={pos(p.split)}><span>{cedis(p.split)} even split</span></div> : null}
      <div className="meet-who rider" style={pos(p.rider)}>
        <span className="meet-price"><b>{cedis(p.rider)}</b><small>{p.agreed ? 'agreed' : p.riderLabel ?? 'You offer'}</small></span><strong>{initial(p.riderName)}</strong>
      </div>
      <div className="meet-who driver" style={pos(p.driver)}>
        <span className="meet-price"><b>{cedis(p.driver)}</b><small>{p.driverLabel ?? 'Owner asks'}</small></span><strong>{initial(p.driverName)}</strong>
      </div>
      {p.drag && (
        <input type="range" className="meet-range" min={p.min} max={p.max} step={1} value={dragged}
          aria-label="Your price per seat" aria-valuetext={cedis(dragged)} onChange={(e) => p.onDrag?.(Number(e.target.value))} />
      )}
    </div>
  )
}

export function priceRange(asking: number, split: number | null, prices: number[] = []) {
  const all = [asking, ...(split ? [split] : []), ...prices].map(Number)
  return { min: Math.max(1, Math.floor(Math.min(...all, asking * 0.7) * 0.85)), max: Math.ceil(Math.max(...all) * 1.04) }
}
