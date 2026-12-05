import { LatLng } from './geo';

const rad = (d: number): number => (d * Math.PI) / 180;
const deg = (r: number): number => (r * 180) / Math.PI;
const norm360 = (d: number): number => ((d % 360) + 360) % 360;

function julian(ms: number): number {
  return ms / 86400000 + 2440587.5;
}

export interface MoonPosition {
  azimuth: number;
  altitude: number;
}

/**
 * Approximate apparent moon position (geocentric) for a given moment.
 * Accurate to roughly ~1-2 degrees, which is plenty for a visual direction ray.
 */
export function moonPosition(dateInput: Date | string | number, lat: number, lng: number): MoonPosition | null {
  const ms = dateInput instanceof Date ? dateInput.getTime() : new Date(dateInput).getTime();
  if (!Number.isFinite(ms) || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const d = julian(ms) - 2451545.0;
  const L = norm360(218.316 + 13.176396 * d);
  const M = norm360(134.963 + 13.064993 * d);
  const F = norm360(93.272 + 13.229350 * d);

  const lambda = rad(norm360(L + 6.289 * Math.sin(rad(M))));
  const beta = rad(5.128 * Math.sin(rad(F)));
  const eps = rad(23.439 - 0.0000004 * d);

  const ra = norm360(
    deg(Math.atan2(Math.sin(lambda) * Math.cos(eps) - Math.tan(beta) * Math.sin(eps), Math.cos(lambda)))
  );
  const dec = deg(Math.asin(Math.sin(beta) * Math.cos(eps) + Math.cos(beta) * Math.sin(eps) * Math.sin(lambda)));

  const gmst = norm360(280.46061837 + 360.98564736629 * (julian(ms) - 2451545));
  const lst = norm360(gmst + lng);
  const H = rad(norm360(lst - ra + 180) - 180);
  const phi = rad(lat);
  const decR = rad(dec);

  const altitude = deg(Math.asin(Math.sin(phi) * Math.sin(decR) + Math.cos(phi) * Math.cos(decR) * Math.cos(H)));
  const azimuth = norm360(
    deg(Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(decR) * Math.cos(phi)))
  );

  return { azimuth, altitude };
}