import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import MapView from './components/MapView'
import SunCard from './components/SunCard'
import LocationCard from './components/LocationCard'
import PlanCard from './components/PlanCard'
import WaypointsCard from './components/WaypointsCard'
import TrackCard from './components/TrackCard'
import ShareDialog from './components/ShareDialog'
import TripsDialog from './components/TripsDialog'
import ImportDialog from './components/ImportDialog'
import MediaCard from './components/MediaCard'
import Toast from './components/Toast'
import Icon from './components/Icons'
import { maneuverIconName } from './components/NavigationCard'
import { getMoonEvents, getSunTimes, getEvent, otherEvent } from './lib/sun'
import { formatDistance, formatDuration, haversine, todayISO, localDateISO, bearing, angleDiff } from './lib/geo'
import { readShareHash, clearShareHash } from './lib/share'
import { downloadGpx } from './lib/gpx'
import { fetchWeather, formatWeatherSummary } from './lib/weather'
import { downloadIcs } from './lib/calendar'
import { useTracker } from './lib/useTracker'
import { useNavigation } from './lib/useNavigation'
import { useHaptics } from './lib/useHaptics'
import { useKeyboardShortcuts } from './lib/useKeyboardShortcuts'
import {
  fetchRoute,
  navigationState,
  projectOnRoute,
  routeToPin,
  spokenDistance,
  distanceToPin,
  calculateTripStats,
  optimizePinOrder
} from './lib/routing'
import {
  DEFAULT_PREFS,
  MODES,
  clearAll,
  loadLastTrip,
  loadPrefs,
  loadTrips,
  saveLastTrip,
  savePrefs,
  saveTrips,
  loadPlaces,
  savePlaces,
  addPlace,
  updatePlace as updatePlaceStorage,
  removePlace as removePlaceStorage
} from './lib/storage'

const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`

function speakText(text) {
  if (
    !text ||
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof window.SpeechSynthesisUtterance !== 'function'
  ) {
    return
  }
  try {
    const utterance = new window.SpeechSynthesisUtterance(text)
    utterance.rate = 1.02
    utterance.pitch = 1
    utterance.lang = document.documentElement.lang || navigator.language || 'en'
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  } catch {
    /* speech is a nice-to-have */
  }
}

function announceStep(step, distance) {
  if (!step) return ''
  if (step.type === 'arrive') {
    return distance > 25
      ? `In ${spokenDistance(distance)}, you will arrive at your destination.`
      : ''
  }
  const instruction = step.instruction || 'Continue'
  const lower = instruction.charAt(0).toLowerCase() + instruction.slice(1)
  const lead = distance > 15 ? `In ${spokenDistance(distance)}, ` : ''
  return `${lead}${lower}`
}

function createPin(lat, lng) {
  return {
    id: uid(),
    lat,
    lng,
    name: '',
    kind: 'viewpoint',
    note: ''
  }
}

function createTrip() {
  const now = Date.now()
  return {
    id: uid(),
    name: '',
    date: todayISO(),
    event: 'sunrise',
    location: null,
    pins: [],
    track: [],
    createdAt: now,
    updatedAt: now
  }
}

function normalizeTrip(input) {
  if (!input || typeof input !== 'object') return null
  return {
    id: input.id || uid(),
    name: typeof input.name === 'string' ? input.name : '',
    date: /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : todayISO(),
    event: input.event === 'sunset' ? 'sunset' : 'sunrise',
    location:
      input.location &&
      Number.isFinite(input.location.lat) &&
      Number.isFinite(input.location.lng)
        ? {
            lat: input.location.lat,
            lng: input.location.lng,
            label: input.location.label || 'Start point'
          }
        : null,
    pins: Array.isArray(input.pins)
      ? input.pins
          .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
          .map((p) => ({
            id: p.id || uid(),
            lat: p.lat,
            lng: p.lng,
            name: p.name || '',
            kind: p.kind || 'viewpoint',
            note: p.note || ''
          }))
      : [],
    track: Array.isArray(input.track)
      ? input.track.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
      : [],
    createdAt: input.createdAt || Date.now(),
    updatedAt: input.updatedAt || Date.now()
  }
}

export default function App() {
  const [prefs, setPrefs] = useState(() => loadPrefs())
  const [trip, setTrip] = useState(() => createTrip())
  const [trips, setTrips] = useState(() => loadTrips())
  const [places, setPlaces] = useState(() => loadPlaces())
  const [sun, setSun] = useState({ data: null, loading: false, error: '', cached: false })
  const [sunNonce, setSunNonce] = useState(0)
  const [weather, setWeather] = useState({ data: null, loading: false, error: '' })
  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState('')
  const [tab, setTab] = useState('sun')
  const [toast, setToast] = useState(null)
  const [addMode, setAddMode] = useState(true)
  const [selectedPinId, setSelectedPinId] = useState(null)
  const [selectedPlaceId, setSelectedPlaceId] = useState(null)
  const [myPosition, setMyPosition] = useState(null)
  const [accuracy, setAccuracy] = useState(null)
  const [deviceHeading, setDeviceHeading] = useState(null)
  const [fitSignal, setFitSignal] = useState(0)
  const [flyTo, setFlyTo] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const [installPrompt, setInstallPrompt] = useState(null)
  const [ready, setReady] = useState(false)
  const [route, setRoute] = useState({ status: 'idle', data: null, error: '' })
  const [routeNonce, setRouteNonce] = useState(0)
  const [nav, setNav] = useState(null)

  const tripRef = useRef(trip)
  tripRef.current = trip
  const placesRef = useRef(places)
  placesRef.current = places
  const addModeRef = useRef(addMode)
  addModeRef.current = addMode
  const selectedPinIdRef = useRef(selectedPinId)
  selectedPinIdRef.current = selectedPinId
  const selectedPlaceIdRef = useRef(selectedPlaceId)
  selectedPlaceIdRef.current = selectedPlaceId
  const toastTimer = useRef(null)
  const panelScrollRef = useRef(null)
  const navRef = useRef(nav)
  navRef.current = nav
  const routeRef = useRef(route)
  routeRef.current = route
  const speakRef = useRef(prefs.speak !== false)
  speakRef.current = prefs.speak !== false
  const lastSpokenStep = useRef(-1)
  const lastCloseStep = useRef(-1)

  /* ---------- haptics ---------- */
  const { light, medium, heavy, selection, success, warning, error: hapticError } = useHaptics()

  /* ---------- keyboard shortcuts ---------- */
  const shortcuts = {
    newTrip: { key: 'n', ctrl: true, action: () => setDialog('trips') },
    saveTrip: { key: 's', ctrl: true, action: () => { if (trip.location) onSaveTrip() } },
    toggleDirections: { key: 'd', ctrl: true, action: () => onPrefsChange({ routing: prefs.routing === false }) },
    toggleSpeak: { key: 't', ctrl: true, action: () => onToggleSpeak() },
    toggleTheme: { key: 'k', ctrl: true, action: () => onPrefsChange({ darkTiles: !prefs.darkTiles }) },
    toggleUnits: { key: 'u', ctrl: true, action: () => onPrefsChange({ units: prefs.units === 'metric' ? 'imperial' : 'metric' }) },
    startNavigation: { key: 'enter', ctrl: true, action: () => { if (navRef.current?.active) onStopNavigation(); else onStartNavigation() } },
    clearTrip: { key: 'delete', ctrl: true, action: () => { if (trip.pins.length) clearPins() } },
    fitMap: { key: 'f', action: () => setFitSignal(Date.now()) },
    addStop: { key: 'a', action: () => startAddMode() },
    switchTab: { key: 'tab', ctrl: true, action: (e) => { e.preventDefault(); const tabs = ['sun', 'plan', 'waypoints', 'track']; const i = tabs.indexOf(tab); setTab(tabs[(i + 1) % tabs.length]) } }
  }
  useKeyboardShortcuts(shortcuts)

  // Helper for save trip shortcut
  const onSaveTrip = () => {
    if (trip.location && trip.pins.length) {
      setDialog('save')
    }
  }

  /* ---------- computed leave-by time for GPX export ---------- */
  const leaveMs = useMemo(() => {
    if (!trip.location || !sun.data || !trip.pins.length) return null
    const pin = trip.pins.find((p) => p.id === selectedPinId) || trip.pins[trip.pins.length - 1]
    if (!pin) return null

    const info = getEvent(sun.data, trip.event)
    if (!info.time) return null

    const eventMs = new Date(info.time).getTime()
    const targetIndex = trip.pins.findIndex((p) => p.id === pin.id)

    const routeData = routeRef.current?.data
    const routed = routeData && routeData.mode === prefs.mode && targetIndex >= 0
      ? distanceToPin(routeData, targetIndex)
      : null

    let travelMin = null
    if (routed) {
      travelMin = routed.duration / 60
    } else {
      const straight = haversine(trip.location, pin)
      const mode = MODES[prefs.mode] || MODES.walk
      if (straight != null && mode.speedMph > 0) {
        travelMin = ((straight * mode.routeFactor) / 1609.344 / mode.speedMph) * 60
      }
    }

    if (travelMin == null) return null
    return eventMs - (travelMin + Number(prefs.bufferMin || 0)) * 60000
  }, [
    trip.location,
    sun.data,
    trip.event,
    trip.pins,
    selectedPinId,
    prefs.mode,
    prefs.bufferMin,
    routeRef.current?.data?.duration,
    routeRef.current?.data?.mode,
    routeRef.current?.key
  ])

  useEffect(() => {
    panelScrollRef.current?.scrollTo({ top: 0 })
  }, [tab])

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone, id: Date.now() })
    // Haptic feedback for toasts
    if (tone === 'error') hapticError()
    else if (tone === 'warning') warning()
    else if (tone === 'success') success()
    else light()
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 4000)
  }, [success, warning, hapticError, light])

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  /* ---------- start point from GPS ---------- */
  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) {
      showToast('This browser does not support geolocation. Tap the map instead.', 'error')
      return
    }
    setLocating(true)
    setGeoError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setTrip((current) => ({
          ...current,
          location: { ...point, label: 'My location' }
        }))
        setMyPosition(point)
        setAccuracy(pos.coords.accuracy)
        setFlyTo({ ...point, zoom: 14, nonce: Date.now() })
        setLocating(false)
      },
      (err) => {
        setLocating(false)
        setGeoError(
          err.code === 1
            ? 'Location permission was denied. You can search for a place or tap the map instead.'
            : err.code === 2
              ? 'Your position is unavailable right now. Try again or tap the map.'
              : 'Finding your location took too long. Try again or tap the map.'
        )
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 }
    )
  }, [showToast])

  /* ---------- device heading (compass) ---------- */
  useEffect(() => {
    if (!('DeviceOrientationEvent' in window)) return
    let handler = null
    const onOrientation = (event) => {
      // webkitCompassHeading for iOS, alpha for Android (0 = North)
      const heading = event.webkitCompassHeading ?? (360 - (event.alpha || 0))
      if (Number.isFinite(heading)) {
        setDeviceHeading(heading)
      }
    }
    const requestPermission = async () => {
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        try {
          const permission = await DeviceOrientationEvent.requestPermission()
          if (permission === 'granted') {
            window.addEventListener('deviceorientation', onOrientation)
          }
        } catch {
          /* permission denied */
        }
      } else {
        window.addEventListener('deviceorientation', onOrientation)
      }
    }
    requestPermission()
    return () => {
      window.removeEventListener('deviceorientation', onOrientation)
    }
  }, [])

  /* ---------- trail recording ---------- */
  const tracker = useTracker({
    onPoint: (point) => {
      setTrip((current) => ({ ...current, track: [...current.track, point] }))
    },
    onPosition: (point, acc) => {
      setMyPosition({ lat: point.lat, lng: point.lng })
      setAccuracy(acc)
      setTrip((current) =>
        current.location
          ? current
          : { ...current, location: { ...point, label: 'My location' } }
      )
    }
  })

  /* ---------- turn-by-turn navigation ---------- */
  const navigation = useNavigation({
    onPosition: (point, acc) => {
      setMyPosition({ lat: point.lat, lng: point.lng })
      setAccuracy(acc)

      const current = navRef.current
      if (!current?.active || !current.route) return
      const projected = projectOnRoute(current.route, point)
      if (!projected) return

      const state = navigationState(current.route, projected.distanceAlong)
      const remaining = state.remaining
      const remainingMin =
        current.route.distance > 0
          ? (remaining / current.route.distance) * (current.route.duration / 60)
          : 0
      // The routed line ends on the nearest road, which can be a little away
      // from the pin the walker actually tapped. Count arrival at either.
      const targetPin = tripRef.current.pins.find(
        (p) => p.id === current.targetPinId
      )
      const distanceToPin = targetPin ? haversine(point, targetPin) : Infinity
      const arrived = remaining <= 15 || distanceToPin <= 30
      const offRoute = projected.distanceToRoute > 70

      setNav((prev) =>
        prev?.active
          ? {
              ...prev,
              position: point,
              distanceAlong: projected.distanceAlong,
              distanceToRoute: projected.distanceToRoute,
              offRoute,
              arrived,
              stepIndex: state.nextIndex,
              currentIndex: state.current,
              step: state.next,
              distanceToStep: state.distanceToNext,
              remaining: arrived ? 0 : remaining,
              remainingMin: arrived ? 0 : remainingMin
            }
          : prev
      )

      if (!speakRef.current) return
      if (arrived) {
        if (lastSpokenStep.current !== 'arrived') {
          lastSpokenStep.current = 'arrived'
          speakText('You have arrived at your destination.')
        }
      } else if (state.nextIndex !== lastSpokenStep.current) {
        lastSpokenStep.current = state.nextIndex
        speakText(announceStep(state.next, state.distanceToNext))
      } else if (state.distanceToNext < 35 && lastCloseStep.current !== state.nextIndex) {
        lastCloseStep.current = state.nextIndex
        speakText(announceStep(state.next, 0))
      }
    }
  })

  useEffect(() => {
    if (navigation.error) showToast(navigation.error, 'error')
  }, [navigation.error, showToast])

  const stopNavigation = () => {
    navigation.stop()
    setNav(null)
    lastSpokenStep.current = -1
    lastCloseStep.current = -1
    try {
      window.speechSynthesis?.cancel()
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    if (!nav?.active) return
    if (!trip.pins.some((p) => p.id === nav.targetPinId)) stopNavigation()
  }, [trip.pins, nav?.active, nav?.targetPinId]) // eslint-disable-line react-hooks/exhaustive-deps

  const startNavigation = async () => {
    const pin =
      trip.pins.find((p) => p.id === selectedPinId) || trip.pins[trip.pins.length - 1]
    if (!pin) {
      showToast('Add a viewing stop first.', 'info')
      return
    }

    const data = routeRef.current?.data
    if (!data || data.mode !== prefs.mode || routeRef.current?.key !== routeKey) {
      showToast('Directions are still loading. Try again in a moment.', 'info')
      return
    }

    const targetIndex = trip.pins.findIndex((p) => p.id === pin.id)
    let navRoute = routeToPin(data, targetIndex)
    const from = myPosition

    // If the walker has already left the start point, guide them from here.
    if (from && trip.location && haversine(from, trip.location) > 250) {
      try {
        navRoute = await fetchRoute({ points: [from, pin], mode: prefs.mode })
      } catch {
        /* fall back to the planned route */
      }
    }
    if (!navRoute) {
      showToast('Could not build a route to that stop.', 'error')
      return
    }

    if (tracker.active) tracker.stop()
    setAddMode(false)
    lastSpokenStep.current = -1
    lastCloseStep.current = -1

    const startPoint = from || trip.location
    const projected = startPoint ? projectOnRoute(navRoute, startPoint) : null
    const distanceAlong =
      projected && projected.distanceToRoute < 150 ? projected.distanceAlong : 0
    const state = navigationState(navRoute, distanceAlong)

    setNav({
      active: true,
      route: navRoute,
      targetPinId: pin.id,
      position: from || null,
      distanceAlong,
      distanceToRoute: projected?.distanceToRoute ?? null,
      stepIndex: state.nextIndex,
      currentIndex: state.current,
      step: state.next,
      distanceToStep: state.distanceToNext,
      remaining: state.remaining,
      remainingMin:
        navRoute.distance > 0
          ? (state.remaining / navRoute.distance) * (navRoute.duration / 60)
          : 0,
      offRoute: false,
      arrived: false,
      rerouting: false
    })

    setTab('plan')
    navigation.start()
    if (startPoint) {
      setFlyTo({ ...startPoint, zoom: 16, nonce: Date.now() })
    }
    if (speakRef.current) {
      speakText(`Starting navigation. ${announceStep(state.next, state.distanceToNext)}`)
    }
  }

  const rerouteNavigation = async () => {
    const current = navRef.current
    if (!current?.active) return
    const pin = trip.pins.find((p) => p.id === current.targetPinId)
    const from = myPosition || current.position || trip.location
    if (!pin || !from) {
      showToast('Need a current position to recalculate.', 'error')
      return
    }

    setNav((n) => (n ? { ...n, rerouting: true, offRoute: false } : n))
    try {
      const data = await fetchRoute({ points: [from, pin], mode: prefs.mode })
      if (!data) throw new Error('No route found from here.')
      const state = navigationState(data, 0)
      lastSpokenStep.current = -1
      lastCloseStep.current = -1
      setNav((n) =>
        n
          ? {
              ...n,
              route: data,
              distanceAlong: 0,
              distanceToRoute: 0,
              offRoute: false,
              arrived: false,
              rerouting: false,
              stepIndex: state.nextIndex,
              currentIndex: state.current,
              step: state.next,
              distanceToStep: state.distanceToNext,
              remaining: data.distance,
              remainingMin: data.duration / 60
            }
          : n
      )
      if (speakRef.current) speakText('Route recalculated.')
    } catch (err) {
      setNav((n) => (n ? { ...n, rerouting: false, offRoute: true } : n))
      showToast(err?.message || 'Could not recalculate the route.', 'error')
    }
  }

  const toggleSpeak = () => {
    setPrefs((p) => {
      const next = !p.speak
      if (!next) {
        try {
          window.speechSynthesis?.cancel()
        } catch {
          /* ignore */
        }
      }
      return { ...p, speak: next }
    })
  }

  const toggleDirections = () => {
    const turningOn = prefs.routing === false
    if (!turningOn) stopNavigation()
    setPrefs((p) => ({ ...p, routing: turningOn }))
  }

  const startRecording = () => {
    if (navRef.current?.active) stopNavigation()
    tracker.start()
  }

  /* ---------- restore / import ---------- */
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const shared = await readShareHash()
        if (shared) {
          const imported = normalizeTrip(shared)
          if (!alive) return
          if (imported) {
            if (shared.settings) {
              setPrefs((p) => ({
                ...p,
                ...shared.settings,
                darkTiles: p.darkTiles
              }))
            }
            setTrip(imported)
            setSelectedPinId(imported.pins[imported.pins.length - 1]?.id || null)
            setAddMode(false)
            if (imported.location) {
              setFlyTo({ ...imported.location, zoom: 13, nonce: Date.now() })
            }
            showToast('Shared trip loaded')
          }
          clearShareHash()
          return
        }

        const saved = loadTrips()
        const last = normalizeTrip(loadLastTrip())
        const candidate =
          last?.location ? last : saved.length ? normalizeTrip(saved[saved.length - 1]) : null
        if (candidate) {
          setTrip(candidate)
          setSelectedPinId(candidate.pins[candidate.pins.length - 1]?.id || null)
          setAddMode(false)
          if (candidate.location) {
            setFlyTo({ ...candidate.location, zoom: 13, nonce: Date.now() })
          }
        }
      } catch (err) {
        if (alive) showToast(err?.message || 'That share link could not be opened.', 'error')
        clearShareHash()
      } finally {
        if (alive) setReady(true)
      }
    })()
    return () => {
      alive = false
    }
  }, [showToast])

  /* ---------- sun times ---------- */
  useEffect(() => {
    if (!trip.location) {
      setSun({ data: null, loading: false, error: '', cached: false })
      return undefined
    }
    const controller = new AbortController()
    setSun({ data: null, loading: true, error: '', cached: false })
    getSunTimes({
      lat: trip.location.lat,
      lng: trip.location.lng,
      date: trip.date,
      signal: controller.signal
    })
      .then(({ data, cached }) => {
        if (!controller.signal.aborted) {
          setSun({ data, loading: false, error: '', cached })
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return
        setSun({
          data: null,
          loading: false,
          error: err?.message || 'Could not load sun times.',
          cached: false
        })
      })
    return () => controller.abort()
  }, [trip.location?.lat, trip.location?.lng, trip.date, sunNonce])

  /* ---------- weather ---------- */
  useEffect(() => {
    if (!trip.location || !sun.data) {
      setWeather({ data: null, loading: false, error: '' })
      return undefined
    }
    const info = getEvent(sun.data, trip.event)
    if (!info.time) {
      setWeather({ data: null, loading: false, error: '' })
      return undefined
    }
    const eventDate = new Date(info.time)
    const dateStr = eventDate.toISOString().split('T')[0]
    const hour = eventDate.getHours()
    const tz = sun.data.tzid || 'auto'

    setWeather({ data: null, loading: true, error: '' })
    fetchWeather({
      lat: trip.location.lat,
      lng: trip.location.lng,
      date: dateStr,
      hour,
      timezone: tz
    })
      .then((data) => {
        setWeather({ data, loading: false, error: '' })
      })
      .catch((err) => {
        setWeather({ data: null, loading: false, error: err?.message || 'Could not load weather.' })
      })
  }, [trip.location?.lat, trip.location?.lng, trip.date, sun.data, trip.event])

  /* ---------- directions ---------- */
  const routeKey = trip.location
    ? `${trip.location.lat.toFixed(5)},${trip.location.lng.toFixed(5)}|${trip.pins
        .map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`)
        .join('|')}|${prefs.mode}`
    : ''

  useEffect(() => {
    if (prefs.routing === false || !trip.location || !trip.pins.length) {
      setRoute({ status: 'idle', data: null, error: '' })
      return undefined
    }

    const controller = new AbortController()
    const timer = setTimeout(() => {
      setRoute((prev) => ({
        status: 'loading',
        data: prev.key === routeKey ? prev.data : null,
        error: '',
        key: routeKey
      }))
      fetchRoute({
        points: [trip.location, ...trip.pins],
        mode: prefs.mode,
        signal: controller.signal,
        dateTime: prefs.arriveBy ? new Date(prefs.arriveBy).toISOString() : (leaveMs ? new Date(leaveMs).toISOString() : undefined)
      })
        .then((data) => {
          if (controller.signal.aborted) return
          setRoute({ status: 'ready', data, error: '', key: routeKey })
        })
        .catch((err) => {
          if (err?.name === 'AbortError' || controller.signal.aborted) return
          setRoute({
            status: 'error',
            data: null,
            error: err?.message || 'Could not load directions.',
            key: routeKey
          })
        })
    }, 450)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
    // routeKey encodes location, every pin and the travel mode.
  }, [routeKey, prefs.routing, routeNonce]) // eslint-disable-line react-hooks/exhaustive-deps

  // Never pass an old route to the UI while new waypoints are debouncing.
  const currentRoute = route.key === routeKey ? route : null

  /* ---------- autosave ---------- */
  useEffect(() => {
    if (!ready) return undefined
    const timer = setTimeout(() => {
      const snapshot = { ...tripRef.current, updatedAt: Date.now() }
      saveLastTrip(snapshot)
      savePrefs(prefs)
      if (snapshot.location) {
        setTrips((prev) => {
          const exists = prev.some((t) => t.id === snapshot.id)
          const next = exists
            ? prev.map((t) => (t.id === snapshot.id ? snapshot : t))
            : [...prev, snapshot]
          saveTrips(next.slice(-60))
          return next.slice(-60)
        })
      }
    }, 900)
    return () => clearTimeout(timer)
  }, [trip, prefs, ready])

  /* ---------- keep the in-progress trail safe while recording ---------- */
  useEffect(() => {
    if (!tracker.active) return undefined
    const id = setInterval(() => {
      saveLastTrip({ ...tripRef.current, updatedAt: Date.now() })
    }, 15000)
    const onUnload = () => saveLastTrip({ ...tripRef.current, updatedAt: Date.now() })
    window.addEventListener('beforeunload', onUnload)
    return () => {
      clearInterval(id)
      window.removeEventListener('beforeunload', onUnload)
    }
  }, [tracker.active])

  /* ---------- install prompt ---------- */
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault()
      setInstallPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const install = async () => {
    if (!installPrompt) {
      showToast('Use your browser menu → Install app, or Share → Add to Home Screen on iPhone.', 'info')
      return
    }
    installPrompt.prompt()
    try {
      await installPrompt.userChoice
    } catch {
      /* ignore */
    }
    setInstallPrompt(null)
  }

  /* ---------- map interaction ---------- */
  const handleMapClick = useCallback(
    ({ lat, lng }) => {
      const current = tripRef.current
      if (!current.location) {
        setTrip({
          ...current,
          location: { lat, lng, label: 'Dropped pin' }
        })
        setFlyTo({ lat, lng, zoom: 13, nonce: Date.now() })
        showToast('Start point set — now add a stop')
        return
      }
      if (!addModeRef.current) return
      const pin = createPin(lat, lng)
      const keepTargetId =
        current.pins.length > 0
          ? (selectedPinIdRef.current || current.pins[current.pins.length - 1]?.id || null)
          : null
      setTrip({ ...current, pins: [...current.pins, pin] })
      if (keepTargetId) setSelectedPinId(keepTargetId)
      else setSelectedPinId(pin.id)
      showToast(keepTargetId ? 'Stop added — use target icon to plan around it' : 'Stop added — name it in Stops')
    },
    [showToast]
  )

  const startAddMode = useCallback(() => {
    if (!tripRef.current.location) {
      setAddMode(true)
      showToast('Tap the map to set your start point first', 'info')
      return
    }
    setAddMode(true)
    showToast('Tap the map to place a stop', 'info')
  }, [showToast])

  const importWaypoints = ({ pins = [], track = [], trip = null, fileName }) => {
    // Handle full trip import from GPX metadata
    if (trip) {
      const importedPins = (trip.pins || [])
        .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
        .map((p) => ({ ...createPin(p.lat, p.lng), name: p.name || '' }))
      const importedTrack = (trip.track || []).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))

      const newTrip = {
        ...createTrip(),
        name: trip.metadata?.name || fileName || 'Imported trip',
        date: trip.metadata?.time ? new Date(trip.metadata.time).toISOString().split('T')[0] : todayISO(),
        location: importedPins[0]
          ? { lat: importedPins[0].lat, lng: importedPins[0].lng, label: importedPins[0].name || 'Start point' }
          : importedTrack[0]
            ? { lat: importedTrack[0].lat, lng: importedTrack[0].lng, label: 'Start point' }
            : null,
        pins: importedPins,
        track: importedTrack,
        settings: { mode: 'drive' }
      }
      setTrip(newTrip)
      setSelectedPinId(importedPins[importedPins.length - 1]?.id || null)
      setAddMode(false)
      if (newTrip.location) {
        setFlyTo({ ...newTrip.location, zoom: 13, nonce: Date.now() })
      }
      return
    }

    // Legacy waypoint import
    const importedPins = pins
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
      .map((p) => ({ ...createPin(p.lat, p.lng), name: p.name || '' }))
    const importedTrack = track.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))

    setTrip((current) => {
      const nextPins = [...current.pins, ...importedPins]
      const nextTrack = current.track.length ? current.track : importedTrack
      const nextLocation =
        current.location ||
        (importedPins[0]
          ? { lat: importedPins[0].lat, lng: importedPins[0].lng, label: importedPins[0].name || 'Imported waypoint' }
          : importedTrack[0]
            ? { lat: importedTrack[0].lat, lng: importedTrack[0].lng, label: 'Imported track' }
            : null)
      return { ...current, location: nextLocation, pins: nextPins, track: nextTrack }
    })

    if (importedPins.length) {
      const last = importedPins[importedPins.length - 1]
      setSelectedPinId(last.id)
      setFlyTo({ lat: last.lat, lng: last.lng, zoom: 13, nonce: Date.now() })
      setAddMode(false)
    } else if (importedTrack.length) {
      setFlyTo({ lat: importedTrack[0].lat, lng: importedTrack[0].lng, zoom: 13, nonce: Date.now() })
    }
  }

  const addStopAt = useCallback(
    (point) => {
      if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return
      if (!tripRef.current.location) {
        setTrip((current) => ({
          ...current,
          location: { lat: point.lat, lng: point.lng, label: point.name || 'Searched place' }
        }))
        setFlyTo({ lat: point.lat, lng: point.lng, zoom: 13, nonce: Date.now() })
        showToast('Start point set — now add a stop', 'info')
        return
      }
      const pin = { ...createPin(point.lat, point.lng), name: point.name || '' }
      const current = tripRef.current
      const keepTargetId =
        current.pins.length > 0
          ? (selectedPinIdRef.current || current.pins[current.pins.length - 1]?.id || null)
          : null
      setTrip((curr) => ({ ...curr, pins: [...curr.pins, pin] }))
      if (keepTargetId) setSelectedPinId(keepTargetId)
      else setSelectedPinId(pin.id)
      setFlyTo({ lat: pin.lat, lng: pin.lng, zoom: 14, nonce: Date.now() })
      showToast(keepTargetId ? 'Stop added — use target icon to plan around it' : 'Stop added from search')
      medium()
    },
    [showToast, medium]
  )

  const toggleAddMode = () => {
    if (!tripRef.current.location) {
      setAddMode(true)
      showToast('Tap the map to set your start point first', 'info')
      return
    }
    setAddMode((v) => !v)
  }

  const updatePin = (id, patch) => {
    setTrip((current) => ({
      ...current,
      pins: current.pins.map((p) => (p.id === id ? { ...p, ...patch } : p))
    }))
  }

  const removePin = (id) => {
    setTrip((current) => {
      const pins = current.pins.filter((p) => p.id !== id)
      if (id === selectedPinId) {
        setSelectedPinId(pins[pins.length - 1]?.id || null)
      }
      return { ...current, pins }
    })
    medium()
  }

  const movePin = (id, dir) => {
    setTrip((current) => {
      const index = current.pins.findIndex((p) => p.id === id)
      const next = index + dir
      if (index < 0 || next < 0 || next >= current.pins.length) return current
      const pins = [...current.pins]
      const [pin] = pins.splice(index, 1)
      pins.splice(next, 0, pin)
      return { ...current, pins }
    })
  }

  const movePinOnMap = (id, ll) => {
    setTrip((current) => ({
      ...current,
      pins: current.pins.map((p) => (p.id === id ? { ...p, lat: ll.lat, lng: ll.lng } : p))
    }))
  }

  const clearPins = () => {
    setTrip((current) => ({ ...current, pins: [] }))
    setSelectedPinId(null)
  }

  const optimizeOrder = () => {
    setTrip((current) => {
      if (!current.location || current.pins.length < 3) return current
      const optimized = optimizePinOrder({ start: current.location, pins: current.pins })
      return { ...current, pins: optimized }
    })
    // Trigger route refetch by incrementing nonce
    setRouteNonce((n) => n + 1)
    showToast('Stops reordered for shortest route')
    success()
  }

  /* ---------- saved places ---------- */
  const addPlaceAt = useCallback(
    (point) => {
      if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return
      const place = { lat: point.lat, lng: point.lng, name: '', kind: 'viewpoint', note: '' }
      const newPlace = addPlace(place)
      setPlaces((prev) => [...prev, newPlace])
      setSelectedPlaceId(newPlace.id)
      setFlyTo({ lat: point.lat, lng: point.lng, zoom: 14, nonce: Date.now() })
      showToast('Place saved — tap to edit or add to trip', 'success')
      medium()
    },
    [showToast, medium]
  )

  const updatePlace = (id, patch) => {
    const updated = updatePlaceStorage(id, patch)
    if (updated) {
      setPlaces((prev) => prev.map((p) => (p.id === id ? updated : p)))
    }
  }

  const removePlace = (id) => {
    if (id === '__ALL__') {
      // Clear all places
      savePlaces([])
      setPlaces([])
      setSelectedPlaceId(null)
      showToast('All saved places cleared')
      return
    }
    removePlaceStorage(id)
    setPlaces((prev) => prev.filter((p) => p.id !== id))
    if (id === selectedPlaceId) {
      setSelectedPlaceId(null)
    }
    showToast('Place removed')
  }

  const selectPlace = (id) => {
    const place = placesRef.current.find((p) => p.id === id)
    if (place) {
      setSelectedPlaceId(id)
      setFlyTo({ lat: place.lat, lng: place.lng, zoom: 14, nonce: Date.now() })
    }
  }

  const addPlaceToTrip = (place) => {
    if (!tripRef.current.location) {
      setTrip((current) => ({
        ...current,
        location: { lat: place.lat, lng: place.lng, label: place.name || 'Saved place' }
      }))
      setFlyTo({ lat: place.lat, lng: place.lng, zoom: 13, nonce: Date.now() })
      showToast('Start point set — now add a stop', 'info')
      return
    }
    const pin = {
      ...createPin(place.lat, place.lng),
      name: place.name || '',
      kind: place.kind || 'viewpoint',
      note: place.note || ''
    }
    const current = tripRef.current
    const keepTargetId =
      current.pins.length > 0
        ? (selectedPinIdRef.current || current.pins[current.pins.length - 1]?.id || null)
        : null
    setTrip((curr) => ({ ...curr, pins: [...curr.pins, pin] }))
    if (keepTargetId) setSelectedPinId(keepTargetId)
    else setSelectedPinId(pin.id)
    setFlyTo({ lat: pin.lat, lng: pin.lng, zoom: 14, nonce: Date.now() })
    showToast(keepTargetId ? 'Stop added from saved place' : 'Stop added from saved place — name it in Stops')
    setTab('stops')
  }

  const addPlaceManually = () => {
    if (!tripRef.current.location && !myPosition) {
      showToast('Tap the map to set your start point first', 'info')
      return
    }
    const point = myPosition || tripRef.current.location
    if (point) {
      addPlaceAt(point)
    }
  }

  const clearTrack = () => {
    setTrip((current) => ({ ...current, track: [] }))
    setMyPosition(null)
  }

  /* ---------- trips ---------- */
  const handleSaveTrip = (name) => {
    const snapshot = { ...tripRef.current, name, updatedAt: Date.now() }
    setTrip(snapshot)
    setTrips((prev) => {
      const next = [...prev.filter((t) => t.id !== snapshot.id), snapshot].slice(-60)
      saveTrips(next)
      return next
    })
    showToast('Trip saved to this device')
  }

  const loadTrip = (saved) => {
    const normalized = normalizeTrip(saved)
    if (!normalized) return
    setTrip(normalized)
    setSelectedPinId(normalized.pins[normalized.pins.length - 1]?.id || null)
    setAddMode(false)
    setDialog(null)
    if (normalized.location) {
      setFlyTo({ ...normalized.location, zoom: 13, nonce: Date.now() })
    }
    showToast(`Loaded ${normalized.name || 'trip'}`)
  }

  const deleteTrip = (id) => {
    setTrips((prev) => {
      const next = prev.filter((t) => t.id !== id)
      saveTrips(next)
      return next
    })
    if (id === tripRef.current.id) {
      setTrip(createTrip())
      setSelectedPinId(null)
      setMyPosition(null)
      setAddMode(true)
      if (tracker.active) tracker.stop()
      if (navRef.current?.active) stopNavigation()
    }
    showToast('Trip deleted')
  }

  const newTrip = () => {
    setTrip(createTrip())
    setSelectedPinId(null)
    setMyPosition(null)
    setAddMode(true)
    setTab('sun')
    setDialog(null)
    if (navRef.current?.active) stopNavigation()
    showToast('New trip started')
  }

  const eraseAll = () => {
    clearAll()
    setTrips([])
    setPrefs(DEFAULT_PREFS)
    setTrip(createTrip())
    setSelectedPinId(null)
    setMyPosition(null)
    setSun({ data: null, loading: false, error: '', cached: false })
    setRoute({ status: 'idle', data: null, error: '' })
    setDialog(null)
    if (navRef.current?.active) stopNavigation()
    showToast('All local data erased')
  }

  const changePrefs = (patch) => {
    if (patch.mode && patch.mode !== prefs.mode && navRef.current?.active) {
      stopNavigation()
    }
    setPrefs((p) => ({ ...p, ...patch }))
  }

  const moonEvents = useMemo(
    () => getMoonEvents(sun.data, trip.location?.lat, trip.location?.lng),
    [sun.data, trip.location?.lat, trip.location?.lng]
  )

  const tripDistance = trip.location
    ? trip.pins.reduce(
        (total, pin, i) =>
          total + haversine(i === 0 ? trip.location : trip.pins[i - 1], pin),
        0
      )
    : 0

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand__logo" aria-hidden="true">
            <Icon name="sunrise" size={22} />
          </span>
          <div className="brand__text">
            <strong>Chasing the Sun</strong>
            <span>Sunrise &amp; sunset trip planner</span>
          </div>
        </div>

        <div className="topbar__actions">
          {!window.matchMedia?.('(display-mode: standalone)')?.matches && (
            <button
              className="btn btn--ghost btn--small hide-narrow"
              onClick={install}
              aria-label="Install app"
              title="Install app"
            >
              <Icon name="install" size={16} />
              <span>Install</span>
            </button>
          )}
          <button
            className="btn btn--ghost btn--small"
            onClick={() => setDialog('save')}
            aria-label="Save trip"
            title="Save trip"
          >
            <Icon name="save" size={16} />
            <span className="hide-narrow">Save</span>
          </button>
          <button
            className="btn btn--ghost btn--small"
            onClick={() => setDialog('trips')}
            aria-label="Saved trips"
            title="Saved trips"
          >
            <Icon name="folder" size={16} />
            <span className="hide-narrow">Trips</span>
            {trips.length > 0 && <span className="count-pill">{trips.length}</span>}
          </button>
          <button className="btn btn--accent btn--small" onClick={() => setDialog('share')}>
            <Icon name="share" size={16} />
            <span>Share</span>
          </button>
          <button
            className="btn btn--ghost btn--small"
            onClick={() => downloadIcs(trip, sun.data, trip.event, leaveMs)}
            aria-label="Export to calendar"
            title="Export trip to calendar (.ics)"
            disabled={!trip.location || !sun.data || !leaveMs}
          >
            <Icon name="calendar" size={16} />
            <span className="hide-narrow">Calendar</span>
          </button>
        </div>
      </header>

      <main className="layout">
        <section className="map-area">
          <MapView
            location={trip.location}
            pins={trip.pins}
            selectedPinId={selectedPinId}
            track={trip.track}
            myPosition={myPosition}
            accuracy={accuracy}
            sunData={sun.data}
            moonEvents={moonEvents}
            showMoon={prefs.showMoon}
            showRealtime={prefs.showRealtime}
            event={trip.event}
            darkTiles={prefs.darkTiles}
            addMode={addMode}
            route={currentRoute?.data && currentRoute.data.mode === prefs.mode ? currentRoute.data : null}
            navigation={nav}
            follow={Boolean(nav?.active)}
            onMapClick={handleMapClick}
            onPinSelect={setSelectedPinId}
            onPinMove={movePinOnMap}
            fitSignal={fitSignal}
            flyTo={flyTo}
            savedPlaces={places}
            selectedPlaceId={selectedPlaceId}
            onPlaceSelect={selectPlace}
            onPlaceAdd={addPlaceAt}
            addModeActive={addMode}
            mapOrientation={prefs.mapOrientation}
            deviceHeading={deviceHeading}
          />

          {!trip.location && (
            <div className="map-empty">
              <div className="map-empty__card">
                <span className="map-empty__icon">
                  <Icon name="sunrise" size={26} />
                </span>
                <h2>Plan around the light</h2>
                <p>
                  Start from where you are, then pin the spot where you want to watch the sun.
                  Tap the map anywhere to begin.
                </p>
                <button className="btn btn--accent btn--block" onClick={locate} disabled={locating}>
                  <Icon name="locate" size={17} />
                  {locating ? 'Finding you…' : 'Use my location'}
                </button>
                <span className="map-empty__hint">or tap the map to drop a start point</span>
              </div>
            </div>
          )}

          {trip.location && addMode && !nav?.active && (
            <div className="map-hint">
              <span className="map-hint__dot" />
              Tap the map to add a stop
              <button className="btn btn--small btn--soft" onClick={() => setAddMode(false)}>
                Done
              </button>
            </div>
          )}

          {nav?.active && (
            <div className="nav-banner" role="status" aria-live="polite">
              <span className="nav-banner__arrow">
                <Icon name={nav.arrived ? 'arrive' : maneuverIconName(nav.step)} size={20} />
              </span>
              <div className="nav-banner__text">
                <strong>
                  {nav.arrived
                    ? 'Arrived at your stop'
                    : `${formatDistance(nav.distanceToStep || 0, prefs.units)} · ${
                        nav.step?.type === 'arrive'
                          ? 'Continue to your stop'
                          : nav.step?.instruction || 'Continue'
                      }`}
                </strong>
                <span>
                  {formatDistance(nav.remaining || 0, prefs.units)} left ·{' '}
                  {formatDuration(nav.remainingMin || 0)}
                </span>
              </div>
              <button
                className="btn btn--small btn--soft"
                onClick={stopNavigation}
                aria-label="End travel"
              >
                End
              </button>
            </div>
          )}

          <div className="map-tools">
            <button
              className="map-tool"
              onClick={() => setFitSignal(Date.now())}
              aria-label="Fit trip on map"
              title="Fit trip"
            >
              <Icon name="route" size={18} />
            </button>
            <button
              className="map-tool"
              onClick={locate}
              aria-label="Go to my location"
              title="My location"
              disabled={locating}
            >
              <Icon name="locate" size={18} />
            </button>
            <button
              className={`map-tool${prefs.darkTiles ? ' is-active' : ''}`}
              onClick={() => changePrefs({ darkTiles: !prefs.darkTiles })}
              aria-label="Toggle dark map"
              aria-pressed={prefs.darkTiles}
              title={prefs.darkTiles ? 'Use light map' : 'Use dark map'}
            >
              <Icon name={prefs.darkTiles ? 'moon' : 'sun'} size={18} />
            </button>
            <button
              className={`map-tool${prefs.mapOrientation !== 'north' ? ' is-active' : ''}`}
              onClick={() => changePrefs({ mapOrientation: prefs.mapOrientation === 'north' ? 'heading' : prefs.mapOrientation === 'heading' ? 'route' : 'north' })}
              aria-label={`Map orientation: ${prefs.mapOrientation}`}
              aria-pressed={prefs.mapOrientation !== 'north'}
              title={`Map orientation: ${prefs.mapOrientation === 'north' ? 'North up' : prefs.mapOrientation === 'heading' ? 'Heading up (compass)' : 'Route up'}. Click to cycle.`}
            >
              <Icon name={prefs.mapOrientation === 'north' ? 'compass' : prefs.mapOrientation === 'heading' ? 'navigation' : 'route'} size={18} />
            </button>
          </div>

          <button
            className={`map-fab${addMode && trip.location ? ' is-active' : ''}`}
            onClick={toggleAddMode}
            aria-label={
              addMode && trip.location ? 'Finish adding stops' : 'Add a stop on the map'
            }
            title={addMode && trip.location ? 'Finish adding stops' : 'Add a stop'}
          >
            <Icon name={addMode && trip.location ? 'check' : 'plus'} size={18} />
            <span>{addMode && trip.location ? 'Tap map…' : 'Add stop'}</span>
          </button>

          {trip.pins.length > 0 && (
            <div className="map-badge">
              {trip.pins.length} {trip.pins.length === 1 ? 'stop' : 'stops'} ·{' '}
              {formatDistance(tripDistance, prefs.units)} route
            </div>
          )}
        </section>

        <aside className="panel">
          <nav className="tabs" aria-label="Planner sections">
            {[
              { id: 'sun', label: 'Sun', icon: 'sun' },
              { id: 'plan', label: 'Plan', icon: 'clock' },
              { id: 'waypoints', label: 'Waypoints', icon: 'pin', badge: trip.pins.length + places.length },
              { id: 'track', label: 'Track', icon: 'route' }
            ].map((t) => (
              <button
                key={t.id}
                className={tab === t.id ? 'is-active' : ''}
                onClick={() => setTab(t.id)}
                aria-current={tab === t.id ? 'page' : undefined}
              >
                <Icon name={t.icon} size={18} />
                <span>{t.label}</span>
                {t.badge > 0 && <span className="tab-badge">{t.badge}</span>}
              </button>
            ))}
          </nav>

          <div className="panel-scroll" ref={panelScrollRef}>
            <div className={`tabpanel${tab === 'sun' ? ' is-active' : ''}`}>
              <SunCard
                sun={sun}
                event={trip.event}
                onEventChange={(event) => setTrip((t) => ({ ...t, event }))}
                date={trip.date}
                onDateChange={(date) => setTrip((t) => ({ ...t, date }))}
                onRetry={() => setSunNonce((n) => n + 1)}
                showMoon={prefs.showMoon}
                onToggleMoon={() => changePrefs({ showMoon: !prefs.showMoon })}
                showRealtime={prefs.showRealtime}
                onToggleRealtime={() => changePrefs({ showRealtime: !prefs.showRealtime })}
              />
              <LocationCard
                location={trip.location}
                tz={sun.data?.tzid}
                onSetLocation={(location) => {
                  setGeoError('')
                  setTrip((current) => ({ ...current, location }))
                  if (location) setFlyTo({ ...location, zoom: 13, nonce: Date.now() })
                }}
                onLocate={locate}
                locating={locating}
                geoError={geoError}
              />
            </div>

            <div className={`tabpanel${tab === 'plan' ? ' is-active' : ''}`}>
              <PlanCard
                sun={sun}
                event={trip.event}
                location={trip.location}
                pins={trip.pins}
                places={places}
                selectedPinId={selectedPinId}
                onSelectPin={setSelectedPinId}
                prefs={prefs}
                onPrefsChange={changePrefs}
                onAddStop={startAddMode}
                onAddStopAt={addStopAt}
                onUseLocation={locate}
                locating={locating}
                route={currentRoute}
                nav={nav}
                navError={navigation.error}
                onStartNavigation={startNavigation}
                onStopNavigation={stopNavigation}
                onReroute={rerouteNavigation}
                onToggleDirections={toggleDirections}
                onToggleSpeak={toggleSpeak}
                onRetryRoute={() => setRouteNonce((n) => n + 1)}
                weather={weather}
              />
            </div>

            <div className={`tabpanel${tab === 'waypoints' ? ' is-active' : ''}`}>
              <WaypointsCard
                /* Trip stops */
                pins={trip.pins}
                location={trip.location}
                selectedPinId={selectedPinId}
                units={prefs.units}
                mode={prefs.mode}
                route={currentRoute}
                onSelectPin={(id) => {
                  setSelectedPinId(id)
                  setTab('plan')
                }}
                onUpdatePin={updatePin}
                onRemovePin={removePin}
                onReorder={movePin}
                onClearPins={clearPins}
                onAddStop={startAddMode}
                onAddStopAt={addStopAt}
                onFit={() => setFitSignal(Date.now())}
                onOptimizeOrder={optimizeOrder}
                /* Saved places */
                places={places}
                selectedPlaceId={selectedPlaceId}
                onSelectPlace={selectPlace}
                onUpdatePlace={updatePlace}
                onRemovePlace={removePlace}
                onAddToTrip={addPlaceToTrip}
                onAddPlace={addPlaceManually}
              />
            </div>

            <div className={`tabpanel${tab === 'track' ? ' is-active' : ''}`}>
              <TrackCard
                track={trip.track}
                active={tracker.active}
                accuracy={tracker.accuracy}
                error={tracker.error}
                units={prefs.units}
                onStart={startRecording}
                onStop={tracker.stop}
                onClear={clearTrack}
                onExport={() => downloadGpx({
                  ...trip,
                  sunData: sun.data,
                  event: trip.event,
                  leaveBy: leaveMs,
                  location: trip.location
                })}
                onImport={() => setImportOpen(true)}
              />
              <MediaCard tripId={trip.id} onToast={showToast} />
            </div>

            <footer className="app-foot">
              <span>
                Private by design · no account · trips stay on this device · directions send
                waypoints to Valhalla/FOSSGIS
              </span>
              <button className="link-btn" onClick={() => setDialog('trips')}>
                About
              </button>
            </footer>
          </div>
        </aside>
      </main>

      <ShareDialog
        open={dialog === 'share'}
        onClose={() => setDialog(null)}
        trip={trip}
        prefs={prefs}
        onToast={showToast}
      />
      <ImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={importWaypoints}
        onToast={showToast}
      />
      <TripsDialog
        open={dialog === 'trips' || dialog === 'save'}
        mode={dialog === 'save' ? 'save' : 'list'}
        onClose={() => setDialog(null)}
        trips={trips}
        currentTrip={trip}
        onLoad={loadTrip}
        onDelete={deleteTrip}
        onSave={handleSaveTrip}
        onNew={newTrip}
        onEraseAll={eraseAll}
      />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
