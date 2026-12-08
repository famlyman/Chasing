import { describe, it, expect } from 'vitest'
import {
  haversine,
  bearing,
  angleDiff,
  formatDistance,
  formatDuration,
  formatClock,
  formatSpeed,
  localDateISO,
  todayISO,
  compass
} from './geo.js'

describe('geo utilities', () => {
  describe('haversine', () => {
    it('returns 0 for identical points', () => {
      const p = { lat: 40.7128, lng: -74.0060 }
      expect(haversine(p, p)).toBe(0)
    })

    it('calculates distance between NYC and London', () => {
      const nyc = { lat: 40.7128, lng: -74.0060 }
      const london = { lat: 51.5074, lng: -0.1278 }
      const dist = haversine(nyc, london)
      // ~5570 km
      expect(dist).toBeGreaterThan(5500000)
      expect(dist).toBeLessThan(5650000)
    })

    it('is symmetric', () => {
      const a = { lat: 10, lng: 20 }
      const b = { lat: 30, lng: 40 }
      expect(haversine(a, b)).toBe(haversine(b, a))
    })

    it('handles poles', () => {
      const north = { lat: 90, lng: 0 }
      const south = { lat: -90, lng: 0 }
      const dist = haversine(north, south)
      // Half Earth circumference ~20,000 km
      expect(dist).toBeGreaterThan(19900000)
      expect(dist).toBeLessThan(20100000)
    })

    it('handles equator', () => {
      const a = { lat: 0, lng: 0 }
      const b = { lat: 0, lng: 90 }
      const dist = haversine(a, b)
      // Quarter Earth circumference ~10,000 km
      expect(dist).toBeGreaterThan(9900000)
      expect(dist).toBeLessThan(10100000)
    })
  })

  describe('bearing', () => {
    it('returns 0 for same point', () => {
      const p = { lat: 40.7128, lng: -74.0060 }
      expect(bearing(p, p)).toBe(0)
    })

    it('calculates north bearing', () => {
      const a = { lat: 0, lng: 0 }
      const b = { lat: 10, lng: 0 }
      expect(bearing(a, b)).toBeCloseTo(0, 0)
    })

    it('calculates east bearing', () => {
      const a = { lat: 0, lng: 0 }
      const b = { lat: 0, lng: 10 }
      expect(bearing(a, b)).toBeCloseTo(90, 0)
    })

    it('calculates south bearing', () => {
      const a = { lat: 10, lng: 0 }
      const b = { lat: 0, lng: 0 }
      expect(bearing(a, b)).toBeCloseTo(180, 0)
    })

    it('calculates west bearing', () => {
      const a = { lat: 0, lng: 10 }
      const b = { lat: 0, lng: 0 }
      expect(bearing(a, b)).toBeCloseTo(270, 0)
    })
  })

  describe('angleDiff', () => {
    it('returns 0 for same angles', () => {
      expect(angleDiff(90, 90)).toBe(0)
    })

    it('handles small differences', () => {
      expect(angleDiff(90, 95)).toBe(-5)
      expect(angleDiff(95, 90)).toBe(5)
    })

    it('handles wrap-around at 360 (a-b, positive = clockwise)', () => {
      // angleDiff(350, 10) = ((350-10+540)%360)-180 = (880%360)-180 = 160-180 = -20
      expect(angleDiff(350, 10)).toBe(-20)
      // angleDiff(10, 350) = ((10-350+540)%360)-180 = (200%360)-180 = 200-180 = 20
      expect(angleDiff(10, 350)).toBe(20)
    })

    it('handles 180 boundary', () => {
      // angleDiff(170, -170) = ((170-(-170)+540)%360)-180 = (880%360)-180 = 160-180 = -20
      expect(angleDiff(170, -170)).toBe(-20)
      // angleDiff(-170, 170) = ((-170-170+540)%360)-180 = (200%360)-180 = 20
      expect(angleDiff(-170, 170)).toBe(20)
    })
  })

  describe('formatDistance', () => {
    it('formats meters', () => {
      expect(formatDistance(500, 'metric')).toBe('500 m')
      expect(formatDistance(1500, 'metric')).toBe('1.5 km')
    })

    it('formats feet/miles (imperial) - rounds to miles for >= 0.1 mi', () => {
      // 1000m = 0.62 mi -> shows as 0.6 mi
      expect(formatDistance(1000, 'imperial')).toBe('0.6 mi')
      // 5000m = 3.106 mi -> 3.1 mi
      expect(formatDistance(5000, 'imperial')).toBe('3.1 mi')
      // 100m = 328 ft -> shows as 328 ft
      expect(formatDistance(100, 'imperial')).toBe('328 ft')
    })

    it('handles 0', () => {
      expect(formatDistance(0, 'metric')).toBe('0 m')
      expect(formatDistance(0, 'imperial')).toBe('1 ft') // minimum 1 ft
    })
  })

  describe('formatDuration', () => {
    it('formats minutes', () => {
      expect(formatDuration(5)).toBe('5 min')
      expect(formatDuration(45)).toBe('45 min')
    })

    it('formats hours and minutes', () => {
      expect(formatDuration(90)).toBe('1 h 30 min')
      expect(formatDuration(150)).toBe('2 h 30 min')
    })

    it('handles 0', () => {
      expect(formatDuration(0)).toBe('0 min')
    })
  })

  describe('formatClock', () => {
    it('formats time in 24h (no zero-pad)', () => {
      const date = new Date('2024-06-15T06:30:00Z')
      expect(formatClock(date.toISOString(), 'UTC', false)).toBe('6:30')
    })

    it('formats time in 12h with UTC suffix', () => {
      const date = new Date('2024-06-15T06:30:00Z')
      expect(formatClock(date.toISOString(), 'UTC', true)).toBe('6:30 AM UTC')
    })

    it('handles PM with UTC suffix', () => {
      const date = new Date('2024-06-15T18:30:00Z')
      expect(formatClock(date.toISOString(), 'UTC', true)).toBe('6:30 PM UTC')
    })

    it('handles midnight with UTC suffix', () => {
      const date = new Date('2024-06-15T00:00:00Z')
      expect(formatClock(date.toISOString(), 'UTC', true)).toBe('12:00 AM UTC')
    })

    it('handles noon with UTC suffix', () => {
      const date = new Date('2024-06-15T12:00:00Z')
      expect(formatClock(date.toISOString(), 'UTC', true)).toBe('12:00 PM UTC')
    })
  })

  describe('formatSpeed', () => {
    it('formats km/h (metric) - rounds to nearest integer', () => {
      expect(formatSpeed(10, 'metric')).toBe('10 km/h')
      expect(formatSpeed(3.6, 'metric')).toBe('4 km/h')
    })

    it('formats mph (imperial) - rounds to nearest integer', () => {
      // 10 km/h = 6.21 mph -> 6 mph
      expect(formatSpeed(10, 'imperial')).toBe('6 mph')
      // 16.09 km/h = 10 mph
      expect(formatSpeed(16.09, 'imperial')).toBe('10 mph')
    })
  })

  describe('localDateISO', () => {
    it('returns ISO date string in UTC', () => {
      const date = new Date('2024-06-15T06:30:00Z')
      expect(localDateISO(date, 'UTC')).toBe('2024-06-15')
    })

    it('handles timezone offset', () => {
      const date = new Date('2024-06-15T23:30:00Z')
      // UTC-5 would be 2024-06-15 18:30
      expect(localDateISO(date, 'America/New_York')).toBe('2024-06-15')
    })
  })

  describe('todayISO', () => {
    it('returns today in ISO format', () => {
      const today = todayISO()
      expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })
  })

  describe('compass', () => {
    it('returns N for 0°', () => {
      expect(compass(0)).toBe('N')
    })

    it('returns E for 90°', () => {
      expect(compass(90)).toBe('E')
    })

    it('returns S for 180°', () => {
      expect(compass(180)).toBe('S')
    })

    it('returns W for 270°', () => {
      expect(compass(270)).toBe('W')
    })

    it('returns NE for 45°', () => {
      expect(compass(45)).toBe('NE')
    })

    it('handles wrap', () => {
      expect(compass(360)).toBe('N')
      expect(compass(-90)).toBe('W')
    })
  })
})