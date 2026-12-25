import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowLeft, Check, CheckCheck, Clock3, Image as Picture, MapPin, Phone, SendHorizontal, X } from 'lucide-react'
import { api, clock, dayName, shortDay, useAction, usePoll, type ChatRow, type Message } from '../lib/data'
import { shrink, src, type Shot } from '../lib/photo'
import { Loader } from './Loader'
import { Problem, SureButton } from './ui'

const PAGE = 60
const RIDER_IDEAS = ['Hi, is there still room?', 'Where would be a good place to meet?', 'Can I bring one bag?']
const DRIVER_IDEAS = ['Hi! Where are you setting off from?', 'Where would you like to meet?', 'One small bag is fine.']

// ----------------------------------------------------------- one message

/** A place is sent as plain text, geo:5.603,-0.187, and drawn as a card. */
const PLACE = /^geo:(-?\d{1,2}\.\d{1,6}),(-?\d{1,3}\.\d{1,6})$/
export const preview = (body: string, photo: boolean) => (photo ? body || 'Picture' : PLACE.test(body) ? 'Location' : body)

function Words({ children }: { children: string }) {
  return <>{children.split(/(https?:\/\/[^\s<>"]+)/g).map((part, i) => (i % 2 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow">{part}</a> : part))}</>
}

const seenPhotos = new Map<number, string>()
function Photo({ id, w, h, alt, onOpen }: { id: number; w: number; h: number; alt: string; onOpen: (src: string) => void }) {
  const [data, setData] = useState(seenPhotos.get(id))
  const [failed, setFailed] = useState(false)
  const load = useCallback(() => {
    setFailed(false)
    api.photo(id).then((d) => { if (!d) throw new Error(); seenPhotos.set(id, d); setData(d) }).catch(() => setFailed(true))
  }, [id])
  useEffect(() => { if (!seenPhotos.has(id)) load() }, [id, load])
  return (
    <button type="button" className="shot" style={{ aspectRatio: `${w} / ${Math.min(h, w * 1.35)}`, width: Math.min(280, w, (300 * w) / Math.min(h, w * 1.35)) }}
      aria-label={failed ? 'Load the picture again' : `Open picture${alt ? `: ${alt}` : ''}`} onClick={() => (data ? onOpen(data) : failed && load())}>
      {data ? <img src={src(data)} alt={alt || 'Picture'} /> : failed ? <span>Tap to load again</span> : null}
    </button>
  )
}

/** A picture on its own, over the whole screen. */
function Viewer({ data, onClose }: { data: string; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => { box.current?.showModal() }, [])
  return (
    <dialog ref={box} className="viewer" aria-label="Picture" onClose={onClose} onClick={() => box.current?.close()}>
      <img src={src(data)} alt="" />
      <button type="button" className="ic" aria-label="Close picture"><X aria-hidden /></button>
    </dialog>
  )
}

// ----------------------------------------------------- messages on the way

type Draft = { key: number; body: string; shot?: Shot; failed?: string; at: string }
let keys = 0

/** Loads what is new every few seconds and keeps what is already here. */
function useThread(id: number) {
  const kept = useRef<Message[]>([])
  const [older, setOlder] = useState(false)
  const poll = usePoll(async () => {
    const last = kept.current.at(-1)?.id
    const [fresh, theirs] = await Promise.all([last ? api.messagesAfter(id, last) : api.messages(id, PAGE), api.reads(id)])
    if (!last) setOlder(fresh.length === PAGE)
    const have = new Set(kept.current.map((m) => m.id))
    const add = fresh.filter((m) => !have.has(m.id))
    if (add.length) kept.current = [...kept.current, ...add]
    return { messages: kept.current, reads: theirs }
  }, [id], 3000)
  const more = async () => {
    const got = await api.messages(id, PAGE, kept.current[0]?.id)
    kept.current = [...got, ...kept.current]; setOlder(got.length === PAGE)
    await poll.refresh()
  }
  return { ...poll, older, more }
}

/** One conversation, full height, like any messaging app. Mount it with a key per chat. */
export function Thread({ chat, uid, onChange }: { chat: ChatRow; uid: string; onChange: () => Promise<void> }) {
  const id = chat.request_id
  const first = chat.name.split(' ')[0]
  const { data, error, loading, refresh, older, more } = useThread(id)
  const { busy, error: failed, act, setError } = useAction()
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [text, setText] = useState('')
  const [shot, setShot] = useState<Shot | null>(null)
  const [readying, setReadying] = useState(false) // a picture is being made small enough to send
  const [place, setPlace] = useState<string | null>(null)
  const [view, setView] = useState<string | null>(null)
  const [below, setBelow] = useState(false)
  const [phone, setPhone] = useState<string | null>(null)
  const log = useRef<HTMLDivElement>(null), field = useRef<HTMLTextAreaElement>(null), file = useRef<HTMLInputElement>(null)
  const stuck = useRef(true), queue = useRef<Promise<unknown>>(Promise.resolve())
  const messages = data?.messages ?? []
  const lastId = messages.at(-1)?.id
  const theirRead = data?.reads.find((r) => r.user_id !== uid)?.last_id ?? 0
  const open = chat.open
  // The ride is off or over, but the two of them can go on talking.
  const off = !chat.rode ? '' : chat.status === 'withdrawn' ? (chat.driving ? `${first} gave up the seat.` : 'You gave up your seat.') : chat.trip_status === 'cancelled' ? 'This ride was cancelled.' : chat.trip_status === 'completed' ? 'This ride is over.' : ''
  const active = ['open', 'departed'].includes(chat.trip_status)

  // The phone's keyboard shrinks what can be seen but not the page, so follow it.
  useEffect(() => {
    const v = window.visualViewport, root = document.documentElement
    if (!v) return
    let tallest = 0, wide = v.width
    const fit = () => {
      if (v.width !== wide) { wide = v.width; tallest = 0 } // the phone was turned
      tallest = Math.max(tallest, v.height)
      root.classList.toggle('typing', v.height < tallest - 120) // the keyboard is up
      root.style.setProperty('--see', `${v.height}px`); root.style.setProperty('--see-top', `${v.offsetTop}px`); if (stuck.current) log.current?.scrollTo({ top: 1e9 })
    }
    fit(); v.addEventListener('resize', fit); v.addEventListener('scroll', fit)
    return () => { v.removeEventListener('resize', fit); v.removeEventListener('scroll', fit); root.classList.remove('typing'); root.style.removeProperty('--see'); root.style.removeProperty('--see-top') }
  }, [])
  useEffect(() => { document.documentElement.classList.add('in-chat'); return () => document.documentElement.classList.remove('in-chat') }, [])
  useEffect(() => { if (chat.status === 'accepted' && active) api.contact(id).then((c) => setPhone(c?.phone ?? null), () => {}) }, [id, chat.status, active])
  useEffect(() => { if (lastId && !document.hidden && lastId > (data?.reads.find((r) => r.user_id === uid)?.last_id ?? 0)) api.read(id, lastId).then(onChange, () => {}) }, [id, lastId]) // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => { if (stuck.current) log.current?.scrollTo({ top: 1e9 }); else if (lastId) setBelow(true) }, [lastId, drafts.length, loading, shot, place])
  useLayoutEffect(() => { const f = field.current; if (f) { f.style.height = '0'; f.style.height = `${Math.min(132, f.scrollHeight)}px` } }, [text])
  const onScroll = () => { const l = log.current!; stuck.current = l.scrollHeight - l.scrollTop - l.clientHeight < 80; if (stuck.current) setBelow(false) }
  const toEnd = () => { stuck.current = true; setBelow(false); log.current?.scrollTo({ top: 1e9, behavior: 'smooth' }) }

  const deliver = (d: Draft) => {
    setDrafts((all) => [...all.filter((x) => x.key !== d.key), { ...d, failed: undefined }])
    // One at a time, so messages arrive in the order they were written.
    queue.current = queue.current.then(async () => {
      try {
        if (d.shot) { const got = await api.sendPhoto(id, d.shot, d.body); seenPhotos.set(got, d.shot.data) }
        else await api.say(id, d.body)
        await refresh()
        setDrafts((all) => all.filter((x) => x.key !== d.key))
        void onChange()
      } catch (e) { setDrafts((all) => all.map((x) => (x.key === d.key ? { ...x, failed: (e as Error).message } : x))) }
    })
  }
  const send = () => {
    const body = text.trim()
    if (readying || (!body && !shot && !place)) return
    stuck.current = true
    const at = new Date().toISOString()
    if (place) deliver({ key: ++keys, body: place, at })
    if (shot || body) deliver({ key: ++keys, body, shot: shot ?? undefined, at })
    setText(''); setShot(null); setPlace(null); field.current?.focus()
  }
  const pick = (f?: Blob | null) => { if (f) void act(async () => { setReadying(true); try { setShot(await shrink(f)) } finally { setReadying(false) } field.current?.focus() }) }
  const onPaste = (e: ClipboardEvent) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); pick(f) } }
  const locate = () => void act(() => new Promise<void>((ok, no) => {
    if (!navigator.geolocation) return no(new Error('This browser cannot share a location.'))
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => { setPlace(`geo:${c.latitude.toFixed(5)},${c.longitude.toFixed(5)}`); ok() },
      (e) => no(new Error(e.code === 1 ? 'Location is turned off for this site. Allow it in your browser, then try again.' : 'Your location could not be found. Try again outside.')),
      { enableHighAccuracy: true, timeout: 12000 })
  }))
  const answer = (yes: boolean) => void act(async () => { await api.answer(id, yes); await onChange() })

  const bubble = (key: string, mine: boolean, body: string, picture: ReactNode, foot: ReactNode, tail: boolean, extra = '') => {
    const at = picture ? null : PLACE.exec(body)
    return (
      <li key={key} className={`msg ${mine ? 'me' : ''} ${tail ? 'tail' : ''} ${picture ? 'pic' : ''} ${extra}`}>
        {picture}
        {at ? <a className="spot" href={`https://www.google.com/maps/search/?api=1&query=${at[1]},${at[2]}`} target="_blank" rel="noopener noreferrer"><i aria-hidden="true"><MapPin /></i><span><b>{mine ? 'Your location' : `${first}’s location`}</b><small>Open in maps</small></span></a>
          : body && <p><Words>{body}</Words></p>}
        <span className="foot">{foot}</span>
      </li>
    )
  }

  let day = ''
  return (
    <section className="thread" aria-label={`Chat with ${chat.name}`}>
      <header className="thread-top">
        <Link className="ic back" to="/chats" aria-label="Back to chats"><ArrowLeft aria-hidden /></Link>
        <Link className="who" to={`/trips/${chat.trip_id}`}>
          <i className="face" aria-hidden="true">{chat.name.charAt(0).toUpperCase()}</i>
          <span><b>{chat.name}</b><small>{shortDay(chat.departs_at)} {clock(chat.departs_at)}, {chat.origin} to {chat.destination}</small></span>
        </Link>
        {phone && <a className="ic" href={`tel:${phone.replace(/ /g, '')}`} aria-label={`Call ${first}`}><Phone aria-hidden /></a>}
      </header>

      {chat.status === 'asked' && chat.trip_status === 'open' && <div className="thread-ask">
        {chat.driving ? <><p><b>{first} would like {chat.seats === 1 ? 'a seat' : `${chat.seats} seats`}</b></p>
          <div className="row"><button className="btn" disabled={busy} onClick={() => answer(true)}>Say yes</button><SureButton sure="Decline" disabled={busy} onSure={() => answer(false)}>Not this time</SureButton></div></>
          : <p>Waiting for {first} to say yes. You can talk while you wait.</p>}
      </div>}

      {off && open && <div className="thread-ask"><p>{off} You can still text each other.</p>
        <SureButton sure="End chat" keep="Keep it open" disabled={busy} onSure={() => void act(async () => { await api.endChat(id); await onChange() })}>End chat</SureButton></div>}

      <div className="thread-log" ref={log} onScroll={onScroll} tabIndex={0} role="log" aria-label="Messages">
        {loading ? <Loader label="Opening the chat" /> : <>
          {older && <button type="button" className="btn quiet earlier" disabled={busy} onClick={() => void act(async () => { const l = log.current!, was = l.scrollHeight - l.scrollTop; stuck.current = false; await more(); requestAnimationFrame(() => { l.scrollTop = l.scrollHeight - was; setBelow(false) }) })}>Earlier messages</button>}
          <ol>
            {messages.map((m, i) => {
              const mine = m.sender_id === uid, d = new Date(m.created_at).toDateString(), fresh = d !== day, next = messages[i + 1]
              day = d
              return [fresh && <li key={`d${m.id}`} className="day"><span>{dayName(m.created_at)}</span></li>,
                bubble(`m${m.id}`, mine, m.body, m.photo ? <Photo id={m.id} w={m.photo_w!} h={m.photo_h!} alt={m.body} onOpen={setView} /> : null,
                  <><time dateTime={m.created_at}>{clock(m.created_at)}</time>{mine && (theirRead >= m.id ? <CheckCheck className="seen" role="img" aria-label="Read" /> : <Check role="img" aria-label="Sent" />)}</>,
                  !next ? !(mine && drafts.length) : next.sender_id !== m.sender_id || new Date(next.created_at).toDateString() !== d)]
            })}
            {drafts.map((d, i) => bubble(`x${d.key}`, true, d.body, d.shot ? <span className="shot" style={{ aspectRatio: `${d.shot.w} / ${Math.min(d.shot.h, d.shot.w * 1.35)}`, width: Math.min(280, d.shot.w, (300 * d.shot.w) / Math.min(d.shot.h, d.shot.w * 1.35)) }}><img src={src(d.shot.data)} alt="Picture on its way" /></span> : null,
              d.failed ? <button type="button" className="retry" title={d.failed} onClick={() => deliver(d)}>Not sent. Try again</button> : <><time>{clock(d.at)}</time><Clock3 role="img" aria-label="Sending" /></>, i === drafts.length - 1, d.failed ? 'bad' : 'going'))}
          </ol>
          {!messages.length && !drafts.length && <div className="hush"><i className="face big" aria-hidden="true">{chat.name.charAt(0).toUpperCase()}</i><p>{off ? 'No messages yet.' : `Say hello to ${first}, get to know each other, and pick a meeting point.`}</p></div>}
        </>}
      </div>
      {below && <button type="button" className="new" onClick={toEnd}><ArrowDown aria-hidden size={16} />New message</button>}

      <footer className="thread-foot">
        <Problem>{failed ?? error}</Problem>
        {open ? <>
          {!loading && !off && !messages.some((m) => m.sender_id === uid) && !drafts.length && !text && !shot && !place && <div className="ideas" role="group" aria-label="Ideas">{(chat.driving ? DRIVER_IDEAS : RIDER_IDEAS).map((i) => <button key={i} type="button" onClick={() => { setText(i); field.current?.focus() }}>{i}</button>)}</div>}
          {(shot || place || readying) && <div className="ready">
            {readying && <span className="ready-wait" role="status">Getting your picture ready…</span>}
            {shot && !readying && <span className="ready-shot"><img src={src(shot.data)} alt="Your picture" /><button type="button" className="ic" aria-label="Remove picture" onClick={() => setShot(null)}><X aria-hidden /></button></span>}
            {place && <span className="ready-place"><MapPin aria-hidden /><span><b>Your location</b><small>{first} will see where you are right now.</small></span><button type="button" className="ic" aria-label="Remove location" onClick={() => setPlace(null)}><X aria-hidden /></button></span>}
          </div>}
          <form onSubmit={(e) => { e.preventDefault(); send() }}>
            <button type="button" className="ic" aria-label="Send a picture" title="Send a picture" disabled={busy} onClick={() => file.current?.click()}><Picture aria-hidden /></button>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
            <div className="write"><textarea ref={field} rows={1} value={text} maxLength={1000} aria-label="Message" placeholder={shot ? 'Add a caption' : 'Message'} onPaste={onPaste}
              onChange={(e) => { setText(e.target.value); if (failed) setError(null) }}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); send() } }} />
              {!text && !shot && !place && <button type="button" className="ic" aria-label="Send my location" title="Send my location" disabled={busy} onClick={locate}><MapPin aria-hidden /></button>}</div>
            <button className="ic go" aria-label="Send" disabled={readying || (!text.trim() && !shot && !place)}><SendHorizontal aria-hidden /></button>
          </form>
        </> : <p className="closed">{chat.rode ? 'This chat has ended' : <>This chat is closed{chat.status === 'declined' ? ', because the request was declined' : ', because the request was taken back'}</>}.</p>}
      </footer>
      {view && <Viewer data={view} onClose={() => setView(null)} />}
    </section>
  )
}
