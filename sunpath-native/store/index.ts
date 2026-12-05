/** Zustand store for Sunpath app */

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  LatLng,
  Pin,
  RouteData,
  NavState,
  TravelMode,
  RoutingProvider,
  TrackPoint,
  SunData,
  MoonEventData,
  Route,
  RouteStep,
  RouteLeg,
} from '@sunpath/core'
import { getSunTimes, getMoonEvents, fetchRoute, buildGpx, readWaypoints, formatDistance, formatDuration } from '@sunpath/core'

// Local Preferences type (differs from core)
interface Preferences {
  units: 'metric' | 'imperial'
  travelMode: TravelMode
  routingProvider: RoutingProvider
  darkTiles: boolean
  followMode: boolean
  voiceGuidance: boolean
  keepScreenOn: boolean
  theme: 'dark' | 'light' | 'system'
  autoFetchSun: boolean
  showMoon: boolean
  showTwilight: boolean
  showGoldenHour: boolean
  showAstronomical: boolean
  sunriseOffset: number
  sunsetOffset: number
  mapStyle: 'standard' | 'satellite' | 'hybrid'
  gpxExportFormat: 'full' | 'track-only' | 'waypoints-only'
}

// Convert core Route to RouteData
function convertRouteToRouteData(route: Route): RouteData {
  return {
    mode: route.mode,
    provider: route.provider,
    coordinates: route.coordinates,
    cumulative: route.cumulative || [],
    distance: route.distance,
    duration: route.duration,
    summary: route.summary,
    steps: route.steps.map(s => ({
      instruction: s.instruction,
      type: s.type,
      modifier: s.modifier,
      name: s.name,
      distance: s.distance,
      duration: s.duration,
      startDistance: s.startDistance,
      endDistance: s.endDistance,
      location: s.location,
      bearingAfter: s.bearingAfter,
      icon: s.icon,
    })),
    legs: route.legs,
    fetchedAt: Date.now(),
  }
}

// Format date as YYYY-MM-DD string for API
function formatDateForApi(date: Date): string {
  return date.toISOString().split('T')[0]
}

interface AppState {
  // Location & Trip
  location: LatLng | null
  setLocation: (loc: LatLng | null) => void

  pins: Pin[]
  selectedPinId: string | null
  setSelectedPinId: (id: string | null) => void
  addPin: (pin: Pin) => void
  removePin: (id: string) => void
  updatePin: (id: string, updates: Partial<Pin>) => void
  reorderPins: (from: number, to: number) => void
  clearTrip: () => void

  // Date & Event
  date: Date
  setDate: (date: Date) => void
  event: 'sunrise' | 'sunset'
  setEvent: (event: 'sunrise' | 'sunset') => void

  // Travel & Routing
  travelMode: TravelMode
  setTravelMode: (mode: TravelMode) => void
  routingProvider: RoutingProvider
  setRoutingProvider: (provider: RoutingProvider) => void
  route: RouteData | null
  setRoute: (route: RouteData | null) => void
  routing: { loading: boolean; error: string | null }
  fetchRoute: (origin?: LatLng, dest?: Pin[], mode?: TravelMode, provider?: RoutingProvider, arrivalTime?: Date) => Promise<RouteData | null>

  // Navigation
  navigation: NavState
  setNavigation: (nav: Partial<NavState>) => void
  startNavigation: (route: RouteData, mode: TravelMode) => void
  stopNavigation: () => void
  updateNavigation: (updates: Partial<NavState>) => void

  // Sun & Moon
  sunData: SunData | null
  moonEvents: MoonEventData[]
  loading: { sun: boolean; route: boolean }
  error: { sun: string | null; route: string | null }
  fetchSunData: (location: LatLng, date: Date) => Promise<void>

  // Map
  darkTiles: boolean
  setDarkTiles: (dark: boolean) => void
  follow: boolean
  setFollow: (follow: boolean) => void
  addMode: boolean
  setAddMode: (add: boolean) => void
  fitSignal: number
  setFitSignal: (signalOrUpdater: number | ((prev: number) => number)) => void
  flyTo: { lat: number; lng: number; zoom: number; nonce: number } | null
  setFlyTo: (flyTo: { lat: number; lng: number; zoom: number; nonce: number } | null) => void

  // GPS Tracking
  myPosition: LatLng | null
  accuracy: number | null
  speed: number | null
  elevation: number | null
  heading: number | null
  tracking: boolean
  track: TrackPoint[]
  startTracking: () => Promise<void>
  stopTracking: () => void
  clearTrack: () => void
  startLocationTracking: () => void
  stopLocationTracking: () => void

  // Preferences
  preferences: Preferences
  setPreferences: (prefs: Partial<Preferences>) => void
  loadPreferences: () => Promise<void>

  // Export/Import
  exportGpx: () => string
  importGpx: (gpx: string) => Promise<void>
}

// Default preferences
const defaultPreferences: Preferences = {
  units: 'metric',
  travelMode: 'drive',
  routingProvider: 'valhalla',
  darkTiles: false,
  followMode: true,
  voiceGuidance: true,
  keepScreenOn: true,
  theme: 'dark',
  autoFetchSun: true,
  showMoon: true,
  showTwilight: true,
  showGoldenHour: true,
  showAstronomical: false,
  sunriseOffset: 0,
  sunsetOffset: 0,
  mapStyle: 'standard',
  gpxExportFormat: 'full',
}

const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Location & Trip
      location: null,
      setLocation: (loc) => set({ location: loc }),

      pins: [],
      selectedPinId: null,
      setSelectedPinId: (id) => set({ selectedPinId: id }),
      addPin: (pin) => set((state) => ({ pins: [...state.pins, { ...pin, id: pin.id || Math.random().toString(36).slice(2) }] })),
      removePin: (id) => set((state) => ({ pins: state.pins.filter((p) => p.id !== id) })),
      updatePin: (id, updates) => set((state) => ({
        pins: state.pins.map((p) => p.id === id ? { ...p, ...updates } : p)
      })),
      reorderPins: (from, to) => set((state) => {
        const newPins = [...state.pins]
        const [removed] = newPins.splice(from, 1)
        newPins.splice(to, 0, removed)
        return { pins: newPins }
      }),
      clearTrip: () => set({ pins: [], location: null, route: null, selectedPinId: null }),

      // Date & Event
      date: new Date(),
      setDate: (date) => set({ date }),
      event: 'sunrise',
      setEvent: (event) => set({ event }),

      // Travel & Routing
      travelMode: 'drive',
      setTravelMode: (mode) => set({ travelMode: mode }),
      routingProvider: 'valhalla',
      setRoutingProvider: (provider) => set({ routingProvider: provider }),
      route: null,
      setRoute: (route) => set({ route }),
      routing: { loading: false, error: null },
      fetchRoute: async (origin, dest, mode, provider, arrivalTime) => {
        set({ routing: { loading: true, error: null } })
        try {
          const pins = dest || get().pins
          const loc = origin || get().location
          if (!loc || pins.length === 0) {
            set({ routing: { loading: false, error: 'Need origin and at least one stop' } })
            return null
          }

          // Build points array: origin + all pins
          const points: LatLng[] = [loc, ...pins]

          // Fetch route using core function
          const route = await fetchRoute({
            points,
            mode: mode || get().travelMode,
          })

          if (!route) {
            set({ routing: { loading: false, error: 'No route found' } })
            return null
          }

          // Convert to RouteData
          const routeData = convertRouteToRouteData(route)
          set({ route: routeData, routing: { loading: false, error: null } })
          return routeData
        } catch (error: any) {
          set({ routing: { loading: false, error: error.message || 'Routing failed' } })
          return null
        }
      },

      // Navigation
      navigation: {
        active: false,
        route: null,
        targetPinId: null,
        position: null,
        distanceAlong: 0,
        distanceToRoute: null,
        offRoute: false,
        arrived: false,
        stepIndex: 0,
        currentIndex: 0,
        step: null,
        distanceToStep: 0,
        remaining: 0,
        remainingMin: 0,
        rerouting: false,
      } as NavState,
      setNavigation: (nav) => set((state) => ({ navigation: { ...state.navigation, ...nav } })),
      startNavigation: (route, mode) => set({
        navigation: {
          active: true,
          route,
          targetPinId: null,
          position: null,
          distanceAlong: 0,
          distanceToRoute: null,
          offRoute: false,
          arrived: false,
          stepIndex: 0,
          currentIndex: 0,
          step: route.steps[0] || null,
          distanceToStep: route.steps[0]?.distance || 0,
          remaining: route.distance,
          remainingMin: route.duration / 60,
          rerouting: false,
        },
      }),
      stopNavigation: () => set({
        navigation: {
          active: false,
          route: null,
          targetPinId: null,
          position: null,
          distanceAlong: 0,
          distanceToRoute: null,
          offRoute: false,
          arrived: false,
          stepIndex: 0,
          currentIndex: 0,
          step: null,
          distanceToStep: 0,
          remaining: 0,
          remainingMin: 0,
          rerouting: false,
        },
      }),
      updateNavigation: (updates) => set((state) => ({ navigation: { ...state.navigation, ...updates } })),

      // Sun & Moon
      sunData: null,
      moonEvents: [],
      loading: { sun: false, route: false },
      error: { sun: null, route: null },
      fetchSunData: async (location, date) => {
        set((state) => ({ loading: { ...state.loading, sun: true }, error: { ...state.error, sun: null } }))
        try {
          const dateStr = formatDateForApi(date)
          const { data } = await getSunTimes({ lat: location.lat, lng: location.lng, date: dateStr })
          const moon = getMoonEvents(data, location.lat, location.lng)
          set({ sunData: data, moonEvents: moon, loading: { ...get().loading, sun: false } })
        } catch (error: any) {
          set({ error: { ...get().error, sun: error.message }, loading: { ...get().loading, sun: false } })
        }
      },

      // Map
      darkTiles: false,
      setDarkTiles: (dark) => set({ darkTiles: dark }),
      follow: true,
      setFollow: (follow) => set({ follow }),
      addMode: false,
      setAddMode: (add) => set({ addMode: add }),
      fitSignal: 0,
      setFitSignal: (signalOrUpdater) => set((state) => ({ fitSignal: typeof signalOrUpdater === 'function' ? signalOrUpdater(state.fitSignal) : signalOrUpdater })),
      flyTo: null,
      setFlyTo: (flyTo) => set({ flyTo }),

      // GPS Tracking
      myPosition: null,
      accuracy: null,
      speed: null,
      elevation: null,
      heading: null,
      tracking: false,
      track: [],
      startTracking: async () => {
        // Placeholder - would use expo-location
        set({ tracking: true, track: [] })
      },
      stopTracking: () => set({ tracking: false }),
      clearTrack: () => set({ track: [] }),
      startLocationTracking: () => {
        // Placeholder - would use expo-location watchPosition
      },
      stopLocationTracking: () => {
        // Placeholder
      },

      // Preferences
      preferences: defaultPreferences,
      setPreferences: (prefs) => set((state) => ({ preferences: { ...state.preferences, ...prefs } })),
      loadPreferences: async () => {
        // Loaded via persist middleware
      },

      // Export/Import
      exportGpx: () => {
        const track = get().track
        return buildGpx({ name: 'Sunpath Track', track, pins: [] })
      },
      importGpx: async (gpx) => {
        // Create a mock file object for readWaypoints
        const mockFile = {
          name: 'import.gpx',
          text: async () => gpx,
        }
        try {
          const result = await readWaypoints(mockFile)
          if (result.pins.length > 0) {
            // Convert GpxPin to Pin (ensure required fields)
            const pins = result.pins.map((p) => ({
              lat: p.lat,
              lng: p.lng,
              id: p.id || Math.random().toString(36).slice(2),
              name: p.name || 'Imported',
              kind: (p.kind as any) || 'other',
              note: p.note || '',
            }))
            set((state) => ({ pins: [...state.pins, ...pins] }))
          }
          if (result.track.length > 0) {
            // Convert GpxTrackPoint to TrackPoint (ensure required fields)
            const track = result.track.map((p) => ({
              lat: p.lat,
              lng: p.lng,
              t: p.t || Date.now(),
            }))
            set({ track })
          }
        } catch (error: any) {
          console.error('GPX import failed:', error)
        }
      },
    }),
    {
      name: 'sunpath-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        location: state.location,
        pins: state.pins,
        date: state.date,
        event: state.event,
        travelMode: state.travelMode,
        routingProvider: state.routingProvider,
        darkTiles: state.darkTiles,
        follow: state.follow,
        preferences: state.preferences,
      }),
    }
  )
)

export { useStore }