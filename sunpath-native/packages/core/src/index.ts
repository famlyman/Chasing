// Core library exports for Sunpath
// Shared TypeScript logic ported from the web app

// Types (must be first for other modules to reference)
export {
  type Units,
  type TravelMode,
  type SunEvent,
  type PinKind,
  type RoutingProvider,
  type LatLng,
  type Location,
  type Pin,
  type TrackPoint,
  type SunEventInfo,
  type MoonEventInfo,
  type DayPhaseSegment,
  type RouteLeg,
  type RouteStep,
  type RouteData,
  type NavigationState,
  type NavState,
  type Preferences,
  type Trip,
  type SharePayload,
  type ShareResult,
  PIN_KINDS,
  MODES,
  DEFAULT_PREFS,
  EVENTS,
} from './types';

// Geo utilities - only export functions, not types (types are in types.ts)
export {
  toRad,
  toDeg,
  normalizeAngle,
  angleDiff,
  haversine,
  bearing,
  destination,
  pathLength,
  boundsOf,
  compass,
  formatDistance,
  formatDuration,
  formatSpeed,
  formatClock,
  formatDayLength,
  localMinutes,
  todayISO,
  localDateISO,
  formatDateLong,
  formatCoords,
  clampLatLng,
  minutesUntil,
  type Bounds,
} from './geo';

// Geocoding
export * from './geocoding';

// GPX handling
export * from './gpx';

// Import/parsing
export * from './import';

// Media storage interfaces
export * from './media';

// Moon calculations
export * from './moon';

// Routing - export functions and Route type but not TravelMode (from types)
export {
  fetchRoute,
  distanceToPin,
  routeToPin,
  sliceRoute,
  pointAtDistance,
  splitRoute,
  projectOnRoute,
  navigationState,
  spokenDistance,
  routingEndpoint,
  type TripStats,
  type RouteStep as RoutingRouteStep,
  type RouteLeg as RoutingRouteLeg,
  type Route,
  type NavigationState as RoutingNavigationState,
  type ManeuverIcon,
} from './routing';

// Place search
export * from './search';

// Share links
export * from './share';

// Storage interfaces
export * from './storage';

// Sun calculations
export {
  getSunTimes,
  getEvent,
  otherEvent,
  getMoonEvents,
  dayPhases,
  type SunData,
  type SunEventData,
  type MoonEventData,
  type DayPhaseSegment as SunDayPhaseSegment,
  EVENTS as SUN_EVENTS,
  MOON_EVENTS,
} from './sun';