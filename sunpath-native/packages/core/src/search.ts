import { LatLng } from './geo';

/**
 * Place search via Nominatim (OpenStreetMap). No key, no account.
 * Please keep requests light: results are debounced and cached in memory.
 */

export interface SearchResult {
  lat: number;
  lng: number;
  name: string;
  detail: string;
}

const cache = new Map<string, SearchResult[]>();

export async function searchPlaces(query: string, { signal }: { signal?: AbortSignal } = {}): Promise<SearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  if (cache.has(q)) return cache.get(q)!;

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('q', q);
  url.searchParams.set('limit', '6');
  url.searchParams.set('addressdetails', '0');
  url.searchParams.set('accept-language', 'en'); // React Native doesn't have navigator.language easily

  const response = await fetch(url.toString(), {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Place search failed (HTTP ${response.status}).`);
  const results = await response.json();
  const places: SearchResult[] = results.map((r: { lat: string; lon: string; name?: string; display_name: string }) => ({
    lat: Number(r.lat),
    lng: Number(r.lon),
    name: r.name || r.display_name,
    detail: r.display_name,
  }));
  cache.set(q, places);
  if (cache.size > 60) {
    const firstKey = cache.keys().next().value;
    if (firstKey !== undefined) cache.delete(firstKey);
  }
  return places;
}