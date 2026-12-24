import { useEffect, useState } from 'react'

type Prompt = Event & { prompt: () => Promise<void> }
let saved: Prompt | null = null
const tell = new Set<() => void>()
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); saved = e as Prompt; tell.forEach((f) => f()) })
window.addEventListener('appinstalled', () => { saved = null; tell.forEach((f) => f()) })

const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const isApple = /iphone|ipad/i.test(navigator.userAgent)

/** Offers to put Togethere on the home screen, where the browser supports it. */
export function Install() {
  const [, redraw] = useState(0)
  useEffect(() => { const f = () => redraw((n) => n + 1); tell.add(f); return () => { tell.delete(f) } }, [])
  if (installed() || (!saved && !isApple)) return null
  return (
    <div className="install">
      <p><b>Keep Togethere on your home screen.</b> {saved ? 'It opens like any other app.' : 'Tap Share in Safari, then “Add to Home Screen”.'}</p>
      {saved && <button type="button" className="btn" onClick={() => void saved?.prompt()}>Install</button>}
    </div>
  )
}

export function useOnline() {
  const [on, set] = useState(navigator.onLine)
  useEffect(() => {
    const f = () => set(navigator.onLine)
    window.addEventListener('online', f); window.addEventListener('offline', f)
    return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f) }
  }, [])
  return on
}
