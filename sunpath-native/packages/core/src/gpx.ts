import { LatLng } from './geo';

export interface GpxPin extends LatLng {
  id?: string;
  name?: string;
  kind?: string;
  note?: string;
}

export interface GpxTrackPoint extends LatLng {
  t?: number;
}

export interface GpxData {
  name?: string;
  track: GpxTrackPoint[];
  pins: GpxPin[];
}

function escapeXml(value = ''): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isoOrNow(ms: number | undefined): string {
  const d = ms != null && Number.isFinite(ms) ? new Date(ms) : new Date();
  return d.toISOString();
}

export function buildGpx({ name = 'Sunpath trip', track = [], pins = [] }: GpxData): string {
  const waypoints = pins
    .map(
      (pin, i) => `  <wpt lat="${pin.lat.toFixed(6)}" lon="${pin.lng.toFixed(6)}">
    <name>${escapeXml(pin.name || `Stop ${i + 1}`)}</name>
    <sym>${escapeXml(pin.kind || 'other')}</sym>
  </wpt>`
    )
    .join('\n');

  const points = track
    .map(
      (p) => `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lng.toFixed(6)}">${
        Number.isFinite(p.t) ? `<time>${isoOrNow(p.t)}</time>` : ''
      }</trkpt>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Sunpath" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(name)}</name>
    <time>${new Date().toISOString()}</time>
  </metadata>
${waypoints}
${points ? `  <trk>\n    <name>${escapeXml(name)}</name>\n    <trkseg>\n${points}\n    </trkseg>\n  </trk>` : ''}
</gpx>
`;
}

// Note: downloadGpx is platform-specific (uses DOM APIs), so it's not included in core.
// Platform-specific implementations should be in the app package.

// Note: parseGpx requires DOMParser which is not available in React Native by default.
// Platform-specific implementations should use a compatible XML parser.