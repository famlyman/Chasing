/** Formatting utilities */

import { format, formatDistanceToNow } from 'date-fns'

export function formatTime(date: Date): string {
  return format(date, 'h:mm a')
}

export function formatDate(date: Date): string {
  return format(date, 'EEEE, MMMM d, yyyy')
}

export function formatDateShort(date: Date): string {
  return format(date, 'MMM d, yyyy')
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes)) return '—'
  const total = Math.max(0, Math.round(minutes))
  if (total < 60) return `${total} min`
  const h = Math.floor(total / 60)
  const m = total % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

export function formatDistance(meters: number, units: 'metric' | 'imperial' = 'metric'): string {
  if (!Number.isFinite(meters)) return '—'
  if (units === 'imperial') {
    const miles = meters / 1609.344
    if (miles < 0.1) return `${Math.max(1, Math.round(meters * 3.28084))} ft`
    if (miles < 10) return `${miles.toFixed(1)} mi`
    return `${Math.round(miles)} mi`
  }
  if (meters < 950) return `${Math.round(meters / 10) * 10 || Math.round(meters)} m`
  if (meters < 10000) return `${(meters / 1000).toFixed(1)} km`
  return `${Math.round(meters / 1000)} km`
}

export function formatSpeed(metersPerSecond: number, units: 'metric' | 'imperial' = 'metric'): string {
  if (!Number.isFinite(metersPerSecond)) return '—'
  if (units === 'imperial') {
    const mph = metersPerSecond * 2.23694
    return `${mph.toFixed(1)} mph`
  }
  const kmh = metersPerSecond * 3.6
  return `${kmh.toFixed(1)} km/h`
}

export function formatElevation(meters: number, units: 'metric' | 'imperial' = 'metric'): string {
  if (!Number.isFinite(meters)) return '—'
  if (units === 'imperial') {
    const feet = meters * 3.28084
    return `${Math.round(feet)} ft`
  }
  return `${Math.round(meters)} m`
}

export function formatCoordinate(coord: number, isLat: boolean): string {
  const abs = Math.abs(coord)
  const deg = Math.floor(abs)
  const min = (abs - deg) * 60
  const sec = (min - Math.floor(min)) * 60
  const dir = isLat
    ? coord >= 0 ? 'N' : 'S'
    : coord >= 0 ? 'E' : 'W'
  return `${deg}°${Math.floor(min)}'${sec.toFixed(1)}"${dir}`
}

export function formatLatLng(lat: number, lng: number): string {
  return `${formatCoordinate(lat, true)} ${formatCoordinate(lng, false)}`
}