/**
 * Weather integration using Open-Meteo (free, keyless API).
 * Returns forecast for a specific lat/lng and date/time.
 */

const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast'

// Map WMO weather codes to human-readable descriptions and icons
const WMO_CODES = {
  0: { label: 'Clear sky', icon: 'sun' },
  1: { label: 'Mainly clear', icon: 'sun' },
  2: { label: 'Partly cloudy', icon: 'cloud-sun' },
  3: { label: 'Overcast', icon: 'cloud' },
  45: { label: 'Fog', icon: 'cloud-fog' },
  48: { label: 'Depositing rime fog', icon: 'cloud-fog' },
  51: { label: 'Light drizzle', icon: 'cloud-drizzle' },
  53: { label: 'Moderate drizzle', icon: 'cloud-drizzle' },
  55: { label: 'Dense drizzle', icon: 'cloud-drizzle' },
  56: { label: 'Light freezing drizzle', icon: 'cloud-sleet' },
  57: { label: 'Dense freezing drizzle', icon: 'cloud-sleet' },
  61: { label: 'Slight rain', icon: 'cloud-rain' },
  63: { label: 'Moderate rain', icon: 'cloud-rain' },
  65: { label: 'Heavy rain', icon: 'cloud-rain' },
  66: { label: 'Light freezing rain', icon: 'cloud-sleet' },
  67: { label: 'Heavy freezing rain', icon: 'cloud-sleet' },
  71: { label: 'Slight snow', icon: 'cloud-snow' },
  73: { label: 'Moderate snow', icon: 'cloud-snow' },
  75: { label: 'Heavy snow', icon: 'cloud-snow' },
  77: { label: 'Snow grains', icon: 'cloud-snow' },
  80: { label: 'Slight rain showers', icon: 'cloud-rain' },
  81: { label: 'Moderate rain showers', icon: 'cloud-rain' },
  82: { label: 'Violent rain showers', icon: 'cloud-rain' },
  85: { label: 'Slight snow showers', icon: 'cloud-snow' },
  86: { label: 'Heavy snow showers', icon: 'cloud-snow' },
  95: { label: 'Thunderstorm', icon: 'cloud-lightning' },
  96: { label: 'Thunderstorm with slight hail', icon: 'cloud-lightning' },
  99: { label: 'Thunderstorm with heavy hail', icon: 'cloud-lightning' }
}

export function getWeatherIcon(code) {
  return WMO_CODES[code]?.icon || 'cloud'
}

export function getWeatherLabel(code) {
  return WMO_CODES[code]?.label || 'Unknown'
}

/**
 * Fetch weather forecast for a location and date.
 * Returns the forecast for the specific hour of the event.
 */
export async function fetchWeather({ lat, lng, date, hour, timezone }) {
  const params = new URLSearchParams({
    latitude: lat.toString(),
    longitude: lng.toString(),
    hourly: 'temperature_2m,relativehumidity_2m,precipitation_probability,precipitation,weathercode,windspeed_10m,winddirection_10m,cloudcover,visibility',
    start_date: date,
    end_date: date,
    timezone: timezone || 'auto',
    wind_speed_unit: 'mph'
  })

  const url = `${OPEN_METEO_URL}?${params}`

  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' } })
    if (!response.ok) {
      throw new Error(`Weather API error: ${response.status}`)
    }
    const data = await response.json()

    // Find the hourly index for the requested hour
    const times = data.hourly?.time || []
    const targetTime = `${date}T${String(hour).padStart(2, '0')}:00`
    const idx = times.findIndex(t => t === targetTime)

    if (idx === -1) {
      // Fallback: find closest hour
      const targetDate = new Date(targetTime).getTime()
      let closestIdx = 0
      let minDiff = Infinity
      times.forEach((t, i) => {
        const diff = Math.abs(new Date(t).getTime() - targetDate)
        if (diff < minDiff) {
          minDiff = diff
          closestIdx = i
        }
      })
      return extractWeather(data.hourly, closestIdx)
    }

    return extractWeather(data.hourly, idx)
  } catch (err) {
    console.warn('Weather fetch failed:', err)
    return null
  }
}

function extractWeather(hourly, idx) {
  if (!hourly) return null
  return {
    temperature: hourly.temperature_2m?.[idx],
    humidity: hourly.relativehumidity_2m?.[idx],
    precipitationProbability: hourly.precipitation_probability?.[idx],
    precipitation: hourly.precipitation?.[idx],
    weatherCode: hourly.weathercode?.[idx],
    windSpeed: hourly.windspeed_10m?.[idx],
    windDirection: hourly.winddirection_10m?.[idx],
    cloudCover: hourly.cloudcover?.[idx],
    visibility: hourly.visibility?.[idx]
  }
}

/**
 * Get a simple weather summary for display.
 */
export function formatWeatherSummary(weather, units = 'metric') {
  if (!weather) return null

  const temp = weather.temperature != null
    ? units === 'imperial'
      ? `${Math.round(weather.temperature * 9/5 + 32)}°F`
      : `${Math.round(weather.temperature)}°C`
    : '—'

  const wind = weather.windSpeed != null
    ? units === 'imperial'
      ? `${Math.round(weather.windSpeed)} mph`
      : `${Math.round(weather.windSpeed * 1.609)} km/h`
    : '—'

  const precip = weather.precipitationProbability != null
    ? `${weather.precipitationProbability}%`
    : '—'

  const condition = weather.weatherCode != null
    ? getWeatherLabel(weather.weatherCode)
    : '—'

  return { temp, wind, precip, condition, weatherCode: weather.weatherCode }
}