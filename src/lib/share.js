import { clampLatLng } from './geo'

const PIN_KINDS = ['viewpoint', 'parking', 'trailhead', 'water', 'campsite', 'food', 'other']

/* ---------- base64url ---------- */

function bytesToBase64url(bytes) {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64urlToBytes(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(str.length / 4) * 4, '=')
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function compress(bytes) {
  if (typeof CompressionStream === 'undefined') return null
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    const buf = await new Response(stream).arrayBuffer()
    return new Uint8Array(buf)
  } catch {
    return null
  }
}

async function decompress(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const buf = await new Response(stream).arrayBuffer()
  return new Uint8Array(buf)
}

/* ---------- encoding ---------- */

export async function encodeTrip(
  trip,
  { includeTrack = false, locationOnly = false, settings = null } = {}
) {
  const payload = {
    v: 1,
    name: trip.name || 'Chasing the Sun trip',
    date: trip.date,
    event: trip.event,
    location: trip.location,
    pins: locationOnly ? [] : trip.pins || [],
    settings: settings || trip.settings || {},
    ...(includeTrack && !locationOnly && trip.track?.length ? { track: trip.track } : {})
  }
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  const packed = await compress(bytes)
  if (packed) return `z${bytesToBase64url(packed)}`
  return `j${bytesToBase64url(bytes)}`
}

export async function decodeTrip(token) {
  if (!token || typeof token !== 'string') throw new Error('Empty share link.')
  const flag = token[0]
  const raw = base64urlToBytes(token.slice(1))
  const bytes = flag === 'z' ? await decompress(raw) : raw
  const parsed = JSON.parse(new TextDecoder().decode(bytes))
  return sanitizeTrip(parsed)
}

export function buildUrl(token) {
  const base = `${window.location.origin}${window.location.pathname}`
  return `${base}#trip=${token}`
}

export function buildLocationUrl(token) {
  const base = `${window.location.origin}${window.location.pathname}`
  return `${base}#trip=${token}`
}

/* ---------- validation ---------- */

function text(value, max = 120) {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

function sanitizePin(pin, index) {
  const ll = clampLatLng(pin?.lat, pin?.lng)
  if (!ll) return null
  return {
    id: text(pin.id, 40) || `pin-${index}`,
    lat: ll.lat,
    lng: ll.lng,
    name: text(pin.name, 80),
    kind: PIN_KINDS.includes(pin.kind) ? pin.kind : 'viewpoint',
    note: text(pin.note, 400)
  }
}

export function sanitizeTrip(input) {
  if (!input || typeof input !== 'object') throw new Error('This link does not contain a trip.')
  const locationLL = clampLatLng(input.location?.lat, input.location?.lng)
  const pins = Array.isArray(input.pins)
    ? input.pins.slice(0, 40).map(sanitizePin).filter(Boolean)
    : []
  const track = Array.isArray(input.track)
    ? input.track
        .slice(-5000)
        .map((point) => {
          const ll = clampLatLng(point?.lat, point?.lng)
          if (!ll) return null
          return {
            lat: ll.lat,
            lng: ll.lng,
            ...(Number.isFinite(point.t) ? { t: point.t } : {})
          }
        })
        .filter(Boolean)
    : []

  if (!locationLL && !pins.length) throw new Error('This link does not contain a location.')

  return {
    name: text(input.name, 80) || 'Shared trip',
    date: /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : null,
    event: input.event === 'sunset' ? 'sunset' : 'sunrise',
    location: locationLL
      ? { lat: locationLL.lat, lng: locationLL.lng, label: text(input.location.label, 120) }
      : null,
    pins,
    settings: {
      mode: ['walk', 'hike', 'bike', 'drive'].includes(input.settings?.mode)
        ? input.settings.mode
        : 'drive',
      bufferMin: Number.isFinite(input.settings?.bufferMin)
        ? Math.min(240, Math.max(0, input.settings.bufferMin))
        : 15,
      units: input.settings?.units === 'imperial' ? 'imperial' : 'metric',
      routing: input.settings?.routing !== false,
      speak: input.settings?.speak !== false
    },
    track
  }
}

export async function readShareHash() {
  const hash = window.location.hash || ''
  const match = hash.match(/^#trip=(.+)$/)
  if (!match) return null
  const trip = await decodeTrip(decodeURIComponent(match[1]))
  return trip
}

export function clearShareHash() {
  if (!window.location.hash) return
  const { pathname, search } = window.location
  window.history.replaceState(null, '', `${pathname}${search}`)
}

export async function prepareShare(trip, options) {
  const token = await encodeTrip(trip, options)
  return { ...options, token, url: buildUrl(token), size: token.length }
}
