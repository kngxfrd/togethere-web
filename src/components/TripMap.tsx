import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type MapTrip = {
  id: number; label: string
  from: [number, number] | null; to: [number, number] | null
}
type Props = {
  trips: MapTrip[]
  active?: number | null
  onPick?: (id: number) => void
  onTap?: (lat: number, lng: number) => void
}

const pin = (cls: string, text = '') =>
  L.divIcon({ className: '', html: `<span class="pin ${cls}"></span>${text}`, iconSize: [22, 22], iconAnchor: [11, 11] })

export function TripMap({ trips, active, onPick, onTap }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const cb = useRef({ onPick, onTap })
  cb.current = { onPick, onTap }

  useEffect(() => {
    const m = L.map(el.current!, { scrollWheelZoom: false, zoomControl: false }).setView([7.2, -1.1], 6)
    L.control.zoom({ position: 'bottomright' }).addTo(m)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m)
    m.on('click', (e) => cb.current.onTap?.(e.latlng.lat, e.latlng.lng))
    layer.current = L.layerGroup().addTo(m)
    map.current = m
    const watch = new ResizeObserver(() => m.invalidateSize())
    watch.observe(el.current!)
    return () => { watch.disconnect(); m.remove() }
  }, [])

  const key = JSON.stringify(trips)
  useEffect(() => {
    const g = layer.current!, m = map.current!
    g.clearLayers()
    const all: [number, number][] = []
    for (const t of trips) {
      const on = active == null || active === t.id
      if (t.from && t.to) {
        L.polyline([t.from, t.to], { color: '#15161a', weight: on ? 9 : 4, opacity: on ? 1 : 0.35 }).addTo(g)
        if (on) L.polyline([t.from, t.to], { color: '#ffbe0b', weight: 2.5, dashArray: '9 9' }).addTo(g)
      }
      for (const [spot, cls] of [[t.from, 'from'], [t.to, 'to']] as const) {
        if (!spot) continue
        all.push(spot)
        // The place name comes from users, so it is set as text, never as HTML.
        const tip = document.createElement('span')
        tip.textContent = t.label
        L.marker(spot, { icon: pin(cls + (on ? '' : ' dim')), keyboard: false }).bindTooltip(tip)
          .on('click', () => cb.current.onPick?.(t.id)).addTo(g)
      }
    }
    if (all.length > 1) m.fitBounds(L.latLngBounds(all), { padding: [44, 44], maxZoom: 13 })
    else if (all.length === 1) m.setView(all[0], 11)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, active])

  return <div ref={el} className="map" role="region" aria-label="Map of trips" />
}
