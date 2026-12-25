import { useState, type ReactNode } from 'react'

export function Problem({ children }: { children?: ReactNode }) {
  return children ? <p className="problem" role="alert">{children}</p> : null
}

/** Asks "sure?" in place before doing something that cannot be undone. */
export function SureButton({ children, sure, onSure, disabled, keep = 'Keep it' }: {
  children: ReactNode; sure: string; onSure: () => void; disabled?: boolean; keep?: string
}) {
  const [asking, setAsking] = useState(false)
  if (!asking) return <button type="button" className="btn quiet" disabled={disabled} onClick={() => setAsking(true)}>{children}</button>
  return (
    <span className="sure">
      <button type="button" className="btn danger" disabled={disabled} onClick={() => { setAsking(false); onSure() }}>{sure}</button>
      <button type="button" className="btn quiet" onClick={() => setAsking(false)}>{keep}</button>
    </span>
  )
}

/** Seats drawn as seats: filled ones are taken. */
export function Seats({ total, taken, picked = 0 }: { total: number; taken: number; picked?: number }) {
  return (
    <span className="seats" role="img" aria-label={`${total - taken} of ${total} seats free`}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < taken ? 'taken' : i < taken + picked ? 'picked' : ''} />
      ))}
    </span>
  )
}

export function Stepper({ value, min, max, onChange, label }: {
  value: number; min: number; max: number; onChange: (n: number) => void; label: string
}) {
  return (
    <span className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label="Fewer" disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="More" disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </span>
  )
}
