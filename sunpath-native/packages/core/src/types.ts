/** Shared TypeScript types for Sunpath */

export type Units = 'metric' | 'imperial'
export type TravelMode = 'walk' | 'hike' | 'bike' | 'drive'
export type SunEvent = 'sunrise' | 'sunset'
export type PinKind = 'viewpoint' | 'parking' | 'trailhead' | 'water' | 'campsite' | 'food' | 'other'
export type RoutingProvider = 'valhalla' | 'osrm'

export interface LatLng {
  lat: number
  lng: number
}

export interface Location extends LatLng {
  label: string
}

export interface Pin extends LatLng {
  id: string
  name: string
  kind: PinKind
  note: string
}

export interface TrackPoint extends LatLng {
  t: number
  ele?: number
  speed?: number
  acc?: number
  heading?: number
}

export interface SunEventInfo {
  key: string
  label: string
  verb: string
  color: string
  soft: string
  timeKey: string
  azKey: string
  twilightKey: string
  goldenKey: string
  goldenEdge: 'begin' | 'end'
  time: string | null
  azimuth: number | null
  twilight: string | null
  goldenStart: string | null
  goldenEnd: string | null
}

export interface MoonEventInfo {
  key: 'moonrise' | 'moonset'
  label: string
  color: string
  soft: string
  time: string | null
  azimuth: number | null
  phase: number | null
  illumination: number | null
  icon?: string
}

export interface DayPhaseSegment {
  kind: 'night' | 'astro' | 'nautical' | 'civil' | 'golden' | 'day'
  start: number
  end: number
  label: string
}

export interface RouteLeg {
  distance: number
  duration: number
}

export interface RouteStep {
  instruction: string
  type: string
  modifier: string
  name: string
  distance: number
  duration: number
  startDistance: number
  endDistance: number
  location: LatLng | null
  bearingAfter: number | null
  icon: string
}

export interface RouteData {
  mode: TravelMode
  provider: string
  coordinates: LatLng[]
  cumulative: number[]
  distance: number
  duration: number
  summary: string
  steps: RouteStep[]
  legs: RouteLeg[]
  fetchedAt: number
}

export interface NavigationState {
  current: number
  nextIndex: number
  currentStep: RouteStep | null
  next: RouteStep | null
  distanceToNext: number
  remaining: number
}

export interface NavState {
  active: boolean
  route: RouteData | null
  targetPinId: string | null
  position: LatLng | null
  distanceAlong: number
  distanceToRoute: number | null
  offRoute: boolean
  arrived: boolean
  stepIndex: number
  currentIndex: number
  step: RouteStep | null
  distanceToStep: number
  remaining: number
  remainingMin: number
  rerouting: boolean
}

export interface Preferences {
  units: Units
  mode: TravelMode
  bufferMin: number
  darkTiles: boolean
  addMode: boolean
  routing: boolean
  speak: boolean
  showMoon: boolean
}

export interface Trip {
  id: string
  name: string
  date: string
  event: SunEvent
  location: Location | null
  pins: Pin[]
  track: TrackPoint[]
  createdAt: number
  updatedAt: number
  settings?: Partial<Preferences>
}

export interface SharePayload {
  v: number
  name: string
  date: string
  event: SunEvent
  location: Location
  pins: Pin[]
  settings: Partial<Preferences>
  track?: TrackPoint[]
}

export interface ShareResult {
  token: string
  url: string
  size: number
  includeTrack: boolean
  locationOnly: boolean
}

export const PIN_KINDS: PinKind[] = ['viewpoint', 'parking', 'trailhead', 'water', 'campsite', 'food', 'other']

export const MODES: Record<TravelMode, { label: string; speedMph: number; routeFactor: number }> = {
  walk: { label: 'Walk', speedMph: 3, routeFactor: 1.25 },
  hike: { label: 'Hike', speedMph: 2.2, routeFactor: 1.45 },
  bike: { label: 'Bike', speedMph: 9.3, routeFactor: 1.3 },
  drive: { label: 'Drive', speedMph: 25, routeFactor: 1.35 }
}

export const DEFAULT_PREFS: Preferences = {
  units: 'imperial',
  mode: 'drive',
  bufferMin: 30,
  darkTiles: true,
  addMode: true,
  routing: true,
  speak: true,
  showMoon: true
}

export const EVENTS = {
  sunrise: {
    key: 'sunrise',
    label: 'Sunrise',
    verb: 'rise',
    color: '#ffb44d',
    soft: 'rgba(255, 180, 77, 0.16)',
    timeKey: 'sunrise',
    azKey: 'sunrise_azimuth',
    twilightKey: 'civil_dawn',
    goldenKey: 'morning',
    goldenEdge: 'end' as const
  },
  sunset: {
    key: 'sunset',
    label: 'Sunset',
    verb: 'set',
    color: '#ff7a8a',
    soft: 'rgba(255, 122, 138, 0.16)',
    timeKey: 'sunset',
    azKey: 'sunset_azimuth',
    twilightKey: 'civil_dusk',
    goldenKey: 'evening',
    goldenEdge: 'begin' as const
  }
} as const satisfies Record<SunEvent, {
  key: string
  label: string
  verb: string
  color: string
  soft: string
  timeKey: string
  azKey: string
  twilightKey: string
  goldenKey: string
  goldenEdge: 'begin' | 'end'
}>