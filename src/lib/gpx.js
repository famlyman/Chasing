import { getEvent, otherEvent } from './sun'

function escapeXml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function isoOrNow(ms) {
  const d = Number.isFinite(ms) ? new Date(ms) : new Date()
  return d.toISOString()
}

function buildExtensions({ sunData, event, leaveBy, location }) {
  if (!sunData) return ''
  const info = getEvent(sunData, event)
  const other = getEvent(sunData, event === 'sunrise' ? 'sunset' : 'sunrise')
  const parts = []
  parts.push(`    <extensions>`)
  parts.push(`      <sunpath:event>${escapeXml(event)}</sunpath:event>`)
  if (info.time) parts.push(`      <sunpath:${event}Time>${escapeXml(info.time)}</sunpath:${event}Time>`)
  if (info.azimuth != null) parts.push(`      <sunpath:${event}Azimuth>${escapeXml(String(Math.round(info.azimuth)))}</sunpath:${event}Azimuth>`)
  if (other.time) parts.push(`      <sunpath:${otherEvent(event)}Time>${escapeXml(other.time)}</sunpath:${otherEvent(event)}Time>`)
  if (other.azimuth != null) parts.push(`      <sunpath:${otherEvent(event)}Azimuth>${escapeXml(String(Math.round(other.azimuth)))}</sunpath:${otherEvent(event)}Azimuth>`)
  if (leaveBy) parts.push(`      <sunpath:leaveBy>${escapeXml(leaveBy)}</sunpath:leaveBy>`)
  if (location) {
    parts.push(`      <sunpath:startLat>${escapeXml(location.lat.toFixed(6))}</sunpath:startLat>`)
    parts.push(`      <sunpath:startLon>${escapeXml(location.lng.toFixed(6))}</sunpath:startLon>`)
  }
  parts.push(`      <sunpath:date>${escapeXml(sunData.date)}</sunpath:date>`)
  parts.push(`      <sunpath:tzid>${escapeXml(sunData.tzid || '')}</sunpath:tzid>`)
  parts.push(`    </extensions>`)
  return parts.join('\n')
}

export function buildGpx({ name = 'Chasing the Sun trip', track = [], pins = [], sunData = null, event = 'sunrise', leaveBy = null, location = null }) {
  const waypoints = pins
    .map(
      (pin, i) => `  <wpt lat="${pin.lat.toFixed(6)}" lon="${pin.lng.toFixed(6)}">
    <name>${escapeXml(pin.name || `Stop ${i + 1}`)}</name>
    <sym>${escapeXml(pin.kind || 'other')}</sym>
  </wpt>`
    )
    .join('\n')

  const points = track
    .map(
      (p) => `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lng.toFixed(6)}">${
        Number.isFinite(p.t) ? `<time>${isoOrNow(p.t)}</time>` : ''
      }</trkpt>`
    )
    .join('\n')

  const extensions = buildExtensions({ sunData, event, leaveBy, location })

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Chasing the Sun" xmlns="http://www.topografix.com/GPX/1/1" xmlns:sunpath="https://sunpath.app/gpx/1/0">
  <metadata>
    <name>${escapeXml(name)}</name>
    <time>${new Date().toISOString()}</time>
${extensions}
  </metadata>
${waypoints}
${points ? `  <trk>\n    <name>${escapeXml(name)}</name>\n    <trkseg>\n${points}\n    </trkseg>\n  </trk>` : ''}
</gpx>
`
}

export function downloadGpx(trip) {
  const gpx = buildGpx({
    name: trip.name || 'Chasing the Sun trip',
    track: trip.track || [],
    pins: trip.pins || [],
    sunData: trip.sunData || null,
    event: trip.event || 'sunrise',
    leaveBy: trip.leaveBy || null,
    location: trip.location || null
  })
  const blob = new Blob([gpx], { type: 'application/gpx+xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(trip.name || 'chasing-the-sun-trip').replace(/[^\w\-]+/g, '-').toLowerCase()}.gpx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
