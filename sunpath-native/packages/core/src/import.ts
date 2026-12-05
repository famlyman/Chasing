import { clampLatLng, LatLng } from './geo';
import { GpxPin, GpxTrackPoint } from './gpx';

const PIN_KINDS = ['viewpoint', 'parking', 'trailhead', 'water', 'campsite', 'food', 'other'] as const;
type PinKind = (typeof PIN_KINDS)[number];

interface ParsedResult {
  pins: GpxPin[];
  track: GpxTrackPoint[];
}

function cleanPoints(points: Array<Partial<LatLng> & { t?: number; name?: string }>): ParsedResult {
  const valid = points
    .filter((p) => {
      const lat = Number(p?.lat);
      const lng = Number(p?.lng);
      return (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lng) <= 180 &&
        !(lat === 0 && lng === 0)
      );
    })
    .map((p) => ({
      lat: Number(p.lat),
      lng: Number(p.lng),
      ...(Number.isFinite(Number(p.t)) ? { t: Number(p.t) } : {}),
      ...(p.name ? { name: String(p.name).slice(0, 120) } : {}),
    }));

  // Separate pins (with names) from track points
  const pins = valid.filter((p) => p.name) as GpxPin[];
  const track = valid.filter((p) => !p.name) as GpxTrackPoint[];

  return { pins, track };
}

function parseGpx(text: string): ParsedResult {
  // For React Native, we can't use DOMParser directly.
  // This would need a polyfill or a different XML parser.
  // For now, throw an error indicating this needs platform-specific implementation.
  throw new Error('GPX parsing requires a DOM parser. Use a platform-specific implementation or an XML parsing library.');
}

// The rest of the import logic (JSON parsing, Google Maps URLs, etc.)
// is kept here but the XML parsing parts need platform-specific handling.

function num(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function get(obj: Record<string, unknown> | null | undefined, keys: string[]): unknown {
  if (!obj || typeof obj !== 'object') return undefined;
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') return obj[key];
  }
  return undefined;
}

/** Point from an object with lat/lng-style fields, including Google's E7 format. */
function explicitPoint(obj: unknown): LatLng | null {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;

  const lat = num(get(obj as Record<string, unknown>, ['lat', 'Lat', 'LAT', 'latitude', 'Latitude', 'LATITUDE']));
  const lng = num(
    get(obj as Record<string, unknown>, [
      'lng',
      'Lng',
      'LNG',
      'lon',
      'Lon',
      'LON',
      'long',
      'Long',
      'longitude',
      'Longitude',
      'LONGITUDE',
    ])
  );
  if (lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)) {
    return { lat, lng };
  }

  const latE7 = num(get(obj as Record<string, unknown>, ['latitudeE7', 'LatitudeE7']));
  const lngE7 = num(get(obj as Record<string, unknown>, ['longitudeE7', 'LongitudeE7']));
  if (latE7 != null && lngE7 != null) {
    const la = latE7 / 1e7;
    const ln = lngE7 / 1e7;
    if (Math.abs(la) <= 90 && Math.abs(ln) <= 180) return { lat: la, lng: ln };
  }

  return null;
}

/** GeoJSON arrays are [longitude, latitude]. */
function pointFromArray(arr: unknown): LatLng | null {
  if (!Array.isArray(arr) || arr.length < 2) return null;
  const lng = num(arr[0]);
  const lat = num(arr[1]);
  if (lat == null || lng == null) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

const NESTED_POINT_KEYS = [
  'Geo Coordinates',
  'geo_coordinates',
  'geoCoordinates',
  'coordinates',
  'coords',
  'position',
  'point',
  'location',
  'Location',
];

/** Walk a small object tree looking for coordinates (Google nests them under Location). */
function findPoint(value: unknown, depth = 0): LatLng | null {
  if (!value || depth > 5) return null;
  if (Array.isArray(value)) return pointFromArray(value);

  const direct = explicitPoint(value);
  if (direct) return direct;

  if (typeof value === 'object' && value !== null) {
    for (const key of NESTED_POINT_KEYS) {
      const child: unknown = (value as Record<string, unknown>)[key];
      if (child && child !== value) {
        const found = findPoint(child, depth + 1);
        if (found) return found;
      }
    }
  }
  return null;
}

function fromMapsUrl(rawUrl: string | null | undefined): LatLng | null {
  if (typeof rawUrl !== 'string' || !rawUrl) return null;
  let url = rawUrl;
  try {
    url = decodeURIComponent(rawUrl);
  } catch {
    /* keep raw */
  }

  // ?q=35.9,-81.9  or  ?q=loc:35.9,-81.9
  let match = url.match(/[?&](?:q|query|ll|center)=(?:loc:)?(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/i);
  // .../@35.9,-81.9,15z
  if (!match) match = url.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  // ...!3d35.9!4d-81.9
  if (!match) match = url.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);

  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

function pickName(props: Record<string, unknown>, entry: Record<string, unknown>): string {
  const location = get(props, ['Location', 'location']);
  const candidates = [
    get(props, ['Title', 'title', 'name', 'Name', 'NAME']),
    get(props, ['Business Name', 'business_name', 'businessName']),
    location && typeof location === 'object'
      ? get(location as Record<string, unknown>, ['Business Name', 'business_name', 'businessName', 'name', 'Name'])
      : undefined,
    get(props, ['address', 'Address', 'description', 'Description']),
    location && typeof location === 'object'
      ? get(location as Record<string, unknown>, ['Address', 'address', 'full_address', 'formatted_address'])
      : undefined,
    get(entry, ['Title', 'title', 'name', 'Name']),
  ];
  const found = candidates.find((value): value is string => typeof value === 'string' && value.trim().length > 0);
  return found ? found.trim() : '';
}

function featuresFrom(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value as Record<string, unknown>[];
  if (!value || typeof value !== 'object') return [];

  const obj = value as Record<string, unknown>;
  if (Array.isArray(obj.features)) return obj.features as Record<string, unknown>[];
  if (obj.type === 'Feature' || obj.geometry || obj.coordinates || explicitPoint(obj)) {
    return [obj];
  }
  for (const key of ['places', 'items', 'locations', 'results', 'savedPlaces', 'data']) {
    if (Array.isArray(obj[key])) return obj[key] as Record<string, unknown>[];
  }

  const children = Object.values(obj);
  if (children.some((child) => child && typeof child === 'object' && ((child as Record<string, unknown>).geometry || (child as Record<string, unknown>).coordinates))) {
    return children as Record<string, unknown>[];
  }

  return [obj];
}

interface GeoGeometry {
  type?: string;
  coordinates?: unknown;
  geometries?: unknown[];
}

interface GeoFeature {
  type?: string;
  properties?: unknown;
  geometry?: unknown;
}

function collectJson(value: unknown, pins: GpxPin[], track: GpxTrackPoint[]): void {
  const features = featuresFrom(value);

  features.forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    const feat = entry as GeoFeature;
    if (feat.type === 'FeatureCollection') {
      collectJson(feat, pins, track);
      return;
    }

    const props = feat.properties && typeof feat.properties === 'object' ? feat.properties : feat;
    const geometry = feat.geometry && typeof feat.geometry === 'object' ? feat.geometry : feat;
    const geom = geometry as GeoGeometry;
    const name = pickName(props as Record<string, unknown>, entry as Record<string, unknown>);
    const type = String(geom.type || feat.type || '').toLowerCase();
    const coords = geom.coordinates;

    let handled = false;

    if (type === 'geometrycollection' && Array.isArray(geom.geometries)) {
      geom.geometries.forEach((child) => {
        if (child && typeof child === 'object') {
          collectJson({ type: 'Feature', geometry: child, properties: props }, pins, track);
        }
      });
      handled = true;
    } else if (Array.isArray(coords)) {
      if (type === 'point') {
        const point = pointFromArray(coords);
        if (point) {
          pins.push({ ...point, name });
          handled = true;
        }
      } else if (type === 'multipoint') {
        coords.forEach((c) => {
          const point = pointFromArray(c);
          if (point) pins.push({ ...point, name });
        });
        handled = coords.length > 0;
      } else if (type === 'linestring') {
        coords.forEach((c) => {
          const point = pointFromArray(c);
          if (point) track.push(point);
        });
        handled = coords.length > 0;
      } else if (type === 'multilinestring' || type === 'polygon') {
        coords.forEach((line) => {
          if (!Array.isArray(line)) return;
          line.forEach((c) => {
            const point = pointFromArray(c);
            if (point) track.push(point);
          });
        });
        handled = coords.length > 0;
      } else if (type === 'multipolygon') {
        coords.forEach((polygon) => {
          if (!Array.isArray(polygon)) return;
          polygon.forEach((line) => {
            if (!Array.isArray(line)) return;
            line.forEach((c) => {
              const point = pointFromArray(c);
              if (point) track.push(point);
            });
          });
        });
        handled = coords.length > 0;
      }
    }

    if (handled) return;

    // Fallback for Google Takeout shapes where coordinates live outside geometry,
    // or where a [0,0] placeholder is used and the real point is in a Maps URL.
    let point = findPoint(geometry);
    if (!point) point = findPoint(props);
    if (!point) point = findPoint(entry);
    if (!point) {
      const url = get(props as Record<string, unknown>, ['google_maps_url', 'Google Maps URL', 'url', 'URL']) ||
        get(entry, ['google_maps_url', 'Google Maps URL', 'url', 'URL']);
      point = fromMapsUrl(url as string);
    }

    if (point) {
      pins.push({ ...point, name });
    }
  });
}

/** Parse a parsed JSON value (GeoJSON, API dump, or Google Takeout Saved Places). */
export function parseJsonPlaces(value: unknown): ParsedResult {
  const pins: GpxPin[] = [];
  const track: GpxTrackPoint[] = [];
  collectJson(value, pins, track);
  return { pins: cleanPoints(pins).pins, track: cleanPoints(track).track };
}

export interface ReadWaypointsResult {
  pins: GpxPin[];
  track: GpxTrackPoint[];
}

/** Parse a file (GPX or JSON) and return pins and track. */
export async function readWaypoints(file: { name: string; text: () => Promise<string> }): Promise<ReadWaypointsResult> {
  const raw = await file.text();
  const text = raw.replace(/^﻿/, '');
  const name = (file.name || '').toLowerCase();
  const start = text.trimStart();

  if (name.endsWith('.gpx') || start.startsWith('<?xml') || start.startsWith('<gpx')) {
    return parseGpx(text);
  }

  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON. Choose a GPX or GeoJSON file.');
  }

  const result = parseJsonPlaces(value);
  if (!result.pins.length && !result.track.length) {
    throw new Error(
      'That JSON contained no place coordinates. For Google Maps, use "Maps (your places)" → "Saved Places.json" rather than the Saved CSV export.'
    );
  }
  return result;
}