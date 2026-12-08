import { haversine } from './geo'

/*
 * Routing uses Valhalla's public OpenStreetMap server first, with FOSSGIS OSRM
 * as a fallback. Both are keyless. Valhalla's auto costing generally produces
 * more realistic driving times than FOSSGIS's conservative default profile.
 * Waypoints are only sent when directions are enabled. Set VITE_ROUTING_BASE
 * to use your own FOSSGIS/OSRM instance as the fallback.
 */
const DEFAULT_BASE = 'https://routing.openstreetmap.de'
const BASE = import.meta.env?.VITE_ROUTING_BASE || DEFAULT_BASE
const VALHALLA_URL = import.meta.env?.VITE_VALHALLA_URL || 'https://valhalla1.openstreetmap.de/route'

const VALHALLA_COSTING = {
  walk: 'pedestrian',
  hike: 'pedestrian',
  bike: 'bicycle',
  drive: 'auto'
}

/**
 * Nearest-neighbor heuristic for route optimization.
 * Starts from the first point (start location) and repeatedly visits
 * the nearest unvisited stop.
 */
export function optimizeOrderNearestNeighbor(points) {
  if (points.length <= 2) return points
  const result = [points[0]]
  const unvisited = points.slice(1)
  while (unvisited.length > 0) {
    const last = result[result.length - 1]
    let bestIdx = 0
    let bestDist = Infinity
    for (let i = 0; i < unvisited.length; i += 1) {
      const d = haversine(last, unvisited[i])
      if (d < bestDist) {
        bestDist = d
        bestIdx = i
      }
    }
    result.push(unvisited[bestIdx])
    unvisited.splice(bestIdx, 1)
  }
  return result
}

/**
 * 2-opt heuristic for route optimization.
 * Iteratively reverses segments that reduce total distance.
 * Keeps the first point (start location) fixed.
 */
export function optimizeOrder2Opt(points, maxIterations = 1000) {
  if (points.length <= 3) return points
  let best = [...points]
  let bestDist = totalDistance(best)
  let improved = true
  let iterations = 0
  while (improved && iterations < maxIterations) {
    improved = false
    for (let i = 1; i < best.length - 2; i += 1) {
      for (let j = i + 1; j < best.length - 1; j += 1) {
        const candidate = [...best]
        // Reverse segment from i to j
        const segment = candidate.splice(i, j - i + 1)
        candidate.splice(i, 0, ...segment.reverse())
        const dist = totalDistance(candidate)
        if (dist < bestDist) {
          best = candidate
          bestDist = dist
          improved = true
        }
      }
    }
    iterations += 1
  }
  return best
}

function totalDistance(points) {
  let sum = 0
  for (let i = 1; i < points.length; i += 1) {
    sum += haversine(points[i - 1], points[i])
  }
  return sum
}

/**
 * Optimize stop order using nearest-neighbor followed by 2-opt refinement.
 * Keeps the first point (start location) fixed.
 */
export function optimizeStops(points) {
  if (points.length < 3) return points
  // First apply nearest-neighbor from the start point
  const nn = optimizeOrderNearestNeighbor(points)
  // Then refine with 2-opt
  return optimizeOrder2Opt(nn)
}
export function calculateTripStats(distanceM, durationS) {
  const driveTimeMin = durationS / 60
  const avgSpeedKmh = distanceM > 0 ? distanceM / 1000 / (durationS / 3600) : 0
  return {
    driveTimeMin,
    avgSpeedKmh,
  }
}

/**
 * Optimize pin order using nearest-neighbor + 2-opt heuristic.
 * Keeps the first pin (start point) fixed, reorders the rest.
 * Returns a new array with optimized order.
 */
export function optimizePinOrder({ start, pins }) {
  if (!start || !pins?.length) return pins || []
  if (pins.length <= 2) return [...pins]

  // Build distance matrix for all points (start + pins)
  const allPoints = [start, ...pins]
  const n = allPoints.length
  const dist = Array.from({ length: n }, () => new Array(n).fill(0))
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = haversine(allPoints[i], allPoints[j])
      dist[i][j] = dist[j][i] = d
    }
  }

  // Nearest-neighbor from start (index 0)
  const visited = new Array(n).fill(false)
  visited[0] = true
  const order = [0]
  let current = 0
  for (let step = 1; step < n; step++) {
    let best = -1
    let bestDist = Infinity
    for (let j = 1; j < n; j++) {
      if (!visited[j] && dist[current][j] < bestDist) {
        bestDist = dist[current][j]
        best = j
      }
    }
    if (best === -1) break
    visited[best] = true
    order.push(best)
    current = best
  }

  // 2-opt improvement (skip index 0 which is start)
  let improved = true
  while (improved) {
    improved = false
    for (let i = 1; i < n - 2; i++) {
      for (let k = i + 1; k < n - 1; k++) {
        const a = order[i]
        const b = order[i + 1]
        const c = order[k]
        const d = order[k + 1]
        const before = dist[a][b] + dist[c][d]
        const after = dist[a][c] + dist[b][d]
        if (after < before - 1e-9) {
          // Reverse segment between i+1 and k
          let left = i + 1
          let right = k
          while (left < right) {
            ;[order[left], order[right]] = [order[right], order[left]]
            left++
            right--
          }
          improved = true
        }
      }
      if (improved) break
    }
  }

  // Return pins in optimized order (excluding start at index 0)
  return order.slice(1).map((idx) => pins[idx - 1])
}


const PROFILE_BY_MODE = {
  walk: 'routed-foot',
  hike: 'routed-foot',
  bike: 'routed-bike',
  drive: 'routed-car'
}

const ROUTE_ERRORS = {
  NoRoute: 'No route found between these points for this travel mode.',
  NoSegment: 'One of these points is too far from a road or trail.',
  InvalidQuery: 'The routing service could not understand this request.',
  TooBig: 'This route is too long to calculate at once.'
}

function turnPhrase(modifier = '') {
  switch (modifier) {
    case 'uturn':
      return 'Make a U-turn'
    case 'sharp right':
      return 'Turn sharp right'
    case 'right':
      return 'Turn right'
    case 'slight right':
      return 'Bear right'
    case 'straight':
      return 'Continue straight'
    case 'slight left':
      return 'Bear left'
    case 'left':
      return 'Turn left'
    case 'sharp left':
      return 'Turn sharp left'
    default:
      return 'Continue'
  }
}

/** Human-readable instruction for one OSRM step. */
export function stepInstruction(step) {
  const type = step?.maneuver?.type || ''
  const modifier = step?.maneuver?.modifier || ''
  const name = (step?.name || '').trim()
  const onto = name ? ` onto ${name}` : ''

  switch (type) {
    case 'depart':
      return name ? `Head out on ${name}` : 'Start the route'
    case 'arrive':
      return 'You have arrived at your destination'
    case 'turn':
      return `${turnPhrase(modifier)}${onto}`
    case 'new name':
    case 'continue':
      return name ? `Continue onto ${name}` : 'Continue straight'
    case 'merge':
      return name ? `Merge onto ${name}` : 'Merge into traffic'
    case 'fork':
      return modifier
        ? `${turnPhrase(modifier)} at the fork${onto}`
        : `Keep straight at the fork${onto}`
    case 'end of road':
      return `${turnPhrase(modifier || 'right')} at the end of the road${onto}`
    case 'roundabout':
    case 'rotary':
    case 'roundabout turn':
      return name ? `Enter the roundabout onto ${name}` : 'Enter the roundabout'
    case 'exit roundabout':
    case 'exit rotary':
      return name ? `Exit the roundabout onto ${name}` : 'Exit the roundabout'
    case 'on ramp':
      return name ? `Take the ramp onto ${name}` : 'Take the ramp'
    case 'off ramp':
      return name ? `Take the exit toward ${name}` : 'Take the exit'
    case 'ferry':
      return name ? `Take the ferry ${name}` : 'Take the ferry'
    case 'train':
      return name ? `Take the train ${name}` : 'Take the train'
    case 'shuttle_train':
      return 'Take the car shuttle train'
    case 'notification':
      return name ? `Continue onto ${name}` : 'Continue'
    default:
      return name ? `${turnPhrase(modifier)}${onto}` : turnPhrase(modifier)
  }
}

/** Presentation key used to pick a turn arrow. */
export function maneuverIcon(step) {
  const type = step?.maneuver?.type || ''
  const modifier = step?.maneuver?.modifier || ''
  if (type === 'arrive') return 'arrive'
  if (type === 'depart') return 'depart'
  if (type === 'roundabout' || type === 'rotary' || type === 'roundabout turn' ||
      type === 'exit roundabout' || type === 'exit rotary') {
    return 'roundabout'
  }
  if (modifier === 'uturn') return 'uturn'
  if (modifier.includes('left')) return 'left'
  if (modifier.includes('right')) return 'right'
  return 'straight'
}

function normalizeRoute(raw, mode, provider = 'OSRM · FOSSGIS') {
  const rawCoords = raw?.geometry?.coordinates || []
  const coordinates = rawCoords.map((c) => ({ lat: c[1], lng: c[0] }))
  const elevation = rawCoords.length && rawCoords[0].length >= 3
    ? rawCoords.map((c) => c[2])
    : null

  const cumulative = [0]
  for (let i = 1; i < coordinates.length; i += 1) {
    cumulative.push(cumulative[i - 1] + haversine(coordinates[i - 1], coordinates[i]))
  }

  const steps = []
  let running = 0
  for (const leg of raw?.legs || []) {
    for (const rawStep of leg.steps || []) {
      const distance = Number(rawStep.distance) || 0
      const location = rawStep.maneuver?.location
      const step = {
        instruction:
          (typeof rawStep.maneuver?.instruction === 'string' && rawStep.maneuver.instruction.trim()) ||
          stepInstruction(rawStep),
        type: rawStep.maneuver?.type || '',
        modifier: rawStep.maneuver?.modifier || '',
        name: rawStep.name || '',
        distance,
        duration: Number(rawStep.duration) || 0,
        startDistance: running,
        endDistance: running + distance,
        location: Array.isArray(location) ? { lat: location[1], lng: location[0] } : null,
        bearingAfter: Number(rawStep.maneuver?.bearing_after) || null,
        icon: maneuverIcon(rawStep)
      }
      running += distance
      steps.push(step)
    }
  }

  const legs = (raw?.legs || []).map((leg) => ({
    distance: Number(leg.distance) || 0,
    duration: Number(leg.duration) || 0
  }))

  const summary = (raw?.legs || [])
    .map((leg) => (typeof leg.summary === 'string' ? leg.summary.trim() : ''))
    .filter(Boolean)
    .join(' · ')
    .slice(0, 160)

  return {
    mode,
    provider,
    coordinates,
    cumulative,
    elevation,
    distance: Number(raw?.distance) || cumulative[cumulative.length - 1] || 0,
    duration: Number(raw?.duration) || 0,
    summary,
    steps,
    legs,
    fetchedAt: Date.now()
  }
}

async function fetchOsrmRoute({ clean, mode, signal }) {
  const profile = PROFILE_BY_MODE[mode] || PROFILE_BY_MODE.walk
  const coordinates = clean
    .map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`)
    .join(';')
  const params = new URLSearchParams({
    overview: 'full',
    geometries: 'geojson',
    steps: 'true',
    annotations: 'false'
  })
  const url = `${BASE}/${profile}/route/v1/driving/${coordinates}?${params}`

  let response
  try {
    response = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' }
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new Error('Could not reach the routing service. Check your connection or use straight-line estimates.')
  }

  if (!response.ok) {
    throw new Error(`Routing service is unavailable (${response.status}).`)
  }

  const data = await response.json()
  if (data.code !== 'Ok' || !Array.isArray(data.routes) || !data.routes.length) {
    throw new Error(
      ROUTE_ERRORS[data.code] || data.message || 'No route found between these points.'
    )
  }

  return normalizeRoute(data.routes[0], mode, 'OSRM · FOSSGIS')
}

async function fetchValhallaRoute({ clean, mode, signal, dateTime }) {
  const costing = VALHALLA_COSTING[mode] || VALHALLA_COSTING.walk
  const body = {
    locations: clean.map((p) => ({ lat: p.lat, lon: p.lng })),
    costing,
    units: 'kilometers',
    format: 'osrm',
    shape_format: 'geojson',
    elevation: true,
    directions_options: { units: 'kilometers' }
  }
  if (dateTime) {
    body.date_time = { type: 1, value: dateTime }
  }

  let response
  try {
    response = await fetch(VALHALLA_URL, {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(body)
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new Error('Could not reach the routing service.')
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.code !== 'Ok' || !Array.isArray(data.routes) || !data.routes.length) {
    throw new Error(data.message || data.error || `Routing service is unavailable (${response.status}).`)
  }

  return normalizeRoute(data.routes[0], mode, 'Valhalla · OSM')
}

/** Fetch a routed line + turn-by-turn steps through the given points, in order. */
export async function fetchRoute({ points, mode = 'walk', signal, dateTime }) {
  const clean = (points || []).filter(
    (p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng)
  )
  if (clean.length < 2) return null

  try {
    return await fetchValhallaRoute({ clean, mode, signal, dateTime })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    try {
      return await fetchOsrmRoute({ clean, mode, signal })
    } catch (fallbackErr) {
      if (fallbackErr?.name === 'AbortError') throw fallbackErr
      throw err
    }
  }
}

/** Distance and duration from the start of the route to the end of pin[pinIndex]. */
export function distanceToPin(route, pinIndex) {
  const legs = route?.legs || []
  if (pinIndex < 0 || pinIndex >= legs.length) return null
  let distance = 0
  let duration = 0
  for (let i = 0; i <= pinIndex; i += 1) {
    distance += Number(legs[i]?.distance) || 0
    duration += Number(legs[i]?.duration) || 0
  }
  return { distance, duration }
}

/** Route cut off at the given pin, used for navigation to a specific stop. */
export function routeToPin(route, pinIndex) {
  const end = distanceToPin(route, pinIndex)
  if (!end) return null
  return sliceRoute(route, end.distance)
}

/**
 * Keep the part of the route between 0 and endDistance. Coordinates and
 * steps are clipped so turn guidance stops at the chosen stop.
 */
export function sliceRoute(route, endDistance) {
  if (!route?.coordinates?.length) return null
  const total = route.distance
  const end = Math.max(0, Math.min(Number.isFinite(endDistance) ? endDistance : total, total))
  if (end >= total - 0.5) return route

  const coords = route.coordinates
  const elevation = route.elevation
  const cumulative = route.cumulative
  const kept = []
  const keptElevation = []
  for (let i = 0; i < coords.length; i += 1) {
    if (cumulative[i] <= end) {
      kept.push(coords[i])
      if (elevation) keptElevation.push(elevation[i])
    } else break
  }
  const endPoint = pointAtDistance(route, end)
  if (endPoint && (!kept.length || haversine(kept[kept.length - 1], endPoint) > 0.5)) {
    kept.push(endPoint)
    if (elevation && keptElevation.length) {
      // Interpolate elevation at the cut point
      const i = kept.length - 2
      const t = (end - cumulative[i]) / (cumulative[i + 1] - cumulative[i])
      keptElevation.push(elevation[i] + (elevation[i + 1] - elevation[i]) * t)
    }
  }
  if (!kept.length) return null

  const clippedCumulative = [0]
  for (let i = 1; i < kept.length; i += 1) {
    clippedCumulative.push(clippedCumulative[i - 1] + haversine(kept[i - 1], kept[i]))
  }

  const steps = route.steps
    .filter((step) => step.startDistance < end)
    .map((step) => {
      const clippedEnd = Math.min(step.endDistance, end)
      return {
        ...step,
        distance: Math.max(0, clippedEnd - step.startDistance),
        endDistance: clippedEnd
      }
    })

  const last = steps[steps.length - 1]
  if (last && last.type !== 'arrive') {
    steps.push({
      instruction: 'You have arrived at your destination',
      type: 'arrive',
      modifier: '',
      name: '',
      distance: 0,
      duration: 0,
      startDistance: end,
      endDistance: end,
      location: endPoint,
      bearingAfter: null,
      icon: 'arrive'
    })
  }

  const distance = clippedCumulative[clippedCumulative.length - 1] || end
  const ratio = route.distance > 0 ? distance / route.distance : 1

  return {
    ...route,
    coordinates: kept,
    elevation: keptElevation.length ? keptElevation : null,
    cumulative: clippedCumulative,
    distance,
    duration: route.duration * ratio,
    steps
  }
}

/** Interpolate a point at a given distance along the route. */
export function pointAtDistance(route, distance) {
  const coords = route?.coordinates
  const cumulative = route?.cumulative
  if (!coords?.length) return null
  if (!cumulative?.length) return coords[coords.length - 1]
  const total = cumulative[cumulative.length - 1]
  if (!(distance > 0)) return coords[0]
  if (distance >= total) return coords[coords.length - 1]

  let i = 1
  while (i < cumulative.length && cumulative[i] < distance) i += 1
  const start = cumulative[i - 1]
  const span = cumulative[i] - start || 1
  const t = (distance - start) / span
  const a = coords[i - 1]
  const b = coords[i]
  return { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t }
}

/** Split the line into travelled and remaining pieces at distanceAlong. */
export function splitRoute(route, distanceAlong) {
  if (!route?.coordinates?.length) return { before: [], after: [] }
  const total = route.cumulative?.[route.cumulative.length - 1] ?? 0
  const cut = Math.max(0, Math.min(Number.isFinite(distanceAlong) ? distanceAlong : 0, total))
  const before = []
  const after = []
  for (let i = 0; i < route.coordinates.length; i += 1) {
    if (route.cumulative[i] < cut) before.push(route.coordinates[i])
    else after.push(route.coordinates[i])
  }
  const middle = pointAtDistance(route, cut)
  if (middle) {
    before.push(middle)
    after.unshift(middle)
  }
  return { before, after }
}

/**
 * Project a position onto the route and return how far along it is.
 * Works in a local planar approximation, which is plenty for walking speed.
 */
export function projectOnRoute(route, point) {
  const coords = route?.coordinates
  if (!coords?.length || !point) return null
  if (coords.length === 1) {
    return {
      distanceAlong: 0,
      distanceToRoute: haversine(coords[0], point),
      segment: 0,
      snapped: coords[0]
    }
  }

  const cosLat = Math.cos((point.lat * Math.PI) / 180)
  let best = {
    distanceAlong: 0,
    distanceToRoute: Infinity,
    segment: 0,
    snapped: coords[0]
  }

  for (let i = 1; i < coords.length; i += 1) {
    const a = coords[i - 1]
    const b = coords[i]
    const bx = (b.lng - a.lng) * cosLat * 111320
    const by = (b.lat - a.lat) * 110540
    const px = (point.lng - a.lng) * cosLat * 111320
    const py = (point.lat - a.lat) * 110540
    const lengthSq = bx * bx + by * by
    let t = lengthSq > 0 ? (px * bx + py * by) / lengthSq : 0
    t = Math.max(0, Math.min(1, t))
    const dx = px - t * bx
    const dy = py - t * by
    const distance = Math.hypot(dx, dy)

    if (distance < best.distanceToRoute) {
      const segmentLength = haversine(a, b)
      best = {
        distanceAlong: (route.cumulative?.[i - 1] || 0) + t * segmentLength,
        distanceToRoute: distance,
        segment: i - 1,
        snapped: {
          lat: a.lat + (b.lat - a.lat) * t,
          lng: a.lng + (b.lng - a.lng) * t
        }
      }
    }
  }

  return best
}

/**
 * Work out which instruction is next and how far away it is. The instruction
 * on a step describes the manoeuvre at its START, so "next" is the step after
 * the one currently being travelled.
 */
export function navigationState(route, distanceAlong) {
  const steps = route?.steps || []
  if (!steps.length) {
    return {
      current: 0,
      nextIndex: 0,
      currentStep: null,
      next: null,
      distanceToNext: 0,
      remaining: route?.distance || 0
    }
  }

  let current = 0
  for (let i = 0; i < steps.length; i += 1) {
    if (distanceAlong >= steps[i].startDistance - 0.5) current = i
    else break
  }

  const nextIndex = Math.min(current + 1, steps.length - 1)
  const currentStep = steps[current]
  const next = steps[nextIndex]

  return {
    current,
    nextIndex,
    currentStep,
    next,
    distanceToNext: Math.max(0, currentStep.endDistance - distanceAlong),
    remaining: Math.max(0, (route?.distance || 0) - distanceAlong)
  }
}

/** Short phrase for spoken guidance, e.g. "350 meters". */
export function spokenDistance(meters) {
  if (!Number.isFinite(meters)) return ''
  if (meters < 950) return `${Math.max(10, Math.round(meters / 10) * 10)} meters`
  return `${(meters / 1000).toFixed(1)} kilometers`
}

export function routingEndpoint() {
  return BASE
}
