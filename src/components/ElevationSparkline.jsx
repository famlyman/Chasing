import { useRef, useEffect, useMemo } from 'react'

/**
 * Simple elevation sparkline using Canvas.
 * distances: array of cumulative distances in meters (monotonically increasing)
 * elevations: array of elevation values in meters (same length as distances)
 * width/height: canvas size in pixels
 * color: stroke color (hex format like '#ffb44d')
 */
function parseHexColor(hex) {
  const clean = hex.replace('#', '')
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16)
    }
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    }
  }
  // Fallback to accent color
  return { r: 255, g: 180, b: 77 }
}

export default function ElevationSparkline({
  elevation,
  cumulative,
  width = 300,
  height = 56,
  color = '#ffb44d',
  showStats = true
}) {
  const canvasRef = useRef(null)

  const { totalGain, minElev, maxElev, validElevations } = useMemo(() => {
    const valid = elevation.filter((e) => Number.isFinite(e))
    if (valid.length === 0) return { totalGain: 0, minElev: 0, maxElev: 0, validElevations: [] }
    const min = Math.min(...valid)
    const max = Math.max(...valid)
    let gain = 0
    for (let i = 1; i < elevation.length; i += 1) {
      if (Number.isFinite(elevation[i]) && Number.isFinite(elevation[i - 1])) {
        const diff = elevation[i] - elevation[i - 1]
        if (diff > 0) gain += diff
      }
    }
    return { totalGain: gain, minElev: min, maxElev: max, validElevations: valid }
  }, [elevation])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const n = cumulative.length
    if (n < 2 || elevation.length !== n || validElevations.length < 2) return

    // Device pixel ratio for crisp rendering
    const dpr = window.devicePixelRatio || 1
    canvas.width = width * dpr
    canvas.height = height * dpr
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    ctx.scale(dpr, dpr)

    // Clear
    ctx.clearRect(0, 0, width, height)

    const minElevLocal = minElev
    const maxElevLocal = maxElev
    const elevRange = maxElevLocal - minElevLocal || 1

    const totalDist = cumulative[n - 1] || 1

    // Map data to canvas coordinates
    const points = cumulative.map((d, i) => {
      const x = (d / totalDist) * width
      const elev = Number.isFinite(elevation[i]) ? elevation[i] : minElevLocal
      const y = height - ((elev - minElevLocal) / elevRange) * height
      return { x, y }
    })

    // Draw gradient fill area
    const { r, g, b } = parseHexColor(color)
    const gradient = ctx.createLinearGradient(0, 0, 0, height)
    gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.18)`)
    gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`)

    ctx.beginPath()
    ctx.moveTo(points[0].x, height)
    points.forEach((p) => ctx.lineTo(p.x, p.y))
    ctx.lineTo(points[points.length - 1].x, height)
    ctx.closePath()
    ctx.fillStyle = gradient
    ctx.fill()

    // Draw line
    ctx.beginPath()
    ctx.moveTo(points[0].x, points[0].y)
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i].x, points[i].y)
    }
    ctx.strokeStyle = color
    ctx.lineWidth = 1.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke()

    // Draw min/max markers
    const minIdx = elevation.indexOf(minElevLocal)
    const maxIdx = elevation.indexOf(maxElevLocal)
    if (minIdx >= 0 && maxIdx >= 0) {
      const drawMarker = (idx, label, yOffset) => {
        const p = points[idx]
        ctx.beginPath()
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()
        ctx.strokeStyle = '#0a0f18'
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.fillStyle = color
        ctx.font = '9px ui-sans-serif, system-ui'
        ctx.textAlign = 'center'
        ctx.fillText(label, p.x, p.y + yOffset)
      }
      drawMarker(minIdx, `${Math.round(minElevLocal)}m`, 14)
      drawMarker(maxIdx, `${Math.round(maxElevLocal)}m`, -6)
    }
  }, [elevation, cumulative, width, height, color, validElevations, minElev, maxElev])

  return (
    <div className="elevation-sparkline">
      <canvas ref={canvasRef} aria-label="Elevation profile" />
      {showStats && (
        <div className="elevation-sparkline__stats">
          <span className="elevation-sparkline__stat">
            <span className="elevation-sparkline__label">Gain</span>
            <span className="elevation-sparkline__value">{Math.round(totalGain)}m</span>
          </span>
          <span className="elevation-sparkline__stat">
            <span className="elevation-sparkline__label">Min</span>
            <span className="elevation-sparkline__value">{Math.round(minElev)}m</span>
          </span>
          <span className="elevation-sparkline__stat">
            <span className="elevation-sparkline__label">Max</span>
            <span className="elevation-sparkline__value">{Math.round(maxElev)}m</span>
          </span>
        </div>
      )}
    </div>
  )
}