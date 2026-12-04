/**
 * Place search via Nominatim (OpenStreetMap). No key, no account.
 * Please keep requests light: results are debounced and cached in memory.
 */
const cache = new Map()

export async function searchPlaces(query, { signal } = {}) {
  const q = query.trim()
  if (q.length < 2) return []
  if (cache.has(q)) return cache.get(q)

  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('q', q)
  url.searchParams.set('limit', '6')
  url.searchParams.set('addressdetails', '0')
  url.searchParams.set('accept-language', navigator.language || 'en')

  const response = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' }
  })
  if (!response.ok) throw new Error(`Place search failed (HTTP ${response.status}).`)
  const results = await response.json()
  const places = results.map((r) => ({
    lat: Number(r.lat),
    lng: Number(r.lon),
    name: r.name || r.display_name,
    detail: r.display_name
  }))
  cache.set(q, places)
  if (cache.size > 60) cache.delete(cache.keys().next().value)
  return places
}
