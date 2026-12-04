import { useCallback, useEffect, useRef, useState } from 'react'
import { haversine } from './geo'

const GEO_ERRORS = {
  1: 'Location permission was denied. Allow location access in your browser settings, or plan by tapping the map.',
  2: 'Your position is unavailable right now. Move somewhere with a clearer view of the sky and try again.',
  3: 'Finding your location took too long. Try again in a moment.'
}

/**
 * Records a GPS trail while the app is open. Points are filtered for accuracy
 * and distance so a stationary phone doesn't fill the track with jitter.
 */
export function useTracker({ onPoint, onPosition }) {
  const [active, setActive] = useState(false)
  const [accuracy, setAccuracy] = useState(null)
  const [error, setError] = useState('')
  const watchRef = useRef(null)
  const wakeRef = useRef(null)
  const lastRef = useRef(null)
  const handlers = useRef({ onPoint, onPosition })
  handlers.current = { onPoint, onPosition }

  const releaseWake = () => {
    try {
      wakeRef.current?.release?.()
    } catch {
      /* ignore */
    }
    wakeRef.current = null
  }

  const stop = useCallback(() => {
    if (watchRef.current != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchRef.current)
    }
    watchRef.current = null
    releaseWake()
    setActive(false)
  }, [])

  const start = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setError('This browser does not support geolocation. You can still plan on the map.')
      return
    }
    setError('')
    setActive(true)
    lastRef.current = null

    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy: acc } = pos.coords
        const point = { lat: latitude, lng: longitude, t: pos.timestamp || Date.now() }
        setAccuracy(acc)
        handlers.current.onPosition?.(point, acc)

        if (!Number.isFinite(acc) || acc > 60) return
        const last = lastRef.current
        if (last) {
          const moved = haversine(last, point)
          const elapsed = point.t - last.t
          if (moved < 4 && elapsed < 20000) return
          if (moved < 2) return
        }
        lastRef.current = point
        handlers.current.onPoint?.(point)
      },
      (err) => {
        setError(GEO_ERRORS[err.code] || err.message || 'Could not read your location.')
        if (err.code === 1) stop()
      },
      { enableHighAccuracy: true, maximumAge: 4000, timeout: 25000 }
    )

    if ('wakeLock' in navigator) {
      navigator.wakeLock
        .request('screen')
        .then((lock) => {
          wakeRef.current = lock
        })
        .catch(() => {
          /* wake lock is a nice-to-have */
        })
    }
  }, [stop])

  useEffect(
    () => () => {
      if (watchRef.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchRef.current)
      }
      releaseWake()
    },
    []
  )

  return { active, accuracy, error, start, stop, setError }
}
