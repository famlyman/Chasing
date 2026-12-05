import { clampLatLng } from './geo';
import { GpxPin } from './gpx';
import type { TravelMode } from './routing';

const PIN_KINDS = ['viewpoint', 'parking', 'trailhead', 'water', 'campsite', 'food', 'other'] as const;
type PinKind = (typeof PIN_KINDS)[number];

/* ---------- base64url ---------- */

function bytesToBase64url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64urlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(str.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function compress(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([bytes.buffer as ArrayBuffer]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function decompress(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes.buffer as ArrayBuffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

/* ---------- encoding ---------- */

export interface ShareTrip {
  v: number;
  name: string;
  date: string | null;
  event: 'sunrise' | 'sunset';
  location: { lat: number; lng: number; label?: string } | null;
  pins: GpxPin[];
  settings: ShareSettings;
  track?: { lat: number; lng: number; t?: number }[];
}

export interface ShareSettings {
  mode: TravelMode;
  bufferMin: number;
  units: 'metric' | 'imperial';
  routing: boolean;
  speak: boolean;
}

export async function encodeTrip(
  trip: ShareTrip,
  { includeTrack = false, locationOnly = false, settings = null }: { includeTrack?: boolean; locationOnly?: boolean; settings?: ShareSettings | null } = {}
): Promise<string> {
  const payload = {
    v: 1,
    name: trip.name || 'Sunpath trip',
    date: trip.date,
    event: trip.event,
    location: trip.location,
    pins: locationOnly ? [] : trip.pins || [],
    settings: settings || trip.settings || {},
    ...(includeTrack && !locationOnly && trip.track?.length ? { track: trip.track } : {}),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const packed = await compress(bytes);
  if (packed) return `z${bytesToBase64url(packed)}`;
  return `j${bytesToBase64url(bytes)}`;
}

export async function decodeTrip(token: string): Promise<ShareTrip> {
  if (!token || typeof token !== 'string') throw new Error('Empty share link.');
  const flag = token[0];
  const raw = base64urlToBytes(token.slice(1));
  const bytes = flag === 'z' ? await decompress(raw) : raw;
  const parsed = JSON.parse(new TextDecoder().decode(bytes));
  return sanitizeTrip(parsed);
}

export function buildUrl(token: string, baseUrl: string): string {
  return `${baseUrl}#trip=${token}`;
}

export function buildLocationUrl(token: string, baseUrl: string): string {
  return `${baseUrl}#trip=${token}`;
}

/* ---------- validation ---------- */

function text(value: unknown, max = 120): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function sanitizePin(pin: Record<string, unknown>, index: number): GpxPin | null {
  const ll = clampLatLng(pin?.lat as number, pin?.lng as number);
  if (!ll) return null;
  return {
    id: text(pin.id, 40) || `pin-${index}`,
    lat: ll.lat,
    lng: ll.lng,
    name: text(pin.name, 80),
    kind: PIN_KINDS.includes(pin.kind as PinKind) ? (pin.kind as PinKind) : 'viewpoint',
    note: text(pin.note, 400),
  };
}

export function sanitizeTrip(input: unknown): ShareTrip {
  if (!input || typeof input !== 'object') throw new Error('This link does not contain a trip.');
  const obj = input as Record<string, unknown>;
  const locationObj = (obj.location as Record<string, unknown> | null | undefined);
  const settingsObj = (obj.settings as Record<string, unknown> | null | undefined);
  const locationLL = clampLatLng(locationObj?.lat as number, locationObj?.lng as number);
  const pins = Array.isArray(obj.pins)
    ? obj.pins.slice(0, 40).map((p, i) => sanitizePin(p as Record<string, unknown>, i)).filter(Boolean) as GpxPin[]
    : [];
  const track = Array.isArray(obj.track)
    ? obj.track
        .slice(-5000)
        .map((point: unknown) => {
          const p = point as Record<string, unknown>;
          const ll = clampLatLng(p?.lat as number, p?.lng as number);
          if (!ll) return null;
          return {
            lat: ll.lat,
            lng: ll.lng,
            ...(Number.isFinite(p.t as number) ? { t: p.t as number } : {}),
          };
        })
        .filter(Boolean) as { lat: number; lng: number; t?: number }[]
    : [];

  if (!locationLL && !pins.length) throw new Error('This link does not contain a location.');

  const mode = settingsObj?.mode;
  const validMode: TravelMode = typeof mode === 'string' && ['walk', 'hike', 'bike', 'drive'].includes(mode)
    ? (mode as TravelMode)
    : 'drive';

  return {
    v: 1,
    name: text(obj.name, 80) || 'Shared trip',
    date: /^\d{4}-\d{2}-\d{2}$/.test(obj.date as string) ? (obj.date as string) : null,
    event: obj.event === 'sunset' ? 'sunset' : 'sunrise',
    location: locationLL
      ? { lat: locationLL.lat, lng: locationLL.lng, label: text(locationObj?.label, 120) }
      : null,
    pins,
    settings: {
      mode: validMode,
      bufferMin: Number.isFinite(settingsObj?.bufferMin as number)
        ? Math.min(240, Math.max(0, settingsObj?.bufferMin as number))
        : 15,
      units: settingsObj?.units === 'imperial' ? 'imperial' : 'metric',
      routing: settingsObj?.routing !== false,
      speak: settingsObj?.speak !== false,
    },
    track,
  };
}

// Platform-specific: readShareHash and clearShareHash use window.location.hash
// These should be implemented in the app package.

export async function prepareShare(trip: ShareTrip, options: { includeTrack?: boolean; locationOnly?: boolean; settings?: ShareSettings | null }): Promise<{ token: string; url: string; size: number }> {
  const token = await encodeTrip(trip, options);
  // URL building is platform-specific, return token and let caller build URL
  return { token, url: '', size: token.length };
}