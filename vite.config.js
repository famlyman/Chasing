import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Chasing the Sun — sunrise & sunset trip planner',
        short_name: 'Chasing the Sun',
        description:
          'Plan a trip around sunrise or sunset. Pin stops, follow a trail, and see exactly where the sun will appear.',
        theme_color: '#0b0f1a',
        background_color: '#080b14',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        categories: ['travel', 'navigation', 'lifestyle', 'utilities'],
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            // Sun times for a given date never change, so cache them.
            urlPattern: /^https:\/\/api\.sunrise-sunset\.org\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'sun-times',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            // Directions already fetched can be reused offline. New waypoints
            // still need a connection. Point VITE_ROUTING_BASE elsewhere to
            // use your own OSRM server (and adjust this pattern to match).
            urlPattern: /^https:\/\/routing\.openstreetmap\.de\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'routes',
              networkTimeoutSeconds: 6,
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            // Cache map tiles for offline use (OpenStreetMap tiles)
            // Covers a.tile.openstreetmap.org, b.tile.openstreetmap.org, c.tile.openstreetmap.org
            urlPattern: /^https:\/\/[abc]\.tile\.openstreetmap\.org\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-tiles',
              expiration: { maxEntries: 1000, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
              plugins: [
                { cacheWillUpdate: async ({ response }) => {
                    // Only cache successful responses
                    if (response.status === 200) return response
                    return null
                  }
                }
              ]
            }
          },
          {
            // Cache OpenStreetMap dark tiles (for darkTiles preference)
            urlPattern: /^https:\/\/tiles\.stadiamaps\.com\/tiles\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-tiles-dark',
              expiration: { maxEntries: 1000, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            // Cache CartoDB basemaps (alternative)
            urlPattern: /^https:\/\/[abc]\.basemaps\.cartocdn\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-tiles-carto',
              expiration: { maxEntries: 1000, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ],
  server: { port: 5173 }
})
