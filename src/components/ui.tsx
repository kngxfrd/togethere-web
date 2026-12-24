import { useEffect, useRef, useState, type ReactNode } from 'react'

export function Problem({ children }: { children?: ReactNode }) {
  return children ? <p className="problem" role="alert">{children}</p> : null
}

/** Asks "sure?" in place before doing something that cannot be undone. */
export function SureButton({ children, sure, onSure, disabled }: {
  children: ReactNode; sure: string; onSure: () => void; disabled?: boolean
}) {
  const [asking, setAsking] = useState(false)
  if (!asking) return <button type="button" className="btn quiet" disabled={disabled} onClick={() => setAsking(true)}>{children}</button>
  return (
    <span className="sure">
      <button type="button" className="btn danger" disabled={disabled} onClick={() => { setAsking(false); onSure() }}>{sure}</button>
      <button type="button" className="btn quiet" onClick={() => setAsking(false)}>Keep it</button>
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

/** One conversation. `ideas` are first lines to tap when there is nothing said yet. */
export function Chat({ id, messages, uid, onSay, busy, title, ideas = [], closed }: {
  id: number; messages: { id: number; sender_id: string; body: string; created_at: string }[]; uid: string; onSay: (s: string) => Promise<boolean>; busy: boolean; title: string; ideas?: string[]; closed?: boolean
}) {
  const [text, setText] = useState('')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }) }, [messages.length])
  return (
    <section className="chat" id={`chat-${id}`}>
      <h3>{title}</h3>
      <div className="chat-log" ref={box} tabIndex={0} aria-label="Messages">
        {messages.length === 0 && <p className="hint">Say hello, get to know each other, and pick a meeting point.</p>}
        {messages.map((m) => <p key={m.id} className={m.sender_id === uid ? 'said me' : 'said'}>{m.body}<time dateTime={m.created_at}>{new Date(m.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</time></p>)}
      </div>
      {!closed && !messages.some((m) => m.sender_id === uid) && ideas.length > 0 && <div className="ideas" role="group" aria-label="Ideas">{ideas.map((i) => <button key={i} type="button" onClick={() => setText(i)}>{i}</button>)}</div>}
      {!closed && <form onSubmit={async (e) => { e.preventDefault(); if (text.trim() && await onSay(text.trim())) setText('') }}>
        <input value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} aria-label="Message" placeholder="Write a message" />
        <button className="btn" disabled={busy || !text.trim()}>Send</button>
      </form>}
    </section>
  )
}
