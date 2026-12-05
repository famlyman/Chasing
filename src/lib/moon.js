const rad = (d) => (d * Math.PI) / 180
const deg = (r) => (r * 180) / Math.PI
const norm360 = (d) => ((d % 360) + 360) % 360

function julian(ms) {
  return ms / 86400000 + 2440587.5
}

/**
 * Approximate apparent moon position (geocentric) for a given moment.
 * Accurate to roughly ~1-2 degrees, which is plenty for a visual direction ray.
 */
export function moonPosition(dateInput, lat, lng) {
  const ms = dateInput instanceof Date ? dateInput.getTime() : new Date(dateInput).getTime()
  if (!Number.isFinite(ms) || !Number.isFinite(lat) || !Number.isFinite(lng)) return null

  const d = julian(ms) - 2451545.0
  const L = norm360(218.316 + 13.176396 * d)
  const M = norm360(134.963 + 13.064993 * d)
  const F = norm360(93.272 + 13.229350 * d)

  const lambda = rad(norm360(L + 6.289 * Math.sin(rad(M))))
  const beta = rad(5.128 * Math.sin(rad(F)))
  const eps = rad(23.439 - 0.0000004 * d)

  const ra = norm360(
    deg(Math.atan2(Math.sin(lambda) * Math.cos(eps) - Math.tan(beta) * Math.sin(eps), Math.cos(lambda)))
  )
  const dec = deg(Math.asin(Math.sin(beta) * Math.cos(eps) + Math.cos(beta) * Math.sin(eps) * Math.sin(lambda)))

  const gmst = norm360(280.46061837 + 360.98564736629 * (julian(ms) - 2451545))
  const lst = norm360(gmst + lng)
  const H = rad(norm360(lst - ra + 180) - 180)
  const phi = rad(lat)
  const decR = rad(dec)

  const altitude = deg(Math.asin(Math.sin(phi) * Math.sin(decR) + Math.cos(phi) * Math.cos(decR) * Math.cos(H)))
  const azimuth = norm360(
    deg(Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(decR) * Math.cos(phi)))
  )

  return { azimuth, altitude }
}

/**
 * Approximate apparent sun position for a given moment.
 * Accurate to roughly ~0.5-1 degree, plenty for a visual direction ray.
 */
export function sunPosition(dateInput, lat, lng) {
  const ms = dateInput instanceof Date ? dateInput.getTime() : new Date(dateInput).getTime()
  if (!Number.isFinite(ms) || !Number.isFinite(lat) || !Number.isFinite(lng)) return null

  const d = julian(ms) - 2451545.0
  // Mean longitude of the Sun
  const L = norm360(280.460 + 0.9856474 * d)
  // Mean anomaly of the Sun
  const g = norm360(357.528 + 0.9856003 * d)
  // Ecliptic longitude
  const lambda = norm360(L + 1.915 * Math.sin(rad(g)) + 0.020 * Math.sin(rad(2 * g)))
  // Obliquity of the ecliptic
  const eps = rad(23.439 - 0.0000004 * d)

  const ra = norm360(
    deg(Math.atan2(Math.sin(rad(lambda)) * Math.cos(eps), Math.cos(rad(lambda))))
  )
  const dec = deg(Math.asin(Math.sin(eps) * Math.sin(rad(lambda))))

  const gmst = norm360(280.46061837 + 360.98564736629 * (julian(ms) - 2451545))
  const lst = norm360(gmst + lng)
  const H = rad(norm360(lst - ra + 180) - 180)
  const phi = rad(lat)
  const decR = rad(dec)

  const altitude = deg(Math.asin(Math.sin(phi) * Math.sin(decR) + Math.cos(phi) * Math.cos(decR) * Math.cos(H)))
  const azimuth = norm360(
    deg(Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(decR) * Math.cos(phi)))
  )

  return { azimuth, altitude }
}
