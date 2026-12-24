// Keeps the app's own files so it opens without a connection. Trips, offers and
// messages come from the backend's own address and are never stored here.
const CACHE = 'togethere-1'
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/icon.svg'])).then(() => self.skipWaiting())) })
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  if (request.mode === 'navigate') { // always try for the newest version first
    e.respondWith(fetch(request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('/', copy)) } return r }).catch(() => caches.match('/')))
    return
  }
  if (/^\/(assets|photos)\//.test(url.pathname)) // file names change when the files do
    e.respondWith(caches.match(request).then((hit) => hit ?? fetch(request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(request, copy)) } return r })))
})
