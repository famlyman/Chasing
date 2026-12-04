import { useCallback, useEffect, useRef, useState } from 'react'

const GEO_ERRORS = {
  1: 'Location permission was denied. Allow location access to use turn-by-turn guidance.',
  2: 'Your position is unavailable right now. Move somewhere with a clearer view of the sky.',
  3: 'Finding your location took too long. Try again in a moment.'
}

/**
 * Watches the device position during travel. Unlike useTracker it does not
 * record a trail, so navigation and recording can be kept independent.
 */
export function useNavigation({ onPosition }) {
  const [active, setActive] = useState(false)
  const [accuracy, setAccuracy] = useState(null)
  const [error, setError] = useState('')
  const watchRef = useRef(null)
  const wakeRef = useRef(null)
  const handlerRef = useRef(onPosition)
  handlerRef.current = onPosition

  const releaseWake = () => {
    try {
      wakeRef.current?.release?.()
    } catch {
      /* ignore */
    }
    wakeRef.current = null
  }

  const acquireWake = useCallback(() => {
    if (!('wakeLock' in navigator) || wakeRef.current) return
    navigator.wakeLock
      .request('screen')
      .then((lock) => {
        wakeRef.current = lock
        lock.addEventListener?.('release', () => {
          if (wakeRef.current === lock) wakeRef.current = null
        })
      })
      .catch(() => {
        /* wake lock is a nice-to-have */
      })
  }, [])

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
      setError('This browser does not support geolocation, so live guidance is unavailable.')
      return false
    }
    if (watchRef.current != null) return true

    setError('')
    setActive(true)
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy: acc } = pos.coords
        setAccuracy(acc)
        setError('')
        handlerRef.current?.(
          { lat: latitude, lng: longitude, t: pos.timestamp || Date.now() },
          acc
        )
      },
      (err) => {
        setError(GEO_ERRORS[err.code] || err.message || 'Could not read your location.')
        if (err.code === 1) stop()
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 }
    )

    if ('wakeLock' in navigator) {
      acquireWake()
    }

    return true
  }, [acquireWake, stop])

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && watchRef.current != null) {
        acquireWake()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [acquireWake])

  useEffect(
    () => () => {
      if (watchRef.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchRef.current)
      }
      releaseWake()
    },
    []
  )

  return { active, accuracy, error, start, stop }
}
