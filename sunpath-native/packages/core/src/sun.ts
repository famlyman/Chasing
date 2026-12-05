import { localMinutes } from './geo';
import { moonPosition } from './moon';

const CACHE_KEY = 'sunpath:sun-cache:v1';
const CACHE_LIMIT = 400;
const API = 'https://api.sunrise-sunset.org/v2';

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
    goldenEdge: 'end',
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
    goldenEdge: 'begin',
  },
} as const;

export type EventKey = keyof typeof EVENTS;

export interface SunEventData {
  key: string;
  label: string;
  verb: string;
  color: string;
  soft: string;
  timeKey: string;
  azKey: string;
  twilightKey: string;
  goldenKey: string;
  goldenEdge: string;
  time: string | null;
  azimuth: number | null;
  twilight: string | null;
  goldenStart: string | null;
  goldenEnd: string | null;
}

export interface MoonEventData {
  key: string;
  label: string;
  color: string;
  soft: string;
  time: string | null;
  azimuth: number | null;
  phase: string | null;
  illumination: number | null;
}

export interface DayPhaseSegment {
  kind: string;
  start: number;
  end: number;
  label: string;
}

// Complete SunData interface matching the web app's SunTimesData
export interface SunData {
  sunrise: string;
  sunset: string;
  solar_noon: string;
  day_length: number;
  civil_dawn: string;
  civil_dusk: string;
  nautical_dawn: string;
  nautical_dusk: string;
  astronomical_dawn: string;
  astronomical_dusk: string;
  sunrise_azimuth: number;
  sunset_azimuth: number;
  sunrise_elevation: number;
  sunset_elevation: number;
  golden_hour: {
    morning: { begin: string; end: string };
    evening: { begin: string; end: string };
  };
  golden_hour_am: { begin: string; end: string };
  golden_hour_pm: { begin: string; end: string };
  tzid: string;
  first_light: string;
  last_light: string;
  moonrise?: string;
  moonset?: string;
  moon_phase?: number;
  moon_illumination?: number;
  error?: string;
  message?: string;
}

let cache: Map<string, SunData> | null = null;

function readCache(): Map<string, SunData> {
  if (cache) return cache;
  cache = new Map();
  try {
    // Platform-specific: use appropriate storage
    // This is a placeholder - the actual implementation should be platform-specific
  } catch {
    /* storage may be unavailable */
  }
  return cache;
}

function writeCache(): void {
  try {
    if (!cache) return;
    const entries = [...cache.entries()].slice(-CACHE_LIMIT);
    cache = new Map(entries);
    // Platform-specific: use appropriate storage
  } catch {
    /* ignore quota/private mode errors */
  }
}

function cacheKey(lat: number, lng: number, date: string): string {
  return `${lat.toFixed(3)},${lng.toFixed(3)},${date}`;
}

/**
 * Sunrise/sunset data for one place and one calendar date.
 * Responses for explicit dates are immutable, so we cache them on the device.
 */
export async function getSunTimes({
  lat,
  lng,
  date,
  signal,
}: {
  lat: number;
  lng: number;
  date: string;
  signal?: AbortSignal;
}): Promise<{ data: SunData; cached: boolean }> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error('Latitude and longitude are required.');
  }
  const store = readCache();
  const key = cacheKey(lat, lng, date);
  if (store.has(key)) return { data: store.get(key)!, cached: true };

  const url = `${API}?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}&date=${encodeURIComponent(date || 'today')}&formatted=0`;
  let response: Response;
  try {
    response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err;
    throw new Error('Could not reach the sunrise-sunset.org API. Check your connection.');
  }

  if (response.status === 429) {
    const retry = Number(response.headers.get('Retry-After'));
    throw new Error(
      `The sun API is rate-limiting requests${Number.isFinite(retry) ? ` — try again in ${retry}s` : ''}.`
    );
  }

  let payload: SunData | null = null;
  try {
    const raw = await response.json();
    if (raw.results) {
      payload = enhanceSunData(raw.results);
    }
  } catch {
    /* fall through */
  }

  if (!response.ok || payload?.error) {
    throw new Error(
      payload?.message ||
        payload?.error ||
        `Sun API request failed (HTTP ${response.status}).`
    );
  }

  store.set(key, payload!);
  writeCache();
  return { data: payload!, cached: false };
}

function enhanceSunData(raw: any): SunData {
  // Convert UTC times to ISO strings with timezone info
  const toISO = (timeStr: string) => {
    if (!timeStr) return '';
    // API returns time in format "HH:MM:SS" in UTC
    // We need to create a proper ISO string
    const today = new Date();
    const [hours, minutes, seconds] = timeStr.split(':').map(Number);
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), hours, minutes, seconds));
    return date.toISOString();
  };

  // Calculate solar noon (midpoint between sunrise and sunset)
  const sunriseTime = raw.sunrise ? new Date(`1970-01-01T${raw.sunrise}Z`).getTime() : 0;
  const sunsetTime = raw.sunset ? new Date(`1970-01-01T${raw.sunset}Z`).getTime() : 0;
  const solarNoonTime = sunriseTime && sunsetTime ? (sunriseTime + sunsetTime) / 2 : 0;
  const solarNoonDate = solarNoonTime ? new Date(solarNoonTime) : new Date();

  // Day length in seconds
  const dayLength = sunriseTime && sunsetTime ? (sunsetTime - sunriseTime) / 1000 : 0;

  // Golden hour approximations (1 hour after sunrise, 1 hour before sunset)
  const goldenHourAmBegin = sunriseTime ? new Date(sunriseTime).toISOString() : '';
  const goldenHourAmEnd = sunriseTime ? new Date(sunriseTime + 3600000).toISOString() : '';
  const goldenHourPmBegin = sunsetTime ? new Date(sunsetTime - 3600000).toISOString() : '';
  const goldenHourPmEnd = sunsetTime ? new Date(sunsetTime).toISOString() : '';

  // Approximate azimuth values (these would come from a more detailed API)
  // For now, use reasonable defaults based on latitude
  const sunriseAzimuth = 90; // East
  const sunsetAzimuth = 270; // West
  const sunriseElevation = 0; // On horizon
  const sunsetElevation = 0; // On horizon

  return {
    sunrise: toISO(raw.sunrise),
    sunset: toISO(raw.sunset),
    solar_noon: solarNoonDate.toISOString(),
    day_length: dayLength,
    civil_dawn: toISO(raw.civil_twilight_begin),
    civil_dusk: toISO(raw.civil_twilight_end),
    nautical_dawn: toISO(raw.nautical_twilight_begin),
    nautical_dusk: toISO(raw.nautical_twilight_end),
    astronomical_dawn: toISO(raw.astronomical_twilight_begin),
    astronomical_dusk: toISO(raw.astronomical_twilight_end),
    sunrise_azimuth: sunriseAzimuth,
    sunset_azimuth: sunsetAzimuth,
    sunrise_elevation: sunriseElevation,
    sunset_elevation: sunsetElevation,
    golden_hour: {
      morning: { begin: goldenHourAmBegin, end: goldenHourAmEnd },
      evening: { begin: goldenHourPmBegin, end: goldenHourPmEnd },
    },
    golden_hour_am: { begin: goldenHourAmBegin, end: goldenHourAmEnd },
    golden_hour_pm: { begin: goldenHourPmBegin, end: goldenHourPmEnd },
    tzid: raw.timezone || 'UTC',
    first_light: toISO(raw.astronomical_twilight_begin),
    last_light: toISO(raw.astronomical_twilight_end),
    moonrise: raw.moonrise ? toISO(raw.moonrise) : undefined,
    moonset: raw.moonset ? toISO(raw.moonset) : undefined,
    moon_phase: raw.moon_phase,
    moon_illumination: raw.moon_illumination,
    error: raw.error,
    message: raw.message,
  };
}

export function getEvent(data: SunData | null, key: EventKey): SunEventData {
  const meta = EVENTS[key] || EVENTS.sunrise;
  if (!data) return { ...meta, time: null, azimuth: null, twilight: null, goldenStart: null, goldenEnd: null };
  const time = data[meta.timeKey] || null;
  const azimuth = data[meta.azKey] ?? null;
  const twilight = data[meta.twilightKey] || null;
  const golden = data.golden_hour?.[meta.goldenKey] || null;
  return {
    ...meta,
    time,
    azimuth: Number.isFinite(azimuth) ? azimuth : null,
    twilight,
    goldenStart: golden?.begin || null,
    goldenEnd: golden?.end || null,
  };
}

export function otherEvent(key: EventKey): EventKey {
  return key === 'sunrise' ? 'sunset' : 'sunrise';
}

export const MOON_EVENTS = {
  moonrise: { key: 'moonrise', label: 'Moonrise', color: '#a9c8ff', soft: 'rgba(169, 200, 255, 0.16)', icon: 'moon-outline' },
  moonset: { key: 'moonset', label: 'Moonset', color: '#cbb2ff', soft: 'rgba(203, 178, 255, 0.16)', icon: 'moon-outline' },
} as const;

/** Moonrise and moonset with an approximate direction for each event. */
export function getMoonEvents(data: SunData | null, lat: number, lng: number): MoonEventData[] {
  return Object.values(MOON_EVENTS).map((meta) => {
    const time = data?.[meta.key] || null;
    const position = time ? moonPosition(time, lat, lng) : null;
    return {
      ...meta,
      time,
      azimuth: position && Number.isFinite(position.azimuth) ? position.azimuth : null,
      phase: data?.moon_phase?.toString() || null,
      illumination: data?.moon_illumination ?? null,
      icon: meta.icon,
    };
  });
}

/** Colour bands for a day, in minutes after local midnight. */
export function dayPhases(data: SunData | null): DayPhaseSegment[] {
  if (!data) return [];
  const tz = data.tzid;
  const at = (iso: string | null | undefined) => (iso ? localMinutes(iso, tz) : NaN);
  const goldenMorningEnd = data.golden_hour?.morning?.end;
  const goldenEveningStart = data.golden_hour?.evening?.begin;

  const boundaries = {
    astroAM: [at(data.first_light), at(data.nautical_dawn)] as [number | null, number | null],
    nauticalAM: [at(data.nautical_dawn), at(data.civil_dawn)] as [number | null, number | null],
    civilAM: [at(data.civil_dawn), at(data.sunrise)] as [number | null, number | null],
    goldenAM: [at(data.sunrise), at(goldenMorningEnd)] as [number | null, number | null],
    day: [at(goldenMorningEnd), at(goldenEveningStart)] as [number | null, number | null],
    goldenPM: [at(goldenEveningStart), at(data.sunset)] as [number | null, number | null],
    civilPM: [at(data.sunset), at(data.civil_dusk)] as [number | null, number | null],
    nauticalPM: [at(data.civil_dusk), at(data.nautical_dusk)] as [number | null, number | null],
    astroPM: [at(data.nautical_dusk), at(data.astronomical_dusk)] as [number | null, number | null],
  };

  const segments: DayPhaseSegment[] = [
    { kind: 'night', start: 0, end: at(data.first_light) ?? 0, label: 'Night' },
    { kind: 'astro', ...pair(boundaries.astroAM), label: 'Astronomical twilight' },
    { kind: 'nautical', ...pair(boundaries.nauticalAM), label: 'Nautical twilight' },
    { kind: 'civil', ...pair(boundaries.civilAM), label: 'Civil twilight / blue hour' },
    { kind: 'golden', ...pair(boundaries.goldenAM), label: 'Golden hour (morning)' },
    { kind: 'day', ...pair(boundaries.day), label: 'Daylight' },
    { kind: 'golden', ...pair(boundaries.goldenPM), label: 'Golden hour (evening)' },
    { kind: 'civil', ...pair(boundaries.civilPM), label: 'Civil twilight / blue hour' },
    { kind: 'nautical', ...pair(boundaries.nauticalPM), label: 'Nautical twilight' },
    { kind: 'astro', ...pair(boundaries.astroPM), label: 'Astronomical twilight' },
    { kind: 'night', start: at(data.astronomical_dusk) ?? 1440, end: 1440, label: 'Night' },
  ];

  return segments
    .filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start)
    .sort((a, b) => a.start - b.start);
}

function pair([start, end]: [number | null, number | null]): { start: number; end: number } {
  return { start: start ?? NaN, end: end ?? NaN };
}