// A page left open keeps running the version it was opened with. This notices when a
// newer one is live and moves over to it, at a moment when nobody loses anything.
const FOR = 'togethere:moved-to'
const files = (html: string) => /\/assets\/index-[\w-]+\.js/.exec(html)?.[0]
const mine = import.meta.env.PROD ? files(document.head.innerHTML) : undefined
let newer = '', looked = Date.now()

function move() {
  try { if (sessionStorage.getItem(FOR) === newer) return; sessionStorage.setItem(FOR, newer) } catch { return } // once per version, never in a circle
  location.reload()
}
/** Only pages that just show things, with nothing typed and nothing open. */
const nothingToLose = () => /^\/(find|mine|chats)?$/.test(location.pathname) && !document.querySelector('dialog[open]')
  && ![...document.querySelectorAll<HTMLInputElement>('input, textarea')].some((f) => f.value)

async function look() {
  if (document.hidden || !mine) return
  if (!newer && Date.now() - looked > 60_000) {
    looked = Date.now()
    const live = files(await fetch('/', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''), () => ''))
    if (live && live !== mine) newer = live
  }
  if (newer && nothingToLose()) move()
}

export function stayFresh() {
  document.addEventListener('visibilitychange', () => void look())
  setInterval(() => void look(), 5 * 60_000)
  // A part of the old version that is no longer there: start again with the new one.
  addEventListener('vite:preloadError', () => { if (!navigator.onLine) return; newer ||= 'missing'; move() })
}
/** Called on every change of page, which is a natural moment to move over. */
export const movedPage = () => { if (newer) move() }
