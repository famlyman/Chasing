function cleanPoints(points) {
  return points
    .filter((p) => {
      const lat = Number(p?.lat)
      const lng = Number(p?.lng)
      return (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lng) <= 180 &&
        !(lat === 0 && lng === 0)
      )
    })
    .map((p) => ({
      lat: Number(p.lat),
      lng: Number(p.lng),
      ...(Number.isFinite(Number(p.t)) ? { t: Number(p.t) } : {}),
      ...(p.name ? { name: String(p.name).slice(0, 120) } : {})
    }))
}

function parseGpx(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.querySelector('parsererror')) throw new Error('That GPX file is not valid XML.')
  const root = doc.documentElement
  if (!root || root.localName.toLowerCase() !== 'gpx') throw new Error('That file is not a GPX file.')

  const byTag = (name) => Array.from(doc.getElementsByTagNameNS('*', name))
  const attr = (el, name) => {
    const raw = el.getAttribute(name)
    const value = Number(raw)
    return Number.isFinite(value) ? value : null
  }
  const textOf = (el, tag) => el.getElementsByTagNameNS('*', tag)[0]?.textContent?.trim() || ''

  // Extract GPX metadata
  const metadata = {
    name: textOf(root, 'name'),
    desc: textOf(root, 'desc'),
    author: textOf(root, 'author'),
    time: textOf(root, 'time'),
    keywords: textOf(root, 'keywords')
  }

  const pointsFrom = (tag, withTime = false) =>
    byTag(tag).map((el) => ({
      lat: attr(el, 'lat'),
      lng: attr(el, 'lon') ?? attr(el, 'lng'),
      name: textOf(el, 'name'),
      ...(withTime ? { t: Date.parse(textOf(el, 'time')) } : {})
    }))

  // Extract waypoints from rte (route) as well
  const routePoints = byTag('rte').flatMap(rte =>
    Array.from(rte.getElementsByTagNameNS('*', 'rtept')).map(el => ({
      lat: attr(el, 'lat'),
      lng: attr(el, 'lon') ?? attr(el, 'lng'),
      name: textOf(el, 'name')
    }))
  )

  return {
    pins: cleanPoints(pointsFrom('wpt').concat(routePoints)),
    track: cleanPoints(pointsFrom('trkpt', true).concat(pointsFrom('rtept', true))),
    metadata
  }
}

function num(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : null
}

function get(obj, keys) {
  if (!obj || typeof obj !== 'object') return undefined
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') return obj[key]
  }
  return undefined
}

/** Point from an object with lat/lng-style fields, including Google's E7 format. */
function explicitPoint(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null

  const lat = num(
    get(obj, ['lat', 'Lat', 'LAT', 'latitude', 'Latitude', 'LATITUDE'])
  )
  const lng = num(
    get(obj, ['lng', 'Lng', 'LNG', 'lon', 'Lon', 'LON', 'long', 'Long', 'longitude', 'Longitude', 'LONGITUDE'])
  )
  if (lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)) {
    return { lat, lng }
  }

  const latE7 = num(get(obj, ['latitudeE7', 'LatitudeE7']))
  const lngE7 = num(get(obj, ['longitudeE7', 'LongitudeE7']))
  if (latE7 != null && lngE7 != null) {
    const la = latE7 / 1e7
    const ln = lngE7 / 1e7
    if (Math.abs(la) <= 90 && Math.abs(ln) <= 180) return { lat: la, lng: ln }
  }

  return null
}

/** GeoJSON arrays are [longitude, latitude]. */
function pointFromArray(arr) {
  if (!Array.isArray(arr) || arr.length < 2) return null
  const lng = num(arr[0])
  const lat = num(arr[1])
  if (lat == null || lng == null) return null
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  if (lat === 0 && lng === 0) return null
  return { lat, lng }
}

const NESTED_POINT_KEYS = [
  'Geo Coordinates',
  'geo_coordinates',
  'geoCoordinates',
  'coordinates',
  'coords',
  'position',
  'point',
  'location',
  'Location'
]

/** Walk a small object tree looking for coordinates (Google nests them under Location). */
function findPoint(value, depth = 0) {
  if (!value || depth > 5) return null
  if (Array.isArray(value)) return pointFromArray(value)

  const direct = explicitPoint(value)
  if (direct) return direct

  if (typeof value === 'object') {
    for (const key of NESTED_POINT_KEYS) {
      const child = value[key]
      if (child && child !== value) {
        const found = findPoint(child, depth + 1)
        if (found) return found
      }
    }
  }
  return null
}

function fromMapsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl) return null
  let url = rawUrl
  try {
    url = decodeURIComponent(rawUrl)
  } catch {
    /* keep raw */
  }

  // ?q=35.9,-81.9  or  ?q=loc:35.9,-81.9
  let match = url.match(/[?&](?:q|query|ll|center)=(?:loc:)?(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/i)
  // .../@35.9,-81.9,15z
  if (!match) match = url.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/)
  // ...!3d35.9!4d-81.9
  if (!match) match = url.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/)

  if (!match) return null
  const lat = Number(match[1])
  const lng = Number(match[2])
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  if (lat === 0 && lng === 0) return null
  return { lat, lng }
}

function pickName(props, entry) {
  const location = get(props, ['Location', 'location'])
  const candidates = [
    get(props, ['Title', 'title', 'name', 'Name', 'NAME']),
    get(props, ['Business Name', 'business_name', 'businessName']),
    location && typeof location === 'object'
      ? get(location, ['Business Name', 'business_name', 'businessName', 'name', 'Name'])
      : undefined,
    get(props, ['address', 'Address', 'description', 'Description']),
    location && typeof location === 'object'
      ? get(location, ['Address', 'address', 'full_address', 'formatted_address'])
      : undefined,
    get(entry, ['Title', 'title', 'name', 'Name'])
  ]
  const found = candidates.find((value) => typeof value === 'string' && value.trim())
  return found ? found.trim() : ''
}

function featuresFrom(value) {
  if (Array.isArray(value)) return value
  if (!value || typeof value !== 'object') return []

  if (Array.isArray(value.features)) return value.features
  if (value.type === 'Feature' || value.geometry || value.coordinates || explicitPoint(value)) {
    return [value]
  }
  for (const key of ['places', 'items', 'locations', 'results', 'savedPlaces', 'data']) {
    if (Array.isArray(value[key])) return value[key]
  }

  const children = Object.values(value)
  if (children.some((child) => child && typeof child === 'object' && (child.geometry || child.coordinates))) {
    return children
  }

  return [value]
}

function collectJson(value, pins, track) {
  const features = featuresFrom(value)

  features.forEach((entry) => {
    if (!entry || typeof entry !== 'object') return
    if (entry.type === 'FeatureCollection') {
      collectJson(entry, pins, track)
      return
    }

    const props = entry.properties && typeof entry.properties === 'object' ? entry.properties : entry
    const geometry = entry.geometry && typeof entry.geometry === 'object' ? entry.geometry : entry
    const name = pickName(props, entry)
    const type = String(geometry.type || entry.type || '').toLowerCase()
    const coords = geometry.coordinates

    let handled = false

    if (type === 'geometrycollection' && Array.isArray(geometry.geometries)) {
      geometry.geometries.forEach((child) => {
        if (child && typeof child === 'object') {
          collectJson({ type: 'Feature', geometry: child, properties: props }, pins, track)
        }
      })
      handled = true
    } else if (Array.isArray(coords)) {
      if (type === 'point') {
        const point = pointFromArray(coords)
        if (point) {
          pins.push({ ...point, name })
          handled = true
        }
      } else if (type === 'multipoint') {
        coords.forEach((c) => {
          const point = pointFromArray(c)
          if (point) pins.push({ ...point, name })
        })
        handled = coords.length > 0
      } else if (type === 'linestring') {
        coords.forEach((c) => {
          const point = pointFromArray(c)
          if (point) track.push(point)
        })
        handled = coords.length > 0
      } else if (type === 'multilinestring' || type === 'polygon') {
        coords.forEach((line) => {
          if (!Array.isArray(line)) return
          line.forEach((c) => {
            const point = pointFromArray(c)
            if (point) track.push(point)
          })
        })
        handled = coords.length > 0
      } else if (type === 'multipolygon') {
        coords.forEach((polygon) => {
          if (!Array.isArray(polygon)) return
          polygon.forEach((line) => {
            if (!Array.isArray(line)) return
            line.forEach((c) => {
              const point = pointFromArray(c)
              if (point) track.push(point)
            })
          })
        })
        handled = coords.length > 0
      }
    }

    if (handled) return

    // Fallback for Google Takeout shapes where coordinates live outside geometry,
    // or where a [0,0] placeholder is used and the real point is in a Maps URL.
    let point = findPoint(geometry)
    if (!point) point = findPoint(props)
    if (!point) point = findPoint(entry)
    if (!point) {
      const url = get(props, ['google_maps_url', 'Google Maps URL', 'url', 'URL']) ||
        get(entry, ['google_maps_url', 'Google Maps URL', 'url', 'URL'])
      point = fromMapsUrl(url)
    }

    if (point) {
      pins.push({ ...point, name })
    }
  })
}

/** Parse a parsed JSON value (GeoJSON, API dump, or Google Takeout Saved Places). */
export function parseJsonPlaces(value) {
  const pins = []
  const track = []
  collectJson(value, pins, track)
  return { pins: cleanPoints(pins), track: cleanPoints(track) }
}

export async function readWaypoints(file) {
  const raw = await file.text()
  const text = raw.replace(/^\uFEFF/, '')
  const name = (file.name || '').toLowerCase()
  const start = text.trimStart()

  if (name.endsWith('.gpx') || start.startsWith('<?xml') || start.startsWith('<gpx')) {
    return parseGpx(text)
  }

  let value
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('That file is not valid JSON. Choose a GPX or GeoJSON file.')
  }

  const result = parseJsonPlaces(value)
  return { ...result, metadata: {} }
  if (!result.pins.length && !result.track.length) {
    throw new Error(
      'That JSON contained no place coordinates. For Google Maps, use "Maps (your places)" → "Saved Places.json" rather than the Saved CSV export.'
    )
  }
  return result
}
