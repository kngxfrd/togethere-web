import { Link, useParams } from 'react-router-dom'
import { Check, CheckCheck, Image as Picture, MessageCircle } from 'lucide-react'
import { Loader } from '../components/Loader'
import { preview, Thread } from '../components/Thread'
import { Problem } from '../components/ui'
import { api, clock, dayName, usePoll, type ChatRow } from '../lib/data'
import { useSession } from '../lib/session'
import '../components/thread.css'

const when = (iso: string) => (dayName(iso) === 'Today' ? clock(iso) : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))
const about = (c: ChatRow) =>
  c.trip_status === 'cancelled' ? `Trip to ${c.destination} cancelled`
    : c.rode && c.status === 'withdrawn' ? `${c.driving ? 'Gave up the seat' : 'You gave up your seat'} to ${c.destination}`
    : c.status === 'accepted' ? `${c.driving ? 'Riding with you' : 'Your driver'} to ${c.destination}`
      : c.status === 'asked' ? `${c.driving ? 'Wants a seat' : 'You asked for a seat'} to ${c.destination}` : `Closed, to ${c.destination}`

/** Every conversation. On a phone a chat opens over the whole screen; with more room it opens beside the list. */
export function Chats() {
  const { uid } = useSession()
  const open = Number(useParams().id) || null
  const { data: chats, error, loading, refresh } = usePoll(() => api.chats(), [uid], 5000)
  if (loading) return <Loader label="Getting your chats" />
  const chat = chats?.find((c) => c.request_id === open)
  return (
    <div className={`chats ${open ? 'open' : ''}`}>
      <section className="chat-list" aria-label="Your chats">
        <h1>Chats</h1>
        <Problem>{error}</Problem>
        {chats?.length ? <ul className="talks">{chats.map((c) => (
          <li key={c.request_id}><Link to={`/chats/${c.request_id}`} aria-current={c.request_id === open ? 'page' : undefined} className={c.unread ? 'fresh' : ''}>
            <i className="face" aria-hidden="true">{c.name.charAt(0).toUpperCase()}</i>
            <span><b>{c.name}</b><small>{about(c)}</small>
              <span>{c.last_id ? <>{c.last_mine && (c.last_seen ? <CheckCheck className="seen" role="img" aria-label="Read" /> : <Check role="img" aria-label="Sent" />)}{c.last_photo && <Picture aria-hidden />}{preview(c.last_body!, c.last_photo!)}</> : c.rode && (c.status === 'withdrawn' || ['cancelled', 'completed'].includes(c.trip_status)) ? 'No messages yet.' : 'Say hello and pick a meeting point.'}</span></span>
            <span className="talk-end">{c.last_at && <time dateTime={c.last_at}>{when(c.last_at)}</time>}{c.unread > 0 && <em aria-label={`${c.unread} new`}>{c.unread > 99 ? '99+' : c.unread}</em>}</span>
          </Link></li>))}</ul>
          : chats && <div className="empty"><h2>No chats yet</h2><p>A chat opens as soon as you ask for a seat, or someone asks for one of yours.</p><Link className="btn" to="/find">Find a ride</Link></div>}
      </section>
      {chat ? <Thread key={chat.request_id} chat={chat} uid={uid!} onChange={refresh} />
        : open ? <div className="thread none"><h2>This chat is not here</h2><p>It may belong to another account.</p><Link className="btn" to="/chats">All chats</Link></div>
          : <div className="thread none idle" aria-hidden="true"><MessageCircle size={34} strokeWidth={1.6} /><p>Pick a chat to open it here.</p></div>}
    </div>
  )
}
