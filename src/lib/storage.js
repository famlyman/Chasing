const TRIPS_KEY = 'sunpath:trips:v1'
const PREFS_KEY = 'sunpath:prefs:v2'
const LEGACY_PREFS_KEY = 'sunpath:prefs:v1'
const LAST_KEY = 'sunpath:last-trip:v1'
const PLACES_KEY = 'sunpath:places:v1'

export const DEFAULT_PREFS = {
  units: 'imperial',
  mode: 'drive',
  bufferMin: 30,
  darkTiles: true,
  addMode: true,
  routing: true,
  speak: true,
  showMoon: true,
  showRealtime: false,
  arriveBy: null,
  mapOrientation: 'north' // 'north' | 'heading' | 'route'
}

export const MODES = {
  walk: { label: 'Walk', speedMph: 3, routeFactor: 1.25 },
  hike: { label: 'Hike', speedMph: 2.2, routeFactor: 1.45 },
  bike: { label: 'Bike', speedMph: 9.3, routeFactor: 1.3 },
  drive: { label: 'Drive', speedMph: 25, routeFactor: 1.35 }
}

// Keep synchronous localStorage API for backward compatibility
function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function loadPrefs() {
  let saved = readJSON(PREFS_KEY, null)

  if (!saved || typeof saved !== 'object') {
    const legacy = readJSON(LEGACY_PREFS_KEY, null)
    if (legacy && typeof legacy === 'object') {
      saved = { ...legacy }
      // v1 default was 15 minutes; migrate existing users to the safer 30.
      if (saved.bufferMin === 15) saved.bufferMin = 30
      writeJSON(PREFS_KEY, saved)
    }
  }

  return { ...DEFAULT_PREFS, ...(saved && typeof saved === 'object' ? saved : {}) }
}

export function savePrefs(prefs) {
  writeJSON(PREFS_KEY, prefs)
}

export function loadTrips() {
  const saved = readJSON(TRIPS_KEY, [])
  if (!Array.isArray(saved)) return []
  return saved
    .filter((t) => t && typeof t === 'object' && t.id && t.location)
    .slice(-60)
}

export function saveTrips(trips) {
  return writeJSON(TRIPS_KEY, trips.slice(-60))
}

export function loadLastTrip() {
  return readJSON(LAST_KEY, null)
}

export function saveLastTrip(trip) {
  writeJSON(LAST_KEY, trip)
}

export function clearAll() {
  try {
    localStorage.removeItem(TRIPS_KEY)
    localStorage.removeItem(PREFS_KEY)
    localStorage.removeItem(LEGACY_PREFS_KEY)
    localStorage.removeItem(LAST_KEY)
    localStorage.removeItem(PLACES_KEY)
    localStorage.removeItem('sunpath:sun-cache:v1')
  } catch {
    /* ignore */
  }
}

export function loadPlaces() {
  const saved = readJSON(PLACES_KEY, [])
  if (!Array.isArray(saved)) return []
  return saved
    .filter((p) => p && typeof p === 'object' && p.id && Number.isFinite(p.lat) && Number.isFinite(p.lng))
    .slice(-500)
}

export function savePlaces(places) {
  return writeJSON(PLACES_KEY, places.slice(-500))
}

export function addPlace(place) {
  const places = loadPlaces()
  const newPlace = { ...place, id: place.id || `place-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, createdAt: Date.now(), updatedAt: Date.now() }
  places.push(newPlace)
  savePlaces(places)
  return newPlace
}

export function updatePlace(id, patch) {
  const places = loadPlaces()
  const index = places.findIndex((p) => p.id === id)
  if (index === -1) return null
  places[index] = { ...places[index], ...patch, updatedAt: Date.now() }
  savePlaces(places)
  return places[index]
}

export function removePlace(id) {
  const places = loadPlaces()
  const filtered = places.filter((p) => p.id !== id)
  savePlaces(filtered)
  return filtered
}

/**
 * Async storage functions using the new StorageManager (IndexedDB for trips/places)
 * These can be used for new features like export/import
 */
import { storageManager } from './storageManager.js'

// Initialize storage manager on first import
let _storageInitPromise = storageManager.init()

export async function loadTripsAsync() {
  await _storageInitPromise
  return storageManager.getItem('trips:v1') || []
}

export async function saveTripsAsync(trips) {
  await _storageInitPromise
  return storageManager.setItem('trips:v1', trips.slice(-60))
}

export async function loadPlacesAsync() {
  await _storageInitPromise
  return storageManager.getItem('places:v1') || []
}

export async function savePlacesAsync(places) {
  await _storageInitPromise
  return storageManager.setItem('places:v1', places.slice(-500))
}

export async function addPlaceAsync(place) {
  const places = await loadPlacesAsync()
  const newPlace = { ...place, id: place.id || `place-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, createdAt: Date.now(), updatedAt: Date.now() }
  places.push(newPlace)
  await savePlacesAsync(places)
  return newPlace
}

export async function updatePlaceAsync(id, patch) {
  const places = await loadPlacesAsync()
  const index = places.findIndex((p) => p.id === id)
  if (index === -1) return null
  places[index] = { ...places[index], ...patch, updatedAt: Date.now() }
  await savePlacesAsync(places)
  return places[index]
}

export async function removePlaceAsync(id) {
  const places = await loadPlacesAsync()
  const filtered = places.filter((p) => p.id !== id)
  await savePlacesAsync(filtered)
  return filtered
}

export async function exportAllData() {
  await _storageInitPromise
  return storageManager.exportAll()
}

export async function importAllData(data) {
  await _storageInitPromise
  return storageManager.importAll(data)
}

export async function exportToFile() {
  await _storageInitPromise
  return storageManager.exportToFile()
}

export async function importFromFile() {
  await _storageInitPromise
  return storageManager.importFromFile()
}

export async function clearAllAsync() {
  await _storageInitPromise
  return storageManager.clear()
}
