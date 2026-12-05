/** SunTimeline component - Visual day phase timeline */

import React from 'react'
import { View, Text, StyleSheet, Dimensions } from 'react-native'
import { Colors } from '@/components/ui/Colors'

const { width: SCREEN_WIDTH } = Dimensions.get('window')
const TIMELINE_WIDTH = SCREEN_WIDTH - 48 // padding 24 each side

interface Phase {
  label: string
  start: number // minutes from midnight
  end: number
  color: string
}

interface SunTimelineProps {
  sunrise: number | null
  sunset: number | null
  civilDawn: number | null
  civilDusk: number | null
  nauticalDawn: number | null
  nauticalDusk: number | null
  astronomicalDawn: number | null
  astronomicalDusk: number | null
  date: Date
  event: 'sunrise' | 'sunset'
}

const PHASE_CONFIG: Array<{
  key: keyof SunTimelineProps
  label: string
  color: string
  show?: boolean
}> = [
  { key: 'astronomicalDawn', label: 'Astro Dawn', color: '#4a3a7a', show: true },
  { key: 'nauticalDawn', label: 'Nautical Dawn', color: '#3a5a8c', show: true },
  { key: 'civilDawn', label: 'Civil Dawn', color: '#4c8dff', show: true },
  { key: 'sunrise', label: 'Sunrise', color: '#ffb44d', show: true },
  { key: 'sunset', label: 'Sunset', color: '#ff6b3d', show: true },
  { key: 'civilDusk', label: 'Civil Dusk', color: '#4c8dff', show: true },
  { key: 'nauticalDusk', label: 'Nautical Dusk', color: '#3a5a8c', show: true },
  { key: 'astronomicalDusk', label: 'Astro Dusk', color: '#4a3a7a', show: true },
]

function timeToMinutes(timestamp: number | null): number | null {
  if (!timestamp) return null
  const date = new Date(timestamp)
  return date.getHours() * 60 + date.getMinutes()
}

function minutesToX(minutes: number, startMin: number, endMin: number): number {
  const totalMinutes = endMin - startMin
  if (totalMinutes <= 0) return 0
  return ((minutes - startMin) / totalMinutes) * TIMELINE_WIDTH
}

export function SunTimeline({
  sunrise,
  sunset,
  civilDawn,
  civilDusk,
  nauticalDawn,
  nauticalDusk,
  astronomicalDawn,
  astronomicalDusk,
  date,
  event,
}: SunTimelineProps) {
  const phases: Phase[] = []

  const times: Record<keyof SunTimelineProps, number | null> = {
    sunrise,
    sunset,
    civilDawn,
    civilDusk,
    nauticalDawn,
    nauticalDusk,
    astronomicalDawn,
    astronomicalDusk,
    date: null,
    event: null,
  }

  PHASE_CONFIG.forEach((config) => {
    const time = times[config.key]
    if (time != null) {
      const minutes = timeToMinutes(time)
      if (minutes != null) {
        phases.push({
          label: config.label,
          start: minutes,
          end: minutes,
          color: config.color,
        })
      }
    }
  })

  // Sort by time
  phases.sort((a, b) => a.start - b.start)

  // Determine visible range (civil dawn to civil dusk, or full day)
  let startMin = 0
  let endMin = 24 * 60

  if (civilDawn && civilDusk) {
    startMin = Math.max(0, timeToMinutes(civilDawn)! - 60)
    endMin = Math.min(24 * 60, timeToMinutes(civilDusk)! + 60)
  } else if (sunrise && sunset) {
    startMin = Math.max(0, timeToMinutes(sunrise)! - 90)
    endMin = Math.min(24 * 60, timeToMinutes(sunset)! + 90)
  }

  // Current time marker
  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const showNow = nowMin >= startMin && nowMin <= endMin

  // Event marker
  const eventTime = event === 'sunrise' ? sunrise : sunset
  const eventMin = eventTime ? timeToMinutes(eventTime) : null

  // Build segments for the timeline bar
  const segments: Array<{ color: string; width: number; label?: string }> = []
  const phaseTimes = [
    { key: 'astronomicalDawn', label: 'Night', color: '#1a1a3a' },
    { key: 'astronomicalDawn', label: 'Astro Twilight', color: '#4a3a7a' },
    { key: 'nauticalDawn', label: 'Nautical Twilight', color: '#3a5a8c' },
    { key: 'civilDawn', label: 'Civil Twilight', color: '#4c8dff' },
    { key: 'sunrise', label: 'Day', color: '#fff8e7' },
    { key: 'sunset', label: 'Civil Twilight', color: '#4c8dff' },
    { key: 'civilDusk', label: 'Nautical Twilight', color: '#3a5a8c' },
    { key: 'nauticalDusk', label: 'Astro Twilight', color: '#4a3a7a' },
    { key: 'astronomicalDusk', label: 'Night', color: '#1a1a3a' },
  ]

  const validTimes: Array<{ time: number; label: string; color: string }> = []
  phaseTimes.forEach((pt, i) => {
    const time = times[pt.key as keyof typeof times]
    if (time != null) {
      validTimes.push({ time: timeToMinutes(time)!, label: pt.label, color: pt.color })
    }
  })

  // Add day boundaries
  validTimes.unshift({ time: 0, label: 'Midnight', color: '#1a1a3a' })
  validTimes.push({ time: 24 * 60, label: 'Midnight', color: '#1a1a3a' })

  validTimes.sort((a, b) => a.time - b.time)

  for (let i = 0; i < validTimes.length - 1; i++) {
    const a = validTimes[i]
    const b = validTimes[i + 1]
    if (b.time > startMin && a.time < endMin) {
      const segStart = Math.max(a.time, startMin)
      const segEnd = Math.min(b.time, endMin)
      const width = ((segEnd - segStart) / (endMin - startMin)) * TIMELINE_WIDTH
      if (width > 0) {
        segments.push({ color: a.color, width })
      }
    }
  }

  return (
    <View style={styles.container}>
      {/* Timeline Bar */}
      <View style={styles.timelineWrapper}>
        <View style={styles.timelineBar}>
          {segments.map((seg, i) => (
            <View key={i} style={[styles.segment, { backgroundColor: seg.color, width: seg.width }]} />
          ))}

          {/* Current time indicator */}
          {showNow && (
            <View
              style={[
                styles.nowMarker,
                { left: minutesToX(nowMin, startMin, endMin) },
              ]}
            >
              <View style={styles.nowLine} />
              <View style={styles.nowDot} />
            </View>
          )}

          {/* Event marker */}
          {eventMin != null && eventMin >= startMin && eventMin <= endMin && (
            <View
              style={[
                styles.eventMarker,
                { left: minutesToX(eventMin, startMin, endMin) },
              ]}
            >
              <View style={[
                styles.eventTriangle,
                { borderBottomColor: event === 'sunrise' ? Colors.sunrise : Colors.sunset },
              ]} />
              <View style={[
                styles.eventDot,
                { backgroundColor: event === 'sunrise' ? Colors.sunrise : Colors.sunset },
              ]} />
            </View>
          )}
        </View>

        {/* Time labels */}
        <View style={styles.timeLabels}>
          <Text style={styles.timeLabel}>{formatTime(startMin)}</Text>
          {eventMin != null && eventMin > startMin && eventMin < endMin && (
            <Text style={[
              styles.timeLabel,
              styles.timeLabelEvent,
              { color: event === 'sunrise' ? Colors.sunrise : Colors.sunset },
            ]}>
              {formatTime(eventMin)}
            </Text>
          )}
          <Text style={styles.timeLabel}>{formatTime(endMin)}</Text>
        </View>
      </View>

      {/* Phase Legend */}
      <View style={styles.legend}>
        {validTimes.slice(1, -1).map((vt, i) => {
          if (vt.time < startMin || vt.time > endMin) return null
          return (
            <View key={i} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: vt.color }]} />
              <Text style={styles.legendLabel}>{vt.label}</Text>
              <Text style={styles.legendTime}>{formatTime(vt.time)}</Text>
            </View>
          )
        })}
      </View>
    </View>
  )
}

function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const hour = h % 12 || 12
  const ampm = h < 12 ? 'AM' : 'PM'
  return `${hour}:${m.toString().padStart(2, '0')} ${ampm}`
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  timelineWrapper: {
    gap: 4,
  },
  timelineBar: {
    height: 20,
    borderRadius: 10,
    overflow: 'hidden',
    flexDirection: 'row',
    position: 'relative',
  },
  segment: {
    height: '100%',
  },
  nowMarker: {
    position: 'absolute',
    top: -4,
    bottom: -4,
    width: 2,
    alignItems: 'center',
    zIndex: 10,
  },
  nowLine: {
    position: 'absolute',
    top: -4,
    bottom: 24,
    width: 2,
    backgroundColor: Colors.text,
    opacity: 0.5,
  },
  nowDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.text,
    borderWidth: 2,
    borderColor: Colors.bg,
    position: 'absolute',
    bottom: 0,
  },
  eventMarker: {
    position: 'absolute',
    top: -8,
    bottom: -8,
    width: 2,
    alignItems: 'center',
    zIndex: 10,
  },
  eventTriangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    position: 'absolute',
    top: -8,
  },
  eventDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.bg,
    position: 'absolute',
    bottom: -2,
  },
  timeLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  timeLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.muted,
    fontFamily: 'monospace',
  },
  timeLabelEvent: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: Colors.bg,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.text2,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  legendTime: {
    fontSize: 10,
    fontWeight: '500',
    color: Colors.muted,
    fontFamily: 'monospace',
  },
})