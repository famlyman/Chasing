function cleanPoints(points) {
  return points
    .filter((p) => {
      const lat = Number(p?.lat)
      const lng = Number(p?.lng)
      return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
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

  const pointsFrom = (tag, withTime = false) =>
    byTag(tag).map((el) => ({
      lat: attr(el, 'lat'),
      lng: attr(el, 'lon') ?? attr(el, 'lng'),
      name: textOf(el, 'name'),
      ...(withTime ? { t: Date.parse(textOf(el, 'time')) } : {})
    }))

  return {
    pins: cleanPoints(pointsFrom('wpt')),
    track: cleanPoints(pointsFrom('trkpt', true).concat(pointsFrom('rtept', true)))
  }
}

function parseGeoJson(text) {
  const value = JSON.parse(text)
  const features = value?.type === 'FeatureCollection'
    ? value.features
    : value?.type === 'Feature'
      ? [value]
      : [value]
  const pins = []
  const track = []

  const collect = (geometry, props = {}) => {
    const coords = geometry?.coordinates
    if (!coords) return
    const type = geometry.type?.toLowerCase()
    const name = props.name || props.title || props.description || ''
    if (type === 'point') {
      pins.push({ lat: coords[1], lng: coords[0], name })
    } else if (type === 'multipoint') {
      coords.forEach((c) => pins.push({ lat: c[1], lng: c[0], name }))
    } else if (type === 'linestring') {
      coords.forEach((c) => track.push({ lat: c[1], lng: c[0] }))
    } else if (type === 'multilinestring' || type === 'polygon') {
      const lines = type === 'polygon' ? coords : coords
      lines.forEach((line) =>
        line.forEach((c) => track.push({ lat: c[1], lng: c[0] }))
      )
    }
  }

  features.forEach((feature) => {
    if (!feature) return
    if (feature.type === 'Feature') collect(feature.geometry, feature.properties || {})
    else collect(feature, {})
  })

  return { pins: cleanPoints(pins), track: cleanPoints(track) }
}

export async function readWaypoints(file) {
  const text = await file.text()
  const name = (file.name || '').toLowerCase()
  if (name.endsWith('.gpx') || text.trimStart().startsWith('<?xml') || text.trimStart().startsWith('<gpx')) {
    return parseGpx(text)
  }
  try {
    return parseGeoJson(text)
  } catch {
    throw new Error('Unsupported file. Use GPX or GeoJSON exported from your map app.')
  }
}
