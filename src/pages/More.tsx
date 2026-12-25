import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Go } from '../components/Go'
import { SeatPlan } from '../components/SeatPlan'
import { Car } from '../components/Car'
import { api, clock, shortDay, type Next } from '../lib/data'
import { money } from '../lib/money'
import { want } from '../lib/wanted'

const OUT = [0.16, 1, 0.3, 1] as const
export type Doors = { find: string; post: string; postState?: object; findState?: object }

function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const still = useReducedMotion()
  return <motion.div className={className} initial={still ? false : { opacity: 0, y: 46 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.9, ease: OUT, delay }}>{children}</motion.div>
}

const STAGES = [
  { when: 'Before you ask', see: ['The driver’s name', 'Colour and model of the car', 'The price of a seat', 'Seats left and any note'], hid: 'Phone numbers and the number plate stay private.' },
  { when: 'Once you ask', see: ['A private chat opens', 'Get to know each other', 'Pick a meeting point'], hid: 'Nobody else can read it, and either of you can stop.' },
  { when: 'When the driver says yes', see: ['Your seat is saved', 'Each other’s phone number', 'The car’s number plate'], hid: 'Numbers close again when the trip ends.' },
  { when: 'At pickup', see: ['The rider reads out a four-digit code', 'The owner types it in to check them in', 'The car sets off once someone is aboard'], hid: 'Only the rider sees the code, never the owner.' },
]

const FAQ: [string, string][] = [
  ['Which countries does it work in?', 'Any of them. Search for an area, street, school or landmark, or drop a pin on the map. Each trip is priced in the currency its owner chooses, and we suggest the local one.'],
  ['How do I pay?', 'You pay the car owner directly, in whatever way you both choose. Togethere does not take payments, hold money or add a fee.'],
  ['Who sets the price?', 'The driver. They set one price per seat when they post the trip, and everyone sees it before asking. There is no bargaining.'],
  ['Can I talk to the driver first?', 'Yes. Asking for a seat opens a private chat, before anything is booked. Send messages, pictures or your location, get to know each other, ask about bags or stops, and choose where to meet.'],
  ['How does this help with traffic?', 'The car is making the trip anyway. Each seat that gets filled moves one more person without putting another vehicle on the road or another person in the queue.'],
  ['Can I give up my seat?', 'Yes, until the driver checks you in. The seat goes straight back on sale for someone else.'],
  ['What happens if the owner cancels?', 'The trip shows as cancelled on your trips page and any open requests close. You have not paid anything through Togethere, so there is nothing to refund.'],
  ['Who can post a ride?', 'Anyone with a car of their own. Add the colour, model and number plate to your profile, then post a trip up to 60 days ahead with one to eight seats.'],
  ['Do you check drivers?', 'No. We do not check licences, insurance or identity. Meet in a public place, match the number plate, and tell someone where you are going.'],
  ['Can I charge riders where I live?', 'Rules differ from country to country. Some places need a permit once you earn more than the trip costs you, and some insurers do not cover paid riders. Check both before you post.'],
  ['Is it hard to use?', 'No. The first time you sign in, a short tour shows you round the screen. You can take it again from the Me page.'],
]

/** The next rides people have really posted. Nothing here is made up, so it can be empty. */
function Leaving({ doors }: { doors: Doors }) {
  const box = useRef<HTMLElement>(null)
  const [trips, setTrips] = useState<Next[] | null>(null)
  useEffect(() => {
    const io = new IntersectionObserver(([v]) => { if (!v.isIntersecting) return; io.disconnect(); void (async () => api.nextTrips())().then(setTrips, () => setTrips([])) }, { rootMargin: '1800px' })
    io.observe(box.current!)
    return () => io.disconnect()
  }, [])
  const some = !!trips?.length
  return (
    <section ref={box} className="routes" id="routes">
      <Reveal className="routes-head"><h2>{some ? 'Leaving soon.' : 'Where are you off to?'}</h2><p>{some ? 'Real rides, posted by people with a seat to spare.' : 'Search any area, in any country, and see who is going.'}</p></Reveal>
      {some ? <ul>{trips!.map((t, i) => (
        <li key={i}><Link className="leaving" to={doors.find} state={doors.findState} onClick={() => want({ from: { name: t.origin }, to: { name: t.destination } })}>
          <span className="leaving-car"><Car car={t.car} /></span>
          <span className="leaving-way"><b>{t.origin} <span>to</span> {t.destination}</b><small>{shortDay(t.departs_at)} at {clock(t.departs_at)}, {t.seats_free} {t.seats_free === 1 ? 'seat' : 'seats'} left</small></span>
          <strong>{money(t.price, t.currency)}</strong>
        </Link></li>))}</ul>
        : <div className="leaving-none"><div className="leaving-car"><Car car="Yellow Hatchback" /></div><div><p>{trips ? 'No rides are posted right now. If you’re driving somewhere, yours could be the first.' : 'Looking for rides…'}</p><Go to={doors.post} state={doors.postState}>Post a ride</Go></div></div>}
    </section>
  )
}

const WHY = [
  ['Less pressure on public transport', 'Buses and shared cars fill up at the same hours every day. Each rider in a private car leaves a place for someone else.'],
  ['Fewer cars for the same journeys', 'Four people in one car take up the road space of one. That is space back for everyone behind them.'],
  ['Money for the driver', 'The fuel is already paid for. Riders who come along pay for their seats, straight to the person driving.'],
  ['People you would not have met', 'Classmates, neighbours, someone from the next town. A long road is shorter with company.'],
]

export function More({ doors }: { doors: Doors }) {
  const [open, setOpen] = useState(0)
  return (
    <>
      <section className="why" id="why">
        <Reveal><h2>The seats are already on the road.</h2></Reveal>
        <dl>{WHY.map(([t, d], i) => <Reveal key={t} delay={(i % 2) * 0.1}><dt>{t}</dt><dd>{d}</dd></Reveal>)}</dl>
      </section>

      <section className="sides" id="sides">
        <Reveal><h2>Which seat is yours?</h2></Reveal>
        <div className="sides-two">
          <Reveal className="side">
            <h3>I need a ride</h3>
            <ul><li>See who is going your way, and when</li><li>Know the price before you ask</li><li>Chat with the driver first</li><li>Meet people who travel your way</li></ul>
            <Go to={doors.find} state={doors.findState}>Find a ride</Go>
            <SeatPlan mine={3} />
          </Reveal>
          <Reveal className="side own" delay={0.1}>
            <h3>I have a car</h3>
            <ul><li>Share a trip you are already making</li><li>Earn from seats that would sit empty</li><li>Talk to riders, then choose who comes</li><li>Have company on the road</li></ul>
            <Go to={doors.post} state={doors.postState} dark>Post a ride</Go>
            <SeatPlan mine={0} />
          </Reveal>
        </div>
      </section>

      <section className="safe" id="safety">
        <Reveal><h2>You share a little, then a little more.</h2></Reveal>
        <ol>
          {STAGES.map((s, i) => (
            <li key={s.when}><Reveal delay={i * 0.12}>
              <h3>{s.when}</h3>
              <ul>{s.see.map((x) => <li key={x}>{x}</li>)}</ul>
              <p>{s.hid}</p>
            </Reveal></li>
          ))}
        </ol>
      </section>

      <Leaving doors={doors} />

      <section className="faq" id="questions">
        <Reveal className="faq-head"><h2>Good questions.</h2><p>Still unsure? Have a look round.</p><Link className="pill" to={doors.find} state={doors.findState}>Find a ride</Link></Reveal>
        <div className="faq-list">
          {FAQ.map(([q, a], i) => (
            <div key={q} className={open === i ? 'qa on' : 'qa'}>
              <h3><button type="button" aria-expanded={open === i} aria-controls={`a${i}`} onClick={() => setOpen(open === i ? -1 : i)}>{q}<i aria-hidden="true" /></button></h3>
              <div id={`a${i}`} className="qa-a" inert={open !== i || undefined}><p>{a}</p></div>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
