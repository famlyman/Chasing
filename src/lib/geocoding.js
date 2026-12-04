import { haversine } from './geo'

/**
 * Geocoding provided by Nominatim (OpenStreetMap).
 * This is a free, open-source service.
 */
export async function geocode(query, signal) {
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&addressdetails=1&limit=5`
    const response = await fetch(url, { signal, headers: { 'User-Agent': 'Sunpath-Trip-Planner' } })

    if (!response.ok) {
      throw new Error(`Geocoding service returned ${response.status}`)
    }

    const data = await response.json()

    // Map results to a simplified format for the UI
    return data.map(item => ({
      name: item.display_name,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
      importance: item.importance
    })).sort((a, b) => b.importance - a.importance)
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new Error(err.message || 'Failed to fetch location.')
  }
}
