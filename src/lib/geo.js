const EARTH_RADIUS_M = 6371008.8

export const toRad = (deg) => (deg * Math.PI) / 180
export const toDeg = (rad) => (rad * 180) / Math.PI

export function normalizeAngle(deg) {
  return ((deg % 360) + 360) % 360
}

/** Signed difference a - b in degrees, in (-180, 180]. Positive = clockwise/right. */
export function angleDiff(a, b) {
  return ((a - b + 540) % 360) - 180
}

export function haversine(a, b) {
  if (!a || !b) return 0
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Initial bearing from a to b, degrees clockwise from north. */
export function bearing(a, b) {
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const dLng = toRad(b.lng - a.lng)
  const y = Math.sin(dLng) * Math.cos(lat2)
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng)
  return normalizeAngle(toDeg(Math.atan2(y, x)))
}

/** Point reached by travelling distM metres from origin on a bearing. */
export function destination(origin, bearingDeg, distM) {
  const angular = distM / EARTH_RADIUS_M
  const brng = toRad(bearingDeg)
  const lat1 = toRad(origin.lat)
  const lng1 = toRad(origin.lng)
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angular) +
      Math.cos(lat1) * Math.sin(angular) * Math.cos(brng)
  )
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(angular) * Math.cos(lat1),
      Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2)
    )
  return { lat: toDeg(lat2), lng: ((toDeg(lng2) + 540) % 360) - 180 }
}

export function pathLength(points = []) {
  let total = 0
  for (let i = 1; i < points.length; i += 1) total += haversine(points[i - 1], points[i])
  return total
}

export function boundsOf(points = []) {
  const valid = points.filter(
    (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng)
  )
  if (!valid.length) return null
  return valid.reduce(
    (acc, p) => ({
      minLat: Math.min(acc.minLat, p.lat),
      maxLat: Math.max(acc.maxLat, p.lat),
      minLng: Math.min(acc.minLng, p.lng),
      maxLng: Math.max(acc.maxLng, p.lng)
    }),
    { minLat: valid[0].lat, maxLat: valid[0].lat, minLng: valid[0].lng, maxLng: valid[0].lng }
  )
}

const COMPASS = [
  'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'
]

export function compass(deg) {
  if (!Number.isFinite(deg)) return '—'
  return COMPASS[Math.round(normalizeAngle(deg) / 22.5) % 16]
}

export function formatDistance(m, units = 'metric') {
  if (!Number.isFinite(m)) return '—'
  if (units === 'imperial') {
    const miles = m / 1609.344
    if (miles < 0.1) return `${Math.max(1, Math.round(m * 3.28084))} ft`
    if (miles < 10) return `${miles.toFixed(1)} mi`
    return `${Math.round(miles)} mi`
  }
  if (m < 950) return `${Math.round(m / 10) * 10 || Math.round(m)} m`
  if (m < 10000) return `${(m / 1000).toFixed(1)} km`
  return `${Math.round(m / 1000)} km`
}

export function formatDuration(minutes) {
  if (!Number.isFinite(minutes)) return '—'
  const total = Math.max(0, Math.round(minutes))
  if (total < 60) return `${total} min`
  const h = Math.floor(total / 60)
  const m = total % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

export function formatSpeed(kmh, units = 'metric') {
  if (!Number.isFinite(kmh)) return '—'
  return units === 'imperial'
    ? `${Math.round(kmh / 1.609344)} mph`
    : `${Math.round(kmh)} km/h`
}

/** Parse an ISO timestamp and format only the clock time in a target timezone. */
export function formatClock(iso, timeZone, withZone = false) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  try {
    const formatted = new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: withZone,
      timeZone: timeZone || undefined,
      ...(withZone ? { timeZoneName: 'short' } : {})
    }).format(d)
    // Remove leading zero for 24-hour format (when withZone=false)
    return withZone ? formatted : formatted.replace(/^0/, '')
  } catch {
    const formatted = new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: withZone,
      timeZoneName: withZone ? 'short' : undefined
    }).format(d)
    return withZone ? formatted : formatted.replace(/^0/, '')
  }
}

export function formatDayLength(seconds) {
  if (!Number.isFinite(seconds)) return '—'
  const mins = Math.round(seconds / 60)
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`
}

/** Minutes after local midnight for an ISO time, evaluated in timeZone. */
export function localMinutes(iso, timeZone) {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || undefined,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(d)
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0)
    return hour * 60 + minute
  } catch {
    return d.getHours() * 60 + d.getMinutes()
  }
}

export function todayISO(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Calendar date (YYYY-MM-DD) for an instant, evaluated in a timezone. */
export function localDateISO(date = new Date(), timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date)
    const get = (type) => parts.find((p) => p.type === type)?.value
    return `${get('year')}-${get('month')}-${get('day')}`
  } catch {
    return todayISO()
  }
}

export function formatDateLong(dateStr) {
  if (!dateStr) return ''
  const d = new Date(`${dateStr}T12:00:00`)
  if (Number.isNaN(d.getTime())) return dateStr
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  }).format(d)
}

export function formatCoords(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return ''
  const ns = lat >= 0 ? 'N' : 'S'
  const ew = lng >= 0 ? 'E' : 'W'
  return `${Math.abs(lat).toFixed(4)}° ${ns}, ${Math.abs(lng).toFixed(4)}° ${ew}`
}

export function clampLatLng(lat, lng) {
  const la = Number(lat)
  const ln = Number(lng)
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null
  return { lat: Math.max(-90, Math.min(90, la)), lng: ((ln + 540) % 360) - 180 }
}

export function minutesUntil(iso) {
  if (!iso) return null
  const ms = new Date(iso).getTime() - Date.now()
  if (Number.isNaN(ms)) return null
  return ms / 60000
}
