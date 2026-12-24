import { useState } from 'react'
import { Car } from './Car'
import { Field } from './Flow'
import { BODIES, bodyOf, join, paintOf, PAINTS, split } from '../lib/car'
import './car.css'

/** Builds the owner's car in front of them: pick the paint, type the model, and the drawing follows. */
export function CarField({ value, onChange }: { value: string; onChange: (car: string) => void }) {
  const [c, setC] = useState(() => split(value))
  const text = join(c), shown = bodyOf(text), paint = paintOf(text)
  const set = (part: Partial<typeof c>) => { const next = { ...c, ...part }; setC(next); onChange(next.model.trim() || next.paint ? join(next) : '') }
  return (
    <div className="car-field">
      <div className="car-stage"><Car key={shown} car={text} /></div>
      <div className="paints" role="group" aria-label="Colour">{PAINTS.map((p) => (
        <button key={p.name} type="button" aria-label={p.name} title={p.name} aria-pressed={paint?.name === p.name} style={{ background: p.hex }} onClick={() => set({ paint: p.name })} />))}</div>
      <p className="hint paint-name" aria-live="polite">{paint ? paint.name : 'Pick your car’s colour'}</p>
      <Field label="Make and model" maxLength={40} value={c.model} good={c.model.trim().length > 1} help="Such as Toyota Corolla." onChange={(e) => set({ model: e.target.value })} />
      {c.model.trim().length > 1 && <div className="chips shapes" role="group" aria-label="Shape">{BODIES.map(([b, name]) => <button key={b} type="button" aria-pressed={shown === b} onClick={() => set({ body: b })}>{name}</button>)}</div>}
    </div>
  )
}
