import { useEffect, useState } from 'react'
import { nameOf } from './geocode'
import { currencyIn } from './money'

export { homeCountry } from './dial'

/** `name` is what a trip shows; `title` and `detail` are how a search result reads. */
export type Place = { name: string; lat: number; lng: number; country?: string; title?: string; detail?: string }

// Suburbs, campuses and stations people name when they travel in Ghana, by city.
// Approximate centres: the pin can always be moved.
const SPOTS: Place[] = Object.entries({
  Accra: [['Circle', 5.5703, -0.2151], ['Madina', 5.6685, -0.1663], ['Kaneshie', 5.5669, -0.2364], ['Achimota', 5.6148, -0.2297], ['Kotoka International Airport', 5.6052, -0.1718], ['University of Ghana, Legon', 5.6506, -0.187], ['East Legon', 5.6358, -0.1614], ['Spintex', 5.6363, -0.0966], ['Dansoman', 5.55, -0.26], ['Lapaz', 5.607, -0.25], ['Osu', 5.556, -0.182], ['Labone', 5.566, -0.17], ['Cantonments', 5.58, -0.17], ['Dzorwulu', 5.613, -0.2], ['Tesano', 5.602, -0.228], ['Nungua', 5.601, -0.077], ['Tantra Hill', 5.66, -0.25], ['Haatso', 5.668, -0.2], ['Makola Market', 5.547, -0.206], ['37 Military Hospital', 5.588, -0.184]],
  Kumasi: [['KNUST', 6.6745, -1.5716], ['Adum', 6.6919, -1.6287], ['Kejetia', 6.6979, -1.6217], ['Tech Junction', 6.687, -1.574], ['Ayigya', 6.69, -1.572], ['Santasi', 6.67, -1.647], ['Bantama', 6.701, -1.634], ['Suame', 6.717, -1.633], ['Asokwa', 6.67, -1.605], ['Ahodwo', 6.666, -1.622], ['Kwadaso', 6.693, -1.664], ['Oforikrom', 6.688, -1.59], ['Asafo', 6.687, -1.615]],
  'Cape Coast': [['University of Cape Coast (UCC)', 5.1155, -1.2909], ['Adisadel College', 5.118, -1.262], ['Pedu Junction', 5.133, -1.277]],
}).flatMap(([city, list]) => list.map(([title, lat, lng]) => ({ name: `${title}, ${city}`, title, detail: `${city}, Ghana`, lat, lng, country: 'GH' }) as Place))

const load = {
  towns: () => import('./towns').then(({ TOWNS }): Place[] => TOWNS.split(';').map((row) => {
    const [name, country, lat, lng] = row.split('|')
    return { name, country, lat: Number(lat), lng: Number(lng) }
  }).filter((p) => p.country !== 'GH')), // Ghana has its own, fuller list
  ghana: () => import('./ghana-places').then(({ PLACES_GH, NEAR }): Place[] => PLACES_GH.split(';').map((row) => {
    const [title, lat, lng, n] = row.split('|'), near = NEAR[parseInt(n)], beside = n.endsWith('+')
    return { title, name: near ? `${title}, ${beside ? '' : 'near '}${near}` : title, detail: near ? `${beside ? '' : 'near '}${near}, Ghana` : 'Ghana', country: 'GH', lat: Number(lat), lng: Number(lng) }
  })),
}
let all: Promise<Place[]> | null = null
/** Every place we carry ourselves, so search works even when the live one does not. */
export const places = () => (all ??= Promise.all([load.towns(), load.ghana()]).then(([t, g]) => [...t, ...SPOTS, ...g]).catch(() => { all = null; return SPOTS }))

/** About 25,000 places, fetched the first time someone starts to search. */
export function usePlaces(wanted: boolean) {
  const [list, set] = useState<Place[]>(SPOTS)
  useEffect(() => { if (!wanted) return; let on = true; void places().then((p) => { if (on) set(p) }); return () => { on = false } }, [wanted])
  return list
}

/** Lower case without accents, so "Sao Paulo" finds "São Paulo". */
export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const countries = new Intl.DisplayNames('en', { type: 'region' })
export const countryName = (code?: string) => (code ? countries.of(code) ?? code : '')

const text = new WeakMap<Place, [string, string]>()
const read = (p: Place) => { let t = text.get(p); if (!t) text.set(p, t = [plain(p.title ?? p.name), plain(`${p.name} ${p.detail ?? ''} ${countryName(p.country)}`)]); return t }

/** How many letters `a` is away from the start of `b`, up to 3. */
function off(a: string, b: string) {
  if (a[0] !== b[0]) return 3
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= Math.min(b.length, a.length + 2); j++) next[j] = Math.min((row[j] ?? 9) + 1, next[j - 1] + 1, (row[j - 1] ?? 9) + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return Math.min(...row.slice(Math.max(0, a.length - 1)))
}

/** Best matches first. Every word must appear; nearer and same-country places win ties. */
export function search(list: Place[], q: string, { home, around }: { home?: string; around?: [number, number] | null } = {}) {
  const whole = plain(q).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), words = whole.split(' ')
  if (!whole) return []
  const best: [number, Place][] = []
  const near = (p: Place) => (home && p.country === home ? -1.5 : 0) + (/^(near )?(Accra|Kumasi), /.test(p.detail ?? '') || p.detail === 'Ghana' ? -0.4 : 0) + (around ? Math.min(2, away(around, [p.lat, p.lng]) / 250) : 0)
  for (const p of list) {
    const [title, full] = read(p)
    if (!words.every((w) => full.startsWith(w) || full.includes(` ${w}`) || full.includes(`(${w}`))) continue
    best.push([(title === whole ? 0 : title.startsWith(whole) ? 1 : title.includes(` ${whole}`) ? 2 : title.startsWith(words[0]) ? 2.5 : 5) + near(p), p])
  }
  // Nothing? Forgive a slip or two in the spelling.
  if (!best.length && words[0].length > 3) for (const p of list) {
    const slips = off(words[0], read(p)[0])
    if (slips <= (words[0].length > 6 ? 2 : 1)) best.push([slips * 2 + near(p), p])
  }
  const said = new Set<string>()
  return best.sort((a, b) => a[0] - b[0]).map(([, p]) => p).filter((p) => { const k = `${p.title ?? p.name}|${p.detail ?? p.country}`; return !said.has(k) && said.add(k) }).slice(0, 7)
}

export const away = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180
  const h = Math.sin(((b[0] - a[0]) * r) / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(((b[1] - a[1]) * r) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
/** The town a spot is in or beside, if there is one within 25 km. */
export async function nearestTown(spot: [number, number]) {
  let best: Place | null = null, d = 25
  for (const p of await places()) { const n = away(spot, [p.lat, p.lng]); if (n < d) { d = n; best = p } }
  return best
}
/** Tells which country a spot is in, going by the closest town we know. Close to a border it can be out. */
export async function countryFinder() {
  const list = await places()
  if (list === SPOTS) throw new Error('We could not load the list of towns. Check your connection and try again.')
  const seen = new Map<string, string>()
  return (lat: number, lng: number) => {
    const key = `${lat},${lng}`, had = seen.get(key)
    if (had !== undefined) return had
    const squeeze = Math.cos((lat * Math.PI) / 180)
    let best = '', d = Infinity
    for (const p of list) {
      const up = p.lat - lat; if (up * up >= d) continue
      const across = (((p.lng - lng + 540) % 360) - 180) * squeeze, n = up * up + across * across
      if (n < d) { d = n; best = p.country ?? '' }
    }
    seen.set(key, best)
    return best
  }
}
export const localCurrency = (p: { country?: string }) => (p.country ? currencyIn(p.country) : undefined)

/** Asks the browser where we are. Only ever called after a press. */
export const whereAmI = () => new Promise<[number, number]>((ok, no) => {
  const off = () => no(new Error('We could not get your location. Allow it in your browser, or type a town instead.'))
  if (!navigator.geolocation) return off()
  navigator.geolocation.getCurrentPosition((p) => ok([p.coords.latitude, p.coords.longitude]), off, { timeout: 10_000, maximumAge: 300_000 })
})

/** Where we are, with the best name we can find for it. */
export async function placeHere(): Promise<Place> {
  const [lat, lng] = await whereAmI()
  return nameSpot(lat, lng, 'My location')
}
export async function nameSpot(lat: number, lng: number, otherwise: string): Promise<Place> {
  const live = await nameOf(lat, lng).catch(() => null)
  if (live) return { ...live, lat, lng }
  const town = await nearestTown([lat, lng])
  return { name: town ? town.name : otherwise, lat, lng, country: town?.country ?? '' }
}
