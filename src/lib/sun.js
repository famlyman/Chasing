import { localMinutes } from './geo'
import { moonPosition, sunPosition } from './moon'

const CACHE_KEY = 'sunpath:sun-cache:v1'
const CACHE_LIMIT = 400
const API = 'https://api.sunrise-sunset.org/v2'

export const EVENTS = {
  sunrise: {
    key: 'sunrise',
    label: 'Sunrise',
    verb: 'rise',
    color: '#ffb44d',
    soft: 'rgba(255, 180, 77, 0.16)',
    timeKey: 'sunrise',
    azKey: 'sunrise_azimuth',
    twilightKey: 'dawn',
    goldenKey: 'morning',
    goldenEdge: 'end'
  },
  sunset: {
    key: 'sunset',
    label: 'Sunset',
    verb: 'set',
    color: '#ff7a8a',
    soft: 'rgba(255, 122, 138, 0.16)',
    timeKey: 'sunset',
    azKey: 'sunset_azimuth',
    twilightKey: 'dusk',
    goldenKey: 'evening',
    goldenEdge: 'begin'
  }
}

let cache = null

function readCache() {
  if (cache) return cache
  cache = new Map()
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      Object.entries(parsed).forEach(([k, v]) => {
        if (v && typeof v === 'object') cache.set(k, v)
      })
    }
  } catch {
    /* storage may be unavailable */
  }
  return cache
}

function writeCache() {
  try {
    const entries = [...cache.entries()].slice(-CACHE_LIMIT)
    cache = new Map(entries)
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)))
  } catch {
    /* ignore quota/private mode errors */
  }
}

function cacheKey(lat, lng, date) {
  return `${lat.toFixed(3)},${lng.toFixed(3)},${date}`
}

/**
 * Sunrise/sunset data for one place and one calendar date.
 * Responses for explicit dates are immutable, so we cache them on the device.
 */
export async function getSunTimes({ lat, lng, date, signal }) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error('Latitude and longitude are required.')
  }
  const store = readCache()
  const key = cacheKey(lat, lng, date)
  if (store.has(key)) return { data: store.get(key), cached: true }

  const url = `${API}?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&date=${encodeURIComponent(date || 'today')}`
  let response
  try {
    response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new Error('Could not reach the sunrise-sunset.org API. Check your connection.')
  }

  if (response.status === 429) {
    const retry = Number(response.headers.get('Retry-After'))
    throw new Error(
      `The sun API is rate-limiting requests${Number.isFinite(retry) ? ` — try again in ${retry}s` : ''}.`
    )
  }

  let payload = null
  try {
    payload = await response.json()
  } catch {
    /* fall through */
  }

  if (!response.ok || payload?.error) {
    throw new Error(
      payload?.message ||
        payload?.error ||
        `Sun API request failed (HTTP ${response.status}).`
    )
  }

  store.set(key, payload)
  writeCache()
  return { data: payload, cached: false }
}

export function getEvent(data, key) {
  const meta = EVENTS[key] || EVENTS.sunrise
  if (!data) return { ...meta, time: null, azimuth: null, twilight: null, goldenStart: null, goldenEnd: null }
  const time = data[meta.timeKey] || null
  const azimuth = data.solar_position?.[meta.azKey] ?? null
  const twilight = data[meta.twilightKey] || null
  const golden = data.golden_hour?.[meta.goldenKey] || null
  return {
    ...meta,
    time,
    azimuth: Number.isFinite(azimuth) ? azimuth : null,
    twilight,
    goldenStart: golden?.begin || null,
    goldenEnd: golden?.end || null
  }
}

export function otherEvent(key) {
  return key === 'sunrise' ? 'sunset' : 'sunrise'
}

export const MOON_EVENTS = {
  moonrise: { key: 'moonrise', label: 'Moonrise', color: '#a9c8ff', soft: 'rgba(169, 200, 255, 0.16)' },
  moonset: { key: 'moonset', label: 'Moonset', color: '#cbb2ff', soft: 'rgba(203, 178, 255, 0.16)' }
}

/** Moonrise and moonset with an approximate direction for each event. */
export function getMoonEvents(data, lat, lng) {
  return Object.values(MOON_EVENTS).map((meta) => {
    const time = data?.[meta.key] || null
    const position = time ? moonPosition(time, lat, lng) : null
    return {
      ...meta,
      time,
      azimuth: Number.isFinite(position?.azimuth) ? position.azimuth : null,
      phase: data?.moon_phase || null,
      illumination: data?.moon_illumination ?? null
    }
  })
}

/** Current sun and moon position (azimuth/altitude) for a given moment and location. */
export function getRealtimePositions(lat, lng, date = new Date()) {
  const ms = date instanceof Date ? date.getTime() : new Date(date).getTime()
  if (!Number.isFinite(ms) || !Number.isFinite(lat) || !Number.isFinite(lng)) return null
  return {
    sun: sunPosition(ms, lat, lng),
    moon: moonPosition(ms, lat, lng)
  }
}

/** Colour bands for a day, in minutes after local midnight. */export function dayPhases(data) {
  if (!data) return []
  const tz = data.tzid
  const at = (iso) => localMinutes(iso, tz)
  const goldenMorningEnd = data.golden_hour?.morning?.end
  const goldenEveningStart = data.golden_hour?.evening?.begin

  const boundaries = {
    astroAM: [at(data.first_light), at(data.nautical_twilight_begin)],
    nauticalAM: [at(data.nautical_twilight_begin), at(data.dawn)],
    civilAM: [at(data.dawn), at(data.sunrise)],
    goldenAM: [at(data.sunrise), at(goldenMorningEnd)],
    day: [at(goldenMorningEnd), at(goldenEveningStart)],
    goldenPM: [at(goldenEveningStart), at(data.sunset)],
    civilPM: [at(data.sunset), at(data.dusk)],
    nauticalPM: [at(data.dusk), at(data.nautical_twilight_end)],
    astroPM: [at(data.nautical_twilight_end), at(data.last_light)]
  }

  const segments = [
    { kind: 'night', start: 0, end: at(data.first_light) || 0, label: 'Night' },
    { kind: 'astro', ...pair(boundaries.astroAM), label: 'Astronomical twilight' },
    { kind: 'nautical', ...pair(boundaries.nauticalAM), label: 'Nautical twilight' },
    { kind: 'civil', ...pair(boundaries.civilAM), label: 'Civil twilight / blue hour' },
    { kind: 'golden', ...pair(boundaries.goldenAM), label: 'Golden hour (morning)' },
    { kind: 'day', ...pair(boundaries.day), label: 'Daylight' },
    { kind: 'golden', ...pair(boundaries.goldenPM), label: 'Golden hour (evening)' },
    { kind: 'civil', ...pair(boundaries.civilPM), label: 'Civil twilight / blue hour' },
    { kind: 'nautical', ...pair(boundaries.nauticalPM), label: 'Nautical twilight' },
    { kind: 'astro', ...pair(boundaries.astroPM), label: 'Astronomical twilight' },
    { kind: 'night', start: at(data.last_light) ?? 1440, end: 1440, label: 'Night' }
  ]

  return segments
    .filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start)
    .sort((a, b) => a.start - b.start)
}

function pair([start, end]) {
  return { start: Number.isFinite(start) ? start : NaN, end: Number.isFinite(end) ? end : NaN }
}
