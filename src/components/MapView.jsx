import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { destination, formatClock, compass } from '../lib/geo'
import { getEvent, otherEvent, getRealtimePositions } from '../lib/sun'
import { splitRoute } from '../lib/routing'

export const KIND_META = {
  viewpoint: { label: 'Viewpoint', color: '#ffb44d', icon: '◉' },
  trailhead: { label: 'Trailhead', color: '#5fd6a4', icon: '⛰' },
  parking: { label: 'Parking', color: '#9db4d6', icon: '🅿' },
  water: { label: 'Water', color: '#62b6ff', icon: '≈' },
  campsite: { label: 'Campsite', color: '#b48cff', icon: '⛺' },
  food: { label: 'Food & drink', color: '#ff8fb1', icon: '☕' },
  other: { label: 'Other', color: '#a8b3c9', icon: '•' }
}

function pinIcon(index, kind, selected) {
  const meta = KIND_META[kind] || KIND_META.other
  return L.divIcon({
    className: 'pin-marker-wrap',
    html: `<div class="pin-marker${selected ? ' is-selected' : ''}" style="--pin-color:${meta.color}">
        <span class="pin-marker__dot">${index + 1}</span>
      </div>`,
    iconSize: [30, 40],
    iconAnchor: [15, 39],
    tooltipAnchor: [0, -34]
  })
}

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]
  )
}

function originIcon() {
  return L.divIcon({
    className: 'origin-marker-wrap',
    html: '<div class="origin-marker"><span></span></div>',
    iconSize: [22, 22],
    iconAnchor: [11, 11]
  })
}

function meIcon() {
  return L.divIcon({
    className: 'me-marker-wrap',
    html: '<div class="me-marker"><span></span></div>',
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  })
}

function rayPoints(origin, azimuth, radius, spread = 0) {
  if (!spread) return [origin, destination(origin, azimuth, radius)]
  const steps = 6
  const pts = [origin]
  for (let i = 0; i <= steps; i += 1) {
    const az = azimuth - spread + (spread * 2 * i) / steps
    pts.push(destination(origin, az, radius))
  }
  return pts
}

export const PLACE_KIND_META = {
  viewpoint: { label: 'Viewpoint', color: '#ffb44d', icon: '◉' },
  trailhead: { label: 'Trailhead', color: '#5fd6a4', icon: '⛰' },
  parking: { label: 'Parking', color: '#9db4d6', icon: '🅿' },
  water: { label: 'Water', color: '#62b6ff', icon: '≈' },
  campsite: { label: 'Campsite', color: '#b48cff', icon: '⛺' },
  food: { label: 'Food & drink', color: '#ff8fb1', icon: '☕' },
  other: { label: 'Other', color: '#a8b3c9', icon: '•' }
}

function placeIcon(kind, selected) {
  const meta = PLACE_KIND_META[kind] || PLACE_KIND_META.other
  return L.divIcon({
    className: 'pin-marker-wrap',
    html: `<div class="pin-marker place-marker${selected ? ' is-selected' : ''}" style="--pin-color:${meta.color}">
        <span class="pin-marker__dot">${meta.icon}</span>
      </div>`,
    iconSize: [26, 34],
    iconAnchor: [13, 33],
    tooltipAnchor: [0, -28]
  })
}

export default function MapView({
  location,
  pins = [],
  selectedPinId,
  track = [],
  myPosition,
  accuracy,
  sunData,
  moonEvents = [],
  showMoon = false,
  showRealtime = false,
  event = 'sunrise',
  darkTiles = true,
  addMode = false,
  route = null,
  navigation = null,
  follow = false,
  onMapClick,
  onPinSelect,
  onPinMove,
  fitSignal = 0,
  flyTo = null,
  savedPlaces = [],
  selectedPlaceId,
  onPlaceSelect,
  onPlaceAdd,
  addModeActive = false,
  mapOrientation = 'north', // 'north' | 'heading' | 'route'
  deviceHeading = null
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layersRef = useRef({})
  const cbRef = useRef({})

  cbRef.current = { onMapClick, onPinSelect, onPinMove, onPlaceAdd, onPlaceSelect, addMode, location, addModeActive }

  /* ---------- create map once ---------- */
  useEffect(() => {
    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: true,
      worldCopyJump: true,
      minZoom: 2,
      maxZoom: 19,
      zoomSnap: 0.5,
      wheelPxPerZoomLevel: 90
    })
    mapRef.current = map

    // OSM's public tiles need no API key. Dark mode is applied with a CSS
    // filter on the tile pane so both themes share the same tile source.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> · ' +
        '<a href="https://sunrise-sunset.org" target="_blank" rel="noreferrer">Sun data</a> · ' +
        '<a href="https://valhalla1.openstreetmap.de" target="_blank" rel="noreferrer">Routing by Valhalla/OSM</a>'
    }).addTo(map)

    map.createPane('sun')
    map.getPane('sun').style.zIndex = 410
    map.createPane('route')
    map.getPane('route').style.zIndex = 420
    map.createPane('track')
    map.getPane('track').style.zIndex = 430
    map.createPane('maneuver')
    map.getPane('maneuver').style.zIndex = 610
    map.createPane('pins')
    map.getPane('pins').style.zIndex = 620
    map.createPane('places')
    map.getPane('places').style.zIndex = 615
    map.createPane('me')
    map.getPane('me').style.zIndex = 650
    map.createPane('origin')
    map.getPane('origin').style.zIndex = 650

    L.control.zoom({ position: 'bottomright' }).addTo(map)
    L.control.scale({ position: 'bottomleft', imperial: false, maxWidth: 90 }).addTo(map)

    layersRef.current = {
      sun: L.layerGroup([], { pane: 'sun' }).addTo(map),
      route: L.layerGroup([], { pane: 'route' }).addTo(map),
      track: L.layerGroup([], { pane: 'track' }).addTo(map),
      maneuver: L.layerGroup([], { pane: 'maneuver' }).addTo(map),
      pins: L.layerGroup([], { pane: 'pins' }).addTo(map),
      places: L.layerGroup([], { pane: 'places' }).addTo(map),
      me: L.layerGroup([], { pane: 'me' }).addTo(map),
      origin: L.layerGroup([], { pane: 'origin' }).addTo(map)
    }

    map.setView([25, 0], 2)

    map.on('click', (e) => {
      cbRef.current.onMapClick?.({ lat: e.latlng.lat, lng: e.latlng.lng })
    })

    // Long-press / right-click to add a saved place
    let pressTimer = null
    const startPress = (e) => {
      if (!cbRef.current.onPlaceAdd) return
      pressTimer = setTimeout(() => {
        cbRef.current.onPlaceAdd({ lat: e.latlng.lat, lng: e.latlng.lng })
      }, 600)
    }
    const cancelPress = () => {
      if (pressTimer) clearTimeout(pressTimer)
    }
    map.on('mousedown', startPress)
    map.on('touchstart', startPress)
    map.on('mouseup', cancelPress)
    map.on('touchend', cancelPress)
    map.on('contextmenu', (e) => {
      e.originalEvent.preventDefault()
      cancelPress()
      cbRef.current.onPlaceAdd?.({ lat: e.latlng.lat, lng: e.latlng.lng })
    })

    const raf = requestAnimationFrame(() => map.invalidateSize())
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(containerRef.current)

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      map.remove()
      mapRef.current = null
      layersRef.current = {}
    }
  }, [])

  /* ---------- origin marker ---------- */
  useEffect(() => {
    const layer = layersRef.current.origin
    if (!layer) return
    layer.clearLayers()
    if (!location) return
    L.marker([location.lat, location.lng], { icon: originIcon(), pane: 'me', zIndexOffset: 400 })
      .addTo(layer)
      .bindTooltip('Trip start', { direction: 'top', offset: [0, -12], className: 'map-tip' })
  }, [location])

  /* ---------- planned route through the stops ---------- */
  useEffect(() => {
    const layer = layersRef.current.route
    if (!layer) return
    layer.clearLayers()
    if (!location) return

    const casing = (latlngs, weight = 9) =>
      L.polyline(latlngs, {
        pane: 'route',
        color: '#0b0f1a',
        weight,
        opacity: 0.36,
        lineJoin: 'round',
        lineCap: 'round',
        interactive: false
      }).addTo(layer)

    const line = (latlngs, color, weight = 4, opacity = 0.95) =>
      L.polyline(latlngs, {
        pane: 'route',
        color,
        weight,
        opacity,
        lineJoin: 'round',
        lineCap: 'round',
        interactive: false
      }).addTo(layer)

    // Prefer real road/trail geometry when the router has responded.
    if (route?.coordinates?.length >= 2) {
      const latlngs = route.coordinates.map((p) => [p.lat, p.lng])
      casing(latlngs)

      const travelling =
        navigation?.active && Number.isFinite(navigation.distanceAlong)
      if (travelling) {
        const { before, after } = splitRoute(route, navigation.distanceAlong)
        if (before.length >= 2) {
          line(before.map((p) => [p.lat, p.lng]), '#5c6b86', 3.5, 0.55)
        }
        if (after.length >= 2) {
          line(after.map((p) => [p.lat, p.lng]), '#8fb4ff', 4.5, 0.98)
        } else {
          line(latlngs, '#8fb4ff', 4.5, 0.98)
        }
      } else {
        line(latlngs, '#8fb4ff', 4, 0.9)
      }
      return
    }

    // Fallback: dashed straight-line estimate between the waypoints.
    if (!pins.length) return
    const latlngs = [location, ...pins].map((p) => [p.lat, p.lng])
    casing(latlngs, 6)
    L.polyline(latlngs, {
      pane: 'route',
      color: '#8fb4ff',
      weight: 2,
      opacity: 0.5,
      dashArray: '4 9',
      lineCap: 'round',
      interactive: false
    }).addTo(layer)
  }, [location, pins, route, navigation?.active, navigation?.distanceAlong])

  /* ---------- next-turn marker ---------- */
  useEffect(() => {
    const layer = layersRef.current.maneuver
    if (!layer) return
    layer.clearLayers()
    if (!navigation?.active) return

    const step = navigation.step
    const point = step?.location
    if (!point || navigation.arrived) return

    L.circleMarker([point.lat, point.lng], {
      pane: 'maneuver',
      radius: 8,
      color: '#ffb44d',
      weight: 3,
      fillColor: '#0b0f1a',
      fillOpacity: 0.9,
      interactive: true
    })
      .addTo(layer)
      .bindTooltip(escapeHtml(step.type === 'arrive' ? 'Destination ahead' : step.instruction || 'Next turn'), {
        direction: 'top',
        offset: [0, -8],
        className: 'map-tip'
      })
  }, [navigation?.active, navigation?.route, navigation?.stepIndex, navigation?.arrived])

  /* ---------- pins ---------- */
  useEffect(() => {
    const layer = layersRef.current.pins
    if (!layer) return
    layer.clearLayers()
    pins.forEach((pin, index) => {
      const marker = L.marker([pin.lat, pin.lng], {
        icon: pinIcon(index, pin.kind, pin.id === selectedPinId),
        draggable: true,
        pane: 'pins',
        title: pin.name || `Stop ${index + 1}`,
        zIndexOffset: pin.id === selectedPinId ? 300 : 0
      })
      marker.on('click', () => cbRef.current.onPinSelect?.(pin.id))
      marker.on('dragend', () => {
        const ll = marker.getLatLng()
        cbRef.current.onPinMove?.(pin.id, { lat: ll.lat, lng: ll.lng })
      })
      marker
        .bindTooltip(escapeHtml(pin.name || `Stop ${index + 1}`), {
          permanent: true,
          direction: 'right',
          offset: [14, -12],
          className: `map-tip pin-tip${pin.id === selectedPinId ? ' is-selected' : ''}`
        })
        .addTo(layer)
    })
  }, [pins, selectedPinId])

  /* ---------- saved places ---------- */
  useEffect(() => {
    const layer = layersRef.current.places
    if (!layer) return
    layer.clearLayers()
    savedPlaces.forEach((place) => {
      const marker = L.marker([place.lat, place.lng], {
        icon: placeIcon(place.kind, place.id === selectedPlaceId),
        draggable: true,
        pane: 'places',
        title: place.name || 'Saved place',
        zIndexOffset: place.id === selectedPlaceId ? 200 : 0
      })
      marker.on('click', () => cbRef.current.onPlaceSelect?.(place.id))
      marker.on('dragend', () => {
        const ll = marker.getLatLng()
        cbRef.current.onPlaceMove?.(place.id, { lat: ll.lat, lng: ll.lng })
      })
      marker
        .bindTooltip(escapeHtml(place.name || 'Saved place'), {
          permanent: true,
          direction: 'right',
          offset: [14, -12],
          className: `map-tip place-tip${place.id === selectedPlaceId ? ' is-selected' : ''}`
        })
        .addTo(layer)
    })
  }, [savedPlaces, selectedPlaceId])

  /* ---------- sun / moon direction ---------- */
  useEffect(() => {
    const layer = layersRef.current.sun
    if (!layer) return
    layer.clearLayers()
    if (!location || !sunData) return

    const selectedPin = pins.find((p) => p.id === selectedPinId)
    const origin = selectedPin || location
    const suffix = selectedPin ? ' from this stop' : ''

    const current = getEvent(sunData, event)
    const other = getEvent(sunData, otherEvent(event))

    if (other.azimuth != null) {
      L.polyline(rayPoints(origin, other.azimuth, 2600), {
        pane: 'sun',
        color: other.color,
        weight: 1.5,
        opacity: 0.35,
        dashArray: '1 7',
        interactive: true
      }).addTo(layer).bindTooltip(
        `${other.label} · ${formatClock(other.time, sunData.tzid) || '—'} · ${Math.round(other.azimuth)}°`,
        { direction: 'top', className: 'map-tip' }
      )
    }

    if (current.azimuth != null) {
      L.polygon(rayPoints(origin, current.azimuth, 4600, 15), {
        pane: 'sun',
        color: 'transparent',
        fillColor: current.color,
        fillOpacity: 0.09,
        interactive: false
      }).addTo(layer)

      L.polyline(rayPoints(origin, current.azimuth, 4600), {
        pane: 'sun',
        color: current.color,
        weight: 2.25,
        opacity: 0.9,
        dashArray: '5 8',
        interactive: false
      }).addTo(layer)

      L.circleMarker(destination(origin, current.azimuth, 4400), {
        pane: 'sun',
        radius: 6,
        color: current.color,
        weight: 2,
        fillColor: current.color,
        fillOpacity: 1
      })
        .addTo(layer)
        .bindTooltip(
          `${current.label}${suffix} · ${formatClock(current.time, sunData.tzid) || '—'} · ${Math.round(current.azimuth)}°`,
          { permanent: true, direction: 'top', offset: [0, -8], className: 'map-tip map-tip--sun' }
        )
    }

    if (showMoon) {
      moonEvents.forEach((moon) => {
        if (moon?.azimuth == null) return
        L.polygon(rayPoints(origin, moon.azimuth, 3400, 11), {
          pane: 'sun',
          color: 'transparent',
          fillColor: moon.color,
          fillOpacity: 0.07,
          interactive: false
        }).addTo(layer)

        L.polyline(rayPoints(origin, moon.azimuth, 3400), {
          pane: 'sun',
          color: moon.color,
          weight: 1.8,
          opacity: 0.85,
          dashArray: '2 8',
          interactive: false
        }).addTo(layer)

        L.circleMarker(destination(origin, moon.azimuth, 3200), {
          pane: 'sun',
          radius: 4.5,
          color: moon.color,
          weight: 2,
          fillColor: '#0b0f1a',
          fillOpacity: 0.9
        })
          .addTo(layer)
          .bindTooltip(
            `${moon.label}${suffix} · ${formatClock(moon.time, sunData.tzid) || '—'} · ${Math.round(moon.azimuth)}°`,
            { permanent: true, direction: 'top', offset: [0, -7], className: 'map-tip map-tip--moon' }
          )
      })
    }
  }, [location, sunData, event, pins, selectedPinId, showMoon, moonEvents])

  /* ---------- real-time sun/moon position ---------- */
  useEffect(() => {
    const layer = layersRef.current.sun
    if (!layer) return
    if (!location || !sunData || !showRealtime) return

    const selectedPin = pins.find((p) => p.id === selectedPinId)
    const origin = selectedPin || location
    const suffix = selectedPin ? ' from this stop' : ''

    const updateRealtime = () => {
      layer.clearLayers()
      // Re-draw event rays first (they're in the same layer)
      const current = getEvent(sunData, event)
      const other = getEvent(sunData, otherEvent(event))

      if (other.azimuth != null) {
        L.polyline(rayPoints(origin, other.azimuth, 2600), {
          pane: 'sun',
          color: other.color,
          weight: 1.5,
          opacity: 0.35,
          dashArray: '1 7',
          interactive: true
        }).addTo(layer).bindTooltip(
          `${other.label} · ${formatClock(other.time, sunData.tzid) || '—'} · ${Math.round(other.azimuth)}°`,
          { direction: 'top', className: 'map-tip' }
        )
      }

      if (current.azimuth != null) {
        L.polygon(rayPoints(origin, current.azimuth, 4600, 15), {
          pane: 'sun',
          color: 'transparent',
          fillColor: current.color,
          fillOpacity: 0.09,
          interactive: false
        }).addTo(layer)

        L.polyline(rayPoints(origin, current.azimuth, 4600), {
          pane: 'sun',
          color: current.color,
          weight: 2.25,
          opacity: 0.9,
          dashArray: '5 8',
          interactive: false
        }).addTo(layer)

        L.circleMarker(destination(origin, current.azimuth, 4400), {
          pane: 'sun',
          radius: 6,
          color: current.color,
          weight: 2,
          fillColor: current.color,
          fillOpacity: 1
        })
          .addTo(layer)
          .bindTooltip(
            `${current.label}${suffix} · ${formatClock(current.time, sunData.tzid) || '—'} · ${Math.round(current.azimuth)}°`,
            { permanent: true, direction: 'top', offset: [0, -8], className: 'map-tip map-tip--sun' }
          )
      }

      if (showMoon) {
        moonEvents.forEach((moon) => {
          if (moon?.azimuth == null) return
          L.polygon(rayPoints(origin, moon.azimuth, 3400, 11), {
            pane: 'sun',
            color: 'transparent',
            fillColor: moon.color,
            fillOpacity: 0.07,
            interactive: false
          }).addTo(layer)

          L.polyline(rayPoints(origin, moon.azimuth, 3400), {
            pane: 'sun',
            color: moon.color,
            weight: 1.8,
            opacity: 0.85,
            dashArray: '2 8',
            interactive: false
          }).addTo(layer)

          L.circleMarker(destination(origin, moon.azimuth, 3200), {
            pane: 'sun',
            radius: 4.5,
            color: moon.color,
            weight: 2,
            fillColor: '#0b0f1a',
            fillOpacity: 0.9
          })
            .addTo(layer)
            .bindTooltip(
              `${moon.label}${suffix} · ${formatClock(moon.time, sunData.tzid) || '—'} · ${Math.round(moon.azimuth)}°`,
              { permanent: true, direction: 'top', offset: [0, -7], className: 'map-tip map-tip--moon' }
            )
        })
      }

      // Now draw real-time positions
      const realtime = getRealtimePositions(origin.lat, origin.lng)
      if (!realtime) return

      // Sun: solid orange ray, length based on altitude (longer when higher)
      if (realtime.sun) {
        const { azimuth, altitude } = realtime.sun
        const isUp = altitude > 0
        const radius = isUp ? 5000 : 3000 // Shorter when below horizon
        const weight = isUp ? 3 : 1.5
        const opacity = isUp ? 1 : 0.5
        const color = '#ffb44d'

        L.polyline(rayPoints(origin, azimuth, radius), {
          pane: 'sun',
          color,
          weight,
          opacity,
          interactive: false
        }).addTo(layer)

        L.circleMarker(destination(origin, azimuth, radius - 200), {
          pane: 'sun',
          radius: 7,
          color,
          weight: 2,
          fillColor: color,
          fillOpacity: 1
        })
          .addTo(layer)
          .bindTooltip(
            `☀ Sun now${suffix} · ${Math.round(azimuth)}° ${compass(azimuth)} · alt ${Math.round(altitude)}°${isUp ? ' (above horizon)' : ' (below horizon)'}`,
            { permanent: true, direction: 'top', offset: [0, -8], className: 'map-tip map-tip--realtime' }
          )
      }

      // Moon: solid blue ray
      if (realtime.moon) {
        const { azimuth, altitude } = realtime.moon
        const isUp = altitude > 0
        const radius = isUp ? 4000 : 2500
        const weight = isUp ? 2.5 : 1.5
        const opacity = isUp ? 0.95 : 0.5
        const color = '#a9c8ff'

        L.polyline(rayPoints(origin, azimuth, radius), {
          pane: 'sun',
          color,
          weight,
          opacity,
          interactive: false
        }).addTo(layer)

        L.circleMarker(destination(origin, azimuth, radius - 200), {
          pane: 'sun',
          radius: 6,
          color,
          weight: 2,
          fillColor: '#0b0f1a',
          fillOpacity: 0.9
        })
          .addTo(layer)
          .bindTooltip(
            `☾ Moon now${suffix} · ${Math.round(azimuth)}° ${compass(azimuth)} · alt ${Math.round(altitude)}°${isUp ? ' (above horizon)' : ' (below horizon)'}`,
            { permanent: true, direction: 'top', offset: [0, -7], className: 'map-tip map-tip--realtime' }
          )
      }
    }

    // Initial draw
    updateRealtime()

    // Update every minute
    const interval = setInterval(updateRealtime, 60000)
    return () => clearInterval(interval)
  }, [location, sunData, event, pins, selectedPinId, showMoon, moonEvents, showRealtime])

  /* ---------- recorded track ---------- */
  useEffect(() => {
    const layer = layersRef.current.track
    if (!layer) return
    layer.clearLayers()
    if (track.length < 2) return
    const latlngs = track.map((p) => [p.lat, p.lng])
    L.polyline(latlngs, {
      pane: 'track',
      color: '#0b0f1a',
      weight: 8,
      opacity: 0.5,
      lineJoin: 'round'
    }).addTo(layer)
    L.polyline(latlngs, {
      pane: 'track',
      color: '#6ea8ff',
      weight: 4,
      opacity: 0.95,
      lineJoin: 'round'
    }).addTo(layer)
  }, [track])

  /* ---------- live position ---------- */
  useEffect(() => {
    const layer = layersRef.current.me
    if (!layer) return
    layer.clearLayers()
    if (!myPosition) return
    if (Number.isFinite(accuracy) && accuracy > 10) {
      L.circle([myPosition.lat, myPosition.lng], {
        pane: 'me',
        radius: Math.min(accuracy, 4000),
        color: '#6ea8ff',
        weight: 1,
        opacity: 0.35,
        fillColor: '#6ea8ff',
        fillOpacity: 0.08,
        interactive: false
      }).addTo(layer)
    }
    L.marker([myPosition.lat, myPosition.lng], {
      icon: meIcon(),
      pane: 'me',
      interactive: false,
      zIndexOffset: 500
    }).addTo(layer)
  }, [myPosition, accuracy])

  /* ---------- fit / fly ---------- */
  useEffect(() => {
    if (!fitSignal) return
    const map = mapRef.current
    if (!map) return
    const points =
      route?.coordinates?.length >= 2
        ? route.coordinates
        : [...pins, ...(location ? [location] : [])]
    if (!points.length) return
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]))
    if (!bounds.isValid()) return
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15, animate: true })
  }, [fitSignal]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!flyTo?.nonce) return
    const map = mapRef.current
    if (!map) return
    map.invalidateSize()
    map.flyTo([flyTo.lat, flyTo.lng], flyTo.zoom || 14, { duration: 0.9 })
  }, [flyTo?.nonce]) // eslint-disable-line react-hooks/exhaustive-deps

  // Ensure map sizes correctly when location becomes available
  useEffect(() => {
    if (!location) return
    const map = mapRef.current
    if (!map) return
    const timer = setTimeout(() => map.invalidateSize(), 100)
    return () => clearTimeout(timer)
  }, [location])

  /* ---------- follow the live position while travelling ---------- */
  useEffect(() => {
    if (!follow || !myPosition) return
    const map = mapRef.current
    if (!map) return
    map.panTo([myPosition.lat, myPosition.lng], {
      animate: true,
      duration: 0.6,
      easeLinearity: 0.4
    })
  }, [follow, myPosition?.lat, myPosition?.lng])

  /* ---------- compute map rotation for compass lock ---------- */
  const rotation = (() => {
    if (mapOrientation === 'north') return 0
    if (mapOrientation === 'heading' && deviceHeading != null) return -deviceHeading // negative = rotate map opposite to heading
    if (mapOrientation === 'route') {
      if (navigation?.step?.bearingAfter != null) return -navigation.step.bearingAfter
      if (myPosition && route?.legs?.length && route.coordinates?.length) {
        // Find the next coordinate after current position
        const nextCoord = route.coordinates.find((c, i) => {
          const legIdx = route.cumulative.findIndex((cum, li) => i <= cum)
          return legIdx >= 0 && route.cumulative[i] > 0
        })
        if (nextCoord) {
          const bearingToNext = Math.atan2(
            nextCoord.lng - myPosition.lng,
            nextCoord.lat - myPosition.lat
          ) * 180 / Math.PI
          return -bearingToNext
        }
      }
      if (myPosition && location) {
        // Fallback: bearing to start location
        const bearingToStart = Math.atan2(
          location.lng - myPosition.lng,
          location.lat - myPosition.lat
        ) * 180 / Math.PI
        return -bearingToStart
      }
    }
    return 0
  })()

  // Apply rotation to map canvas
  useEffect(() => {
    const canvas = containerRef.current
    if (!canvas) return
    canvas.style.transform = `rotate(${rotation}deg)`
    canvas.style.transformOrigin = 'center center'
  }, [rotation])

  return (
    <div className={`map-shell${darkTiles ? ' map-dark' : ''}${addMode ? ' map-add' : ''}`}>
      <div ref={containerRef} className="map-canvas" role="application" aria-label="Trip map" />
    </div>
  )
}
