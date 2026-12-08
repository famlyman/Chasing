# Chasing the Sun

A mobile-first sunrise and sunset trip planner. Pick a date and a place, see exactly where the sun will rise or set, pin the stops along the way, and get a leave-by time that accounts for walking, hiking, riding or driving.

Everything runs in the browser. There is no account, no backend, and no analytics.

## Features

- **Sun times for the exact place and date** — sunrise, sunset, dawn, dusk, first/last light, golden hour, daylight length, solar noon and azimuths.
- **Moon data** — phase, illumination, moonrise and moonset.
- **Real directions** — walking, hiking, cycling and driving routes follow roads and trails through every stop, with distance, duration and a turn-by-turn list. Routes can be switched off for fully offline straight-line estimates.
- **Turn-by-turn travel mode** — press **Start travel** for live GPS guidance: distance to the next manoeuvre, remaining time, progress, off-route warnings, recalculate, and optional voice prompts with a screen wake lock.
- **Direction on the map** — a sun ray and beam show where the sun will appear from your start point or the selected viewing stop. A compass rose compares the sun's azimuth with your direction of travel.
- **Leave-by planner** — route distance estimate, travel mode, route speeds and buffer, with a live countdown.
- **Stops** — pin viewpoints, trailheads, parking, water, campsites and food stops; rename, reorder, drag to fine-tune, or plan around any one of them.
- **Live trail recording** — GPS points are filtered for accuracy and jitter, with screen wake lock where supported. Export the trail and stops as GPX.
- **Share links without a server** — a whole trip is compressed into the URL fragment (`#trip=…`), which browsers never send to a web server. Sharing the recorded trail is opt-in.
- **Local-first storage** — trips and preferences live in `localStorage`; sun times are cached per place and date.
- **Installable PWA** — works on iOS, Android and desktop, with an app shell cached for offline use after the first visit.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # preview the production build
npm run icons      # regenerate PWA icons from the SVG source
```

Requires Node 18+ (Node 20+ recommended).

## How to use

1. Open **Start point** and use your location, search for a place, or tap the map.
2. Choose **Sunrise** or **Sunset**, then pick the date.
3. Press **Add stop** and tap the map to pin your viewing spot. Name it in **Stops**.
4. Check **Plan** for the leave-by time, real directions and the compass alignment. Open **Directions** for the full turn list.
5. On the day, press **Start travel** for live turn-by-turn guidance; use the voice toggle for spoken prompts.
6. Optionally record the walk in **Track**, then export a GPX file.
7. Press **Share** to copy a self-contained link. Choose *Location only* or include the trail.

> Navigation and trail recording both use GPS, so starting one stops the other. Keep the screen open while travelling; the app requests a screen wake lock where the browser supports it.

### Mobile install

- **iPhone/iPad:** Safari → Share → **Add to Home Screen**.
- **Android:** Chrome → menu → **Install app** (or the in-app Install button).
- **Desktop:** Chrome/Edge → install icon in the address bar.

The layout switches to a map plus a four-tab sheet (Sun / Plan / Stops / Track) on narrow screens. All panels stay mounted so recording and timers keep running while you switch tabs.

## Privacy model

- No server, no account, no tracking scripts.
- Coordinates, stops, preferences and recorded trails are stored in this browser; only the requests listed below leave the device.
- Share links carry the trip in the URL fragment. Fragments are not sent in HTTP requests; the link is only as private as the app you use to send it.
- Opening a share link validates and clamps every field before importing it, and strips anything unrecognised.
- Third-party requests are limited to what the map and directions need:
  - OpenStreetMap tile servers receive the tile coordinates and your IP.
  - Nominatim place search receives the search text and your IP.
  - Sunrise-Sunset.org receives the coordinates and date.
  - When **Directions** is on, waypoints are sent to the FOSSGIS/OSRM routing service to calculate the route. Turn directions off before planning to avoid this; the app then uses straight-line estimates. Previously fetched routes are cached on the device.
- Records are cached locally after the first request. Clearing site data removes everything.
- Share links never contain the calculated route; a recipient re-fetches directions from their own device.

## Attribution and third-party terms

- Sun and moon data: [Sunrise-Sunset.org](https://sunrise-sunset.org/) (v2 API). Attribution is shown in the app and on the map.
- Map tiles and place search: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
- Directions: [Open Source Routing Machine](https://project-osrm.org/) on the [FOSSGIS](https://www.fossgis.de/) public demo server (`routing.openstreetmap.de`). This is a free community service with request-volume limits; for a public or high-traffic deployment, host your own OSRM instance and point the app at it:
  ```bash
  VITE_ROUTING_BASE=https://routes.example.org npm run build
  ```
  Routing still uses the OSRM URL shape `/routed-foot|routed-bike|routed-car/route/v1/driving/...`; adjust the pattern in `vite.config.js` runtime caching and the URL builder in `src/lib/routing.js` if your server differs.
- Before running a high-traffic public deployment, review the [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/), the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) and the FOSSGIS routing service terms. For production scale, use your own tile server or a commercial provider, your own geocoder and your own router.
- The app uses Leaflet (BSD-2-Clause), React (MIT) and Vite (MIT).

## How sharing works

`prepareShare()` builds a compact payload:

```json
{
  "v": 1,
  "name": "Sunrise at North overlook",
  "date": "2026-12-03",
  "event": "sunrise",
  "location": { "lat": 39.7555, "lng": -105.2211, "label": "Golden" },
  "pins": [{ "lat": 39.76, "lng": -105.23, "name": "North overlook", "kind": "viewpoint" }],
  "settings": { "mode": "hike", "bufferMin": 15, "units": "metric", "routing": true, "speak": true }
}
```

It is JSON-encoded, optionally deflate-compressed with `CompressionStream`, then base64url-encoded. `z…` means compressed, `j…` means plain JSON. The result is placed after `#trip=`. On load, `sanitizeTrip()` validates coordinates, lengths, pin kinds, settings ranges and track size before the trip is used.

Share links are intentionally stateless: editing a trip later does not change a link you already sent, and there is no way to revoke a link except by not sharing it.

## Project structure

```text
src/
  App.jsx                 state, restore/import, geolocation, sharing, layout
  main.jsx                React entry point + service worker registration
  styles.css              dark responsive UI, safe-area insets, map styling
  components/
    MapView.jsx           Leaflet map, markers, sun rays, route, trail, dark tiles
    SunCard.jsx           sun/moon times, event switch, timeline
    SunTimeline.jsx       twilight and golden-hour bands
    PlanCard.jsx          leave-by time, directions list and compass alignment
    NavigationCard.jsx    live turn-by-turn guidance
    CompassRose.jsx       SVG compass
    StopsCard.jsx         stop list, naming, reordering
    TrackCard.jsx         recording controls, stats, GPX export
    LocationCard.jsx      geolocation and Nominatim search
    ShareDialog.jsx       share options, link generation, copy/native share
    TripsDialog.jsx       saved trips, privacy/about, erase local data
    Modal.jsx, Toast.jsx, Icons.jsx
  lib/
    sun.js                Sunrise-Sunset.org v2 client + cache + day phases
    geo.js                distance, bearing, timezone-aware formatting
    routing.js            OSRM client, turn instructions, route projection
    useNavigation.js      navigation GPS watch and wake lock
    storage.js            localStorage schema and travel presets
    share.js              share encoding/decoding and input sanitisation
    gpx.js                GPX export
    search.js             Nominatim client with in-memory cache
    useTracker.js         geolocation watch, filtering, wake lock
```

## Data and time zones

Trip shape:

```js
{ id, name, date, event, location, pins, track, createdAt, updatedAt }
```

Preferences are stored separately: `units`, `mode`, `bufferMin`, `darkTiles`, `addMode`, `routing`, `speak`.

Sun times are ISO timestamps. They are always rendered through `Intl.DateTimeFormat` with the API's `tzid`, never by parsing as device-local time. This matters when you plan a trip in another time zone.

## Limitations

- Distances use real roads and trails when **Directions** is on. If the router is unreachable, the app falls back to straight-line estimates multiplied by a route factor and clearly labels them.
- Routing covers roads, paths and trails known to OpenStreetMap. Very new or unofficial trails may be missing, and the foot profile can prefer a detour over a cross-country line.
- Turn-by-turn guidance updates from GPS, not from a compass heading, and needs a location permission. It does not run in the background.
- GPS accuracy varies. Track points worse than 60 m are dropped, and small movements are filtered.
- Background recording is limited by the browser. Keep the app open while recording or navigating; iOS may pause GPS when the screen locks.
- Wake lock is best-effort and not available in every browser.
- Voice guidance uses the device speech engine; voices and languages vary by platform.
- Polar day/night is detected and explained, but some twilight fields may be absent; the UI shows dashes.
- The Sun API can rate-limit requests; cached results keep the app working. Follow the API's terms for your deployment.
- Map tiles and new routes need a network connection. The app shell, previously fetched sun times and previously fetched routes work offline.
- Trail sharing is off by default because GPS traces can reveal home or sensitive locations.

## Packaging as a native app (optional)

The production build is a static site, so it can be wrapped with [Capacitor](https://capacitorjs.com/) for App Store / Play Store distribution:

```bash
npm i -D @capacitor/cli @capacitor/core @capacitor/ios @capacitor/android
npx cap init Sunpath app.sunpath.plan --web-dir=dist
npm run build
npx cap add ios && npx cap add android
npx cap sync
```

For reliable background tracking on native builds, replace the browser geolocation watch with a native background-geolocation plugin and request the appropriate platform permissions. PWA install remains the simplest cross-platform option.

## License

Application code is provided as-is for you to use and adapt. Map data, tiles and sun data remain subject to their respective providers' terms and attribution requirements.
