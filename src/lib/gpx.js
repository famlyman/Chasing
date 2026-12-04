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

export function buildGpx({ name = 'Sunpath trip', track = [], pins = [] }) {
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

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Sunpath" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(name)}</name>
    <time>${new Date().toISOString()}</time>
  </metadata>
${waypoints}
${points ? `  <trk>\n    <name>${escapeXml(name)}</name>\n    <trkseg>\n${points}\n    </trkseg>\n  </trk>` : ''}
</gpx>
`
}

export function downloadGpx(trip) {
  const gpx = buildGpx({
    name: trip.name || 'Sunpath trip',
    track: trip.track || [],
    pins: trip.pins || []
  })
  const blob = new Blob([gpx], { type: 'application/gpx+xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(trip.name || 'sunpath-trip').replace(/[^\w\-]+/g, '-').toLowerCase()}.gpx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
