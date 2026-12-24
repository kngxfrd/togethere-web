import type { Place } from './places'

// Street-level search from OpenStreetMap, through Photon. The public server is
// free for light use; point this at your own copy if Togethere gets busy.
const PHOTON = 'https://photon.komoot.io'

type Found = { geometry: { coordinates: [number, number] }; properties: Partial<Record<'name' | 'housenumber' | 'street' | 'locality' | 'district' | 'city' | 'county' | 'state' | 'country' | 'countrycode', string>> }

function toPlace({ geometry, properties: p }: Found): Place | null {
  const street = p.street && (p.housenumber ? `${p.housenumber} ${p.street}` : p.street)
  const own = p.name ?? street
  if (!own) return null
  const around = [p.name ? street : undefined, p.locality, p.district, p.city, p.county, p.state].filter((x, i, a): x is string => !!x && x !== own && a.indexOf(x) === i)
  const town = p.city ?? p.district ?? p.county
  return {
    name: (town && town !== own ? `${own}, ${town}` : own).slice(0, 80), title: own,
    detail: [...around.slice(0, 3), p.country].filter(Boolean).join(', '),
    lat: geometry.coordinates[1], lng: geometry.coordinates[0], country: p.countrycode?.toUpperCase() ?? '',
  }
}

async function ask(path: string, signal?: AbortSignal) {
  const res = await fetch(`${PHOTON}${path}`, { signal: signal ?? AbortSignal.timeout(6000) })
  if (!res.ok) throw new Error('search is busy')
  const { features } = (await res.json()) as { features: Found[] }
  return features.map(toPlace).filter((p): p is Place => !!p)
}

const seen = new Map<string, Place[]>()
/** Streets, areas, schools and landmarks. `around` puts nearby matches first. */
export async function geocode(text: string, around: [number, number] | null, signal: AbortSignal) {
  const q = new URLSearchParams({ q: text, limit: '7', lang: 'en' })
  if (around) { q.set('lat', around[0].toFixed(2)); q.set('lon', around[1].toFixed(2)); q.set('zoom', '10') }
  const key = q.toString(), old = seen.get(key)
  if (old) return old
  const list = await ask(`/api?${key}`, signal)
  seen.set(key, list)
  return list
}

/** What a spot is called, such as "Bush Road, Kumasi". */
export const nameOf = async (lat: number, lng: number) => (await ask(`/reverse?lat=${lat}&lon=${lng}&limit=1&lang=en`))[0] ?? null
