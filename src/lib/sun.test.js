import { describe, it, expect } from 'vitest'
import { getSunTimes, getEvent, otherEvent } from './sun.js'

describe('sun calculations', () => {
  describe('getSunTimes', () => {
    it('is an async function that returns { data, cached }', async () => {
      // Use a fixed date to avoid timezone issues between test runner and API
      // Note: API may not return exact requested date for historical dates, so we don't assert on date value
      const testDate = '2024-06-15'
      const result = await getSunTimes({ lat: 40.7128, lng: -74.0060 }, testDate)
      expect(result).toHaveProperty('data')
      expect(result).toHaveProperty('cached')
      expect(typeof result.cached).toBe('boolean')

      const data = result.data
      expect(data).toHaveProperty('sunrise')
      expect(data).toHaveProperty('sunset')
      expect(data).toHaveProperty('solar_noon')
      expect(data).toHaveProperty('day_length')
      expect(data).toHaveProperty('tzid')
      expect(data).toHaveProperty('date')
      expect(typeof data.date).toBe('string')
    })

    it('handles polar day (no sunset) - returns null for sunrise/sunset', async () => {
      // North Pole in summer
      const result = await getSunTimes({ lat: 90, lng: 0 }, '2024-06-21')
      const data = result.data
      expect(data.sunrise).toBeNull()
      expect(data.sunset).toBeNull()
    })

    it('handles polar night (no sunrise) - returns null for sunrise/sunset', async () => {
      // North Pole in winter
      const result = await getSunTimes({ lat: 90, lng: 0 }, '2024-12-21')
      const data = result.data
      expect(data.sunrise).toBeNull()
      expect(data.sunset).toBeNull()
    })

    it('returns azimuths in solar_position', async () => {
      const today = new Date().toISOString().split('T')[0]
      const result = await getSunTimes({ lat: 40.7128, lng: -74.0060 }, today)
      const data = result.data
      expect(data).toHaveProperty('solar_position')
      expect(data.solar_position).toHaveProperty('sunrise_azimuth')
      expect(data.solar_position).toHaveProperty('sunset_azimuth')
      expect(typeof data.solar_position.sunrise_azimuth).toBe('number')
      expect(typeof data.solar_position.sunset_azimuth).toBe('number')
    })
  })

  describe('getEvent', () => {
    it('returns sunrise event data with correct properties', () => {
      const mockData = {
        sunrise: '2024-06-15T05:30:00Z',
        solar_position: { sunrise_azimuth: 58.5 }
      }
      const event = getEvent(mockData, 'sunrise')
      expect(event).toHaveProperty('label', 'Sunrise')
      expect(event).toHaveProperty('verb', 'rise')
      expect(event).toHaveProperty('color', '#ffb44d')
      expect(event).toHaveProperty('time', '2024-06-15T05:30:00Z')
      expect(event).toHaveProperty('azimuth', 58.5)
    })

    it('returns sunset event data with correct properties', () => {
      const mockData = {
        sunset: '2024-06-15T20:30:00Z',
        solar_position: { sunset_azimuth: 301.5 }
      }
      const event = getEvent(mockData, 'sunset')
      expect(event).toHaveProperty('label', 'Sunset')
      expect(event).toHaveProperty('verb', 'set')
      expect(event).toHaveProperty('color', '#ff7a8a')
      expect(event).toHaveProperty('time', '2024-06-15T20:30:00Z')
      expect(event).toHaveProperty('azimuth', 301.5)
    })

    it('handles missing sunrise', () => {
      const data = { sunrise: null, solar_position: { sunrise_azimuth: null } }
      const event = getEvent(data, 'sunrise')
      expect(event.time).toBeNull()
      expect(event.azimuth).toBeNull()
    })

    it('returns default event for unknown key', () => {
      const event = getEvent(null, 'unknown')
      expect(event.key).toBe('sunrise')
    })
  })

  describe('otherEvent', () => {
    it('returns sunset for sunrise', () => {
      expect(otherEvent('sunrise')).toBe('sunset')
    })

    it('returns sunrise for sunset', () => {
      expect(otherEvent('sunset')).toBe('sunrise')
    })
  })
})