/** MapView component using maplibre-react-native v11 */

import React, { useRef, useEffect, useState, useMemo } from 'react'
import { View, StyleSheet, Platform, Text, TouchableOpacity } from 'react-native'
import { Map, Marker, GeoJSONSource, Layer, UserLocation, Images } from '@maplibre/maplibre-react-native'
import { Ionicons } from '@expo/vector-icons'
import type { LatLng } from '@sunpath/core'
import { Colors } from '@/components/ui/Colors'

export interface MapViewProps {
  location: LatLng | null
  pins: Array<LatLng & { id: string; name?: string; kind: string }>
  selectedPinId: string | null
  track: Array<LatLng & { t: number }>
  myPosition: LatLng | null
  accuracy: number | null
  sunData: any
  moonEvents: any[]
  event: 'sunrise' | 'sunset'
  darkTiles: boolean
  addMode: boolean
  route: any
  navigation: any
  follow: boolean
  onMapClick: (point: LatLng) => void
  onPinSelect: (id: string) => void
  onPinMove: (id: string, point: LatLng) => void
  fitSignal: number
  flyTo: { lat: number; lng: number; zoom: number; nonce: number } | null
}

const DEFAULT_CENTER = [-105.2211, 39.7555] as [number, number]
const DEFAULT_ZOOM = 10

const DARK_STYLE = {
  version: 8 as const,
  sources: {
    'raster-tiles': {
      type: 'raster' as const,
      tiles: ['https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png?api_key=free'],
      tileSize: 256,
      attribution: '© Stadia Maps',
    },
  },
  layers: [
    {
      id: 'background',
      type: 'background' as const,
      paint: { 'background-color': '#0a0f18' },
    },
    {
      id: 'raster-tiles',
      type: 'raster' as const,
      source: 'raster-tiles',
      minzoom: 0,
      maxzoom: 20,
    },
  ],
}

const LIGHT_STYLE = {
  version: 8 as const,
  sources: {
    'raster-tiles': {
      type: 'raster' as const,
      tiles: ['https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png?api_key=free'],
      tileSize: 256,
      attribution: '© Stadia Maps',
    },
  },
  layers: [
    {
      id: 'background',
      type: 'background' as const,
      paint: { 'background-color': '#eef2fb' },
    },
    {
      id: 'raster-tiles',
      type: 'raster' as const,
      source: 'raster-tiles',
      minzoom: 0,
      maxzoom: 20,
    },
  ],
}

function latLngToLngLat(point: LatLng): [number, number] {
  return [point.lng, point.lat]
}

function createRouteGeoJSON(route: any) {
  if (!route?.coordinates?.length) return null
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        geometry: {
          type: 'LineString' as const,
          coordinates: route.coordinates.map(latLngToLngLat),
        },
        properties: {},
      },
    ],
  }
}

function createTrackGeoJSON(track: Array<LatLng & { t: number }>) {
  if (track.length < 2) return null
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        geometry: {
          type: 'LineString' as const,
          coordinates: track.map(latLngToLngLat),
        },
        properties: {},
      },
    ],
  }
}

function createAccuracyGeoJSON(myPosition: LatLng | null, accuracy: number | null) {
  if (!myPosition || !accuracy || accuracy <= 0) return null
  const points = 32
  const R = 6371000
  const coords: [number, number][] = []
  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * 2 * Math.PI
    const dLat = (accuracy / R) * (180 / Math.PI)
    const dLng = (accuracy / R) * (180 / Math.PI) / Math.cos((myPosition.lat * Math.PI) / 180)
    coords.push([
      myPosition.lng + dLng * Math.sin(angle),
      myPosition.lat + dLat * Math.cos(angle),
    ])
  }
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        geometry: {
          type: 'Polygon' as const,
          coordinates: [coords],
        },
        properties: {},
      },
    ],
  }
}

function createSunRayGeoJSON(center: LatLng, azimuth: number, length: number) {
  const R = 6371000
  const dLat = (length / R) * (180 / Math.PI)
  const dLng = (length / R) * (180 / Math.PI) / Math.cos((center.lat * Math.PI) / 180)
  const rad = (azimuth * Math.PI) / 180
  const endLat = center.lat + dLat * Math.cos(rad)
  const endLng = center.lng + dLng * Math.sin(rad)
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        geometry: {
          type: 'LineString' as const,
          coordinates: [
            latLngToLngLat(center),
            [endLng, endLat],
          ],
        },
        properties: {},
      },
    ],
  }
}

const pinColor = (kind: string) => {
  const colors: Record<string, string> = {
    viewpoint: '#ffb44d',
    parking: '#7fb0ff',
    trailhead: '#55d6a0',
    water: '#a9c8ff',
    campsite: '#ff8a3d',
    food: '#ff6b7a',
    other: '#cbb2ff',
  }
  return colors[kind] || colors.viewpoint
}

export function MapViewComponent({
  location,
  pins,
  selectedPinId,
  track,
  myPosition,
  accuracy,
  sunData,
  moonEvents,
  event,
  darkTiles,
  addMode,
  route,
  navigation,
  follow,
  onMapClick,
  onPinSelect,
  onPinMove,
  fitSignal,
  flyTo,
}: MapViewProps) {
  const mapRef = useRef<any>(null)
  const viewportInitialized = useRef(false)
  const [mapStyle, setMapStyle] = useState(darkTiles ? DARK_STYLE : LIGHT_STYLE)
  const [viewport, setViewport] = useState({
    center: location ? [location.lng, location.lat] : DEFAULT_CENTER,
    zoom: location ? 13 : DEFAULT_ZOOM,
  })

  // Update style when darkTiles changes
  useEffect(() => {
    setMapStyle(darkTiles ? DARK_STYLE : LIGHT_STYLE)
  }, [darkTiles])

  // Set initial viewport
  useEffect(() => {
    if (mapRef.current && !viewportInitialized.current) {
      viewportInitialized.current = true
      mapRef.current.animateTo(
        {
          center: location ? [location.lng, location.lat] : DEFAULT_CENTER,
          zoom: location ? 13 : DEFAULT_ZOOM,
        },
        { duration: 0 }
      )
    }
  }, [location])

  // Handle flyTo
  useEffect(() => {
    if (flyTo && mapRef.current) {
      mapRef.current.animateTo(
        {
          center: [flyTo.lng, flyTo.lat],
          zoom: flyTo.zoom,
        },
        { duration: 500 }
      )
    }
  }, [flyTo])

  // Handle fit to pins/location
  useEffect(() => {
    if (fitSignal && mapRef.current && (location || pins.length > 0)) {
      const coordinates: [number, number][] = []
      if (location) coordinates.push([location.lng, location.lat])
      pins.forEach((p) => coordinates.push([p.lng, p.lat]))
      if (myPosition) coordinates.push([myPosition.lng, myPosition.lat])

      if (coordinates.length > 0) {
        if (coordinates.length === 1) {
          mapRef.current.animateTo(
            { center: coordinates[0], zoom: 13 },
            { duration: 500 }
          )
        } else {
          // Calculate bounds
          let minLng = coordinates[0][0]
          let maxLng = coordinates[0][0]
          let minLat = coordinates[0][1]
          let maxLat = coordinates[0][1]

          coordinates.forEach(([lng, lat]) => {
            minLng = Math.min(minLng, lng)
            maxLng = Math.max(maxLng, lng)
            minLat = Math.min(minLat, lat)
            maxLat = Math.max(maxLat, lat)
          })

          const padding = 50
          mapRef.current.fitBounds(
            [[minLng, minLat], [maxLng, maxLat]],
            { padding, duration: 500 }
          )
        }
      }
    }
  }, [fitSignal, location, pins, myPosition])

  // Update viewport when location changes (if not following)
  useEffect(() => {
    if (location && !follow && !navigation?.active) {
      setViewport((v) => ({
        ...v,
        center: [location.lng, location.lat],
      }))
    }
  }, [location, follow, navigation?.active])

  // Follow user location
  useEffect(() => {
    if (follow && myPosition && mapRef.current) {
      mapRef.current.animateTo(
        { center: [myPosition.lng, myPosition.lat] },
        { duration: 100 }
      )
    }
  }, [follow, myPosition])

  // Handle map press
  const handleMapPress = (event: any) => {
    if (addMode || navigation?.active) {
      const coordinate = event.nativeEvent.coordinate
      if (coordinate) {
        onMapClick({ lat: coordinate[1], lng: coordinate[0] })
      }
    }
  }

  // Memoize GeoJSON data to prevent unnecessary re-renders
  const routeGeoJSON = useMemo(() => createRouteGeoJSON(route), [route])
  const trackGeoJSON = useMemo(() => createTrackGeoJSON(track), [track])
  const accuracyGeoJSON = useMemo(() => createAccuracyGeoJSON(myPosition, accuracy), [myPosition, accuracy])

  // Sun/Moon rays GeoJSON
  const sunRaysGeoJSON = useMemo(() => {
    if (!location || !sunData) return null
    const rays: any[] = []
    if (event === 'sunrise' && sunData.sunrise_azimuth) {
      rays.push(createSunRayGeoJSON(location, sunData.sunrise_azimuth, 2000))
    }
    if (event === 'sunset' && sunData.sunset_azimuth) {
      rays.push(createSunRayGeoJSON(location, sunData.sunset_azimuth, 2000))
    }
    moonEvents?.forEach((m) => {
      if (m.azimuth && m.time) {
        rays.push(createSunRayGeoJSON(location, m.azimuth, 1500))
      }
    })
    if (rays.length === 0) return null
    return {
      type: 'FeatureCollection' as const,
      features: rays.flatMap((r) => r?.features || []),
    }
  }, [location, sunData, event, moonEvents])

  // Navigation progress GeoJSON
  const navProgressGeoJSON = useMemo(() => {
    if (!navigation?.active || !navigation.route?.coordinates) return null
    const coords = navigation.route.coordinates.map(latLngToLngLat)
    const progress = navigation.distanceAlong / navigation.route.distance
    const progressIndex = Math.floor(progress * (coords.length - 1))
    return {
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          geometry: {
            type: 'LineString' as const,
            coordinates: coords.slice(0, progressIndex + 1),
          },
          properties: {},
        },
        {
          type: 'Feature' as const,
          geometry: {
            type: 'LineString' as const,
            coordinates: coords.slice(progressIndex),
          },
          properties: {},
        },
      ],
    }
  }, [navigation])

  return (
    <View style={styles.container}>
      <Map
        ref={mapRef}
        style={styles.map}
        mapStyle={mapStyle as any}
        onPress={handleMapPress}
        onRegionDidChange={(e: any) => setViewport(e.nativeEvent.viewState)}
        attribution={false}
        logo={false}
        compass={true}
      >
        {/* Sources */}
        {routeGeoJSON && (
          <GeoJSONSource id="route-source" data={routeGeoJSON}>
            <Layer
              id="route-line"
              type="line"
              source="route-source"
              paint={{
                'line-color': Colors.accent,
                'line-width': 4,
                'line-opacity': 0.9,
              }}
            />
          </GeoJSONSource>
        )}

        {navProgressGeoJSON && (
          <>
            <GeoJSONSource id="nav-completed-source" data={navProgressGeoJSON.features[0]}>
              <Layer
                id="nav-completed-line"
                type="line"
                source="nav-completed-source"
                paint={{
                  'line-color': Colors.green,
                  'line-width': 5,
                  'line-opacity': 0.9,
                }}
              />
            </GeoJSONSource>
            <GeoJSONSource id="nav-remaining-source" data={navProgressGeoJSON.features[1]}>
              <Layer
                id="nav-remaining-line"
                type="line"
                source="nav-remaining-source"
                paint={{
                  'line-color': Colors.accent,
                  'line-width': 4,
                  'line-opacity': 0.7,
                  'line-dasharray': [10, 10],
                }}
              />
            </GeoJSONSource>
          </>
        )}

        {trackGeoJSON && (
          <GeoJSONSource id="track-source" data={trackGeoJSON}>
            <Layer
              id="track-line"
              type="line"
              source="track-source"
              paint={{
                'line-color': Colors.blue,
                'line-width': 2,
                'line-opacity': 0.7,
                'line-dasharray': [5, 5],
              }}
            />
          </GeoJSONSource>
        )}

        {accuracyGeoJSON && (
          <GeoJSONSource id="accuracy-source" data={accuracyGeoJSON}>
            <Layer
              id="accuracy-circle"
              type="fill"
              source="accuracy-source"
              paint={{
                'fill-color': 'rgba(76, 141, 255, 0.15)',
                'fill-outline-color': '#4c8dff',
              }}
            />
          </GeoJSONSource>
        )}

        {sunRaysGeoJSON && (
          <GeoJSONSource id="sun-rays-source" data={sunRaysGeoJSON}>
            <Layer
              id="sun-rays-line"
              type="line"
              source="sun-rays-source"
              paint={{
                'line-color': event === 'sunrise' ? Colors.sunrise : Colors.sunset,
                'line-width': 2,
                'line-opacity': 0.8,
                'line-dasharray': [8, 4],
              }}
            />
          </GeoJSONSource>
        )}

        {/* Moon rays - separate for dashed style */}
        {moonEvents?.map((m, idx) => m.azimuth && m.time && (
          <GeoJSONSource key={`moon-ray-${idx}`} id={`moon-ray-source-${idx}`} data={createSunRayGeoJSON(location!, m.azimuth, 1500)}>
            <Layer
              id={`moon-ray-line-${idx}`}
              type="line"
              source={`moon-ray-source-${idx}`}
              paint={{
                'line-color': m.color,
                'line-width': 2,
                'line-opacity': 0.5,
                'line-dasharray': [8, 8],
              }}
            />
          </GeoJSONSource>
        ))}

        {/* Origin/Location marker */}
        {location && (
          <Marker
            id="origin"
            lngLat={latLngToLngLat(location)}
            anchor="center"
          >
            <View style={styles.originMarker}>
              <View style={styles.originDot} />
            </View>
          </Marker>
        )}

        {/* Pins */}
        {pins.map((pin) => (
          <Marker
            key={pin.id}
            id={`pin-${pin.id}`}
            lngLat={latLngToLngLat(pin)}
            anchor="bottom"
            onPress={() => onPinSelect(pin.id)}
          >
            <PinMarker
              color={pinColor(pin.kind)}
              selected={pin.id === selectedPinId}
              label={pin.name || String(pins.indexOf(pin) + 1)}
            />
          </Marker>
        ))}

        {/* Current position marker */}
        {myPosition && (
          <Marker
            id="me"
            lngLat={latLngToLngLat(myPosition)}
            anchor="center"
          >
            <View style={styles.meMarker}>
              <View style={styles.mePulse} />
            </View>
          </Marker>
        )}

        {/* Navigation next step marker */}
        {navigation?.active && navigation.step?.location && (
          <Marker
            id="nav-next"
            lngLat={latLngToLngLat(navigation.step.location)}
            anchor="center"
          >
            <View style={styles.navNextMarker}>
              <Ionicons name={getNavArrowName(navigation.step) as any} size={24} color="#241705" />
            </View>
          </Marker>
        )}

        <UserLocation />
      </Map>

      {/* Add mode hint */}
      {addMode && location && !navigation?.active && (
        <View style={styles.addHint}>
          <View style={styles.addHintDot} />
          <Text style={styles.addHintText}>Tap the map to add a stop</Text>
          <TouchableOpacity onPress={() => {}} style={styles.addHintClose}>
            <Ionicons name="close" as any size={18} color={Colors.text2} />
          </TouchableOpacity>
        </View>
      )}

      {/* Navigation banner */}
      {navigation?.active && (
        <View style={styles.navBanner}>
          <View style={styles.navBannerArrow}>
            <Ionicons name={(navigation.arrived ? 'checkmark' : getNavArrowName(navigation.step)) as any} size={20} color="#241705" />
          </View>
          <View style={styles.navBannerText}>
            <Text style={styles.navBannerInstruction}>
              {navigation.arrived
                ? 'Arrived at your stop'
                : `${formatDistance(navigation.distanceToStep, 'metric')} · ${navigation.step?.instruction || 'Continue'}`}
            </Text>
            <Text style={styles.navBannerMeta}>
              {formatDistance(navigation.remaining, 'metric')} left · {formatDuration(navigation.remainingMin)}
            </Text>
          </View>
          <TouchableOpacity style={styles.navBannerEnd} onPress={() => {}}>
            <Ionicons name="close" size={20} color={Colors.text2} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  )
}

function PinMarker({ color, selected, label }: { color: string; selected: boolean; label: string }) {
  const scale = selected ? 1.14 : 1
  return (
    <View style={[styles.pinMarker, { transform: [{ scale }] }]}>
      <View style={[styles.pinDot, { backgroundColor: color }]}>
        <Text style={styles.pinLabel}>{label}</Text>
      </View>
    </View>
  )
}

function getNavArrowName(step: any): string {
  if (!step) return 'navigate'
  switch (step.icon) {
    case 'left': return 'arrow-back'
    case 'right': return 'arrow-forward'
    case 'uturn': return 'refresh'
    case 'roundabout': return 'repeat'
    case 'arrive': return 'checkmark'
    default: return 'arrow-forward'
  }
}

function formatDistance(m: number, units: 'metric' | 'imperial' = 'metric'): string {
  if (!Number.isFinite(m)) return '—'
  if (units === 'imperial') {
    const miles = m / 1609.344
    if (miles < 0.1) return `${Math.max(1, Math.round(m * 3.28084))} ft`
    if (miles < 10) return `${miles.toFixed(1)} mi`
    return `${Math.round(miles)} mi`
  }
  if (m < 950) return `${Math.round(m / 10) * 10 || Math.round(m)} m`
  if (m < 10000) return `${(m / 1000).toFixed(1)} km`
  return `${Math.round(m / 1000)} km`
}

function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes)) return '—'
  const total = Math.max(0, Math.round(minutes))
  if (total < 60) return `${total} min`
  const h = Math.floor(total / 60)
  const m = total % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { ...StyleSheet.absoluteFill },
  originMarker: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#eef2fb',
    backgroundColor: 'rgba(10, 15, 26, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  originDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.accent,
  },
  pinMarker: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 30,
    height: 40,
  },
  pinDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'rgba(8, 12, 20, 0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.55,
    shadowRadius: 14,
    elevation: 4,
  },
  pinLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#10131a',
  },
  meMarker: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#4c8dff',
    borderWidth: 3,
    borderColor: '#eaf1ff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4c8dff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 2,
  },
  mePulse: {
    position: 'absolute',
    top: -9,
    left: -9,
    right: -9,
    bottom: -9,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(120, 170, 255, 0.55)',
  },
  navNextMarker: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  addHint: {
    position: 'absolute',
    top: 60,
    left: '50%',
    marginLeft: -140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(10, 15, 26, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 180, 77, 0.4)',
    zIndex: 100,
  },
  addHintDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.accent,
  },
  addHintText: {
    color: Colors.text2,
    fontSize: 12,
    fontWeight: '600',
  },
  addHintClose: { padding: 2 },
  navBanner: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 90,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 180, 77, 0.4)',
    backgroundColor: 'rgba(10, 15, 26, 0.94)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  navBannerArrow: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navBannerText: { flex: 1 },
  navBannerInstruction: { fontSize: 13, fontWeight: '600', color: Colors.text },
  navBannerMeta: { fontSize: 11, color: Colors.muted },
  navBannerEnd: { padding: 4 },
})

export { MapViewComponent as MapView }