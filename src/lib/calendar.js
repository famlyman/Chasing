/**
 * Generate iCalendar (.ics) export for a trip.
 * Includes the sun event with leave-by time as alarm.
 */

function pad2(n) {
  return String(n).padStart(2, '0')
}

function formatDateTime(date) {
  // UTC format for iCal: YYYYMMDDTHHMMSSZ
  return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
}

function formatDateOnly(date) {
  // YYYYMMDD
  return date.toISOString().split('T')[0].replace(/-/g, '')
}

function escapeText(text) {
  return String(text)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '')
}

/**
 * Build an .ics file content for a trip.
 */
export function buildIcs(trip, sunData, event, leaveMs, options = {}) {
  const now = new Date()
  const dtStamp = formatDateTime(now)
  const uid = `${trip.id || 'trip'}@chasingthesun.app`

  const eventInfo = sunData ? getEventData(sunData, event) : null
  const eventTime = eventInfo?.time ? new Date(eventInfo.time) : null
  const leaveTime = leaveMs ? new Date(leaveMs) : null

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Chasing the Sun//Chasing the Sun Trip//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(trip.name || 'Chasing the Sun trip')}`,
    'BEGIN:VTIMEZONE',
    'TZID:UTC',
    'X-LIC-LOCATION:UTC',
    'BEGIN:STANDARD',
    'TZOFFSETFROM:+0000',
    'TZOFFSETTO:+0000',
    'TZNAME:UTC',
    'DTSTART:19700101T000000Z',
    'END:STANDARD',
    'END:VTIMEZONE'
  ]

  // Main sun event
  if (eventTime) {
    const summary = `${eventInfo.label} at ${escapeText(trip.location?.label || 'viewing spot')}`
    const description = buildDescription(trip, eventInfo, leaveTime, options)

    lines.push('BEGIN:VEVENT')
    lines.push(`UID:${uid}-${event}`)
    lines.push(`DTSTAMP:${dtStamp}`)
    lines.push(`DTSTART:${formatDateTime(eventTime)}`)
    lines.push(`DTEND:${formatDateTime(new Date(eventTime.getTime() + 30 * 60 * 1000))}`) // 30 min duration
    lines.push(`SUMMARY:${escapeText(summary)}`)
    lines.push(`DESCRIPTION:${escapeText(description)}`)
    if (trip.location) {
      const geo = `geo:${trip.location.lat},${trip.location.lng}`
      lines.push(`LOCATION:${escapeText(trip.location.label || 'Viewing location')}`)
      lines.push(`X-APPLE-STRUCTURED-LOCATION:${escapeText(trip.location.label || 'Viewing location')}`)
      lines.push(`X-APPLE-MAPKIT-HANDLE:${geo}`)
    }
    lines.push('STATUS:CONFIRMED')
    lines.push('TRANSP:TRANSPARENT')

    // Alarm at leave-by time (or 30 min before if no leave time)
    if (leaveTime) {
      const trigger = new Date(leaveTime.getTime() - eventTime.getTime())
      const triggerMs = Math.abs(trigger.getTime())
      const triggerMins = Math.round(triggerMs / 60000)
      lines.push('BEGIN:VALARM')
      lines.push('ACTION:DISPLAY')
      lines.push(`DESCRIPTION:${escapeText(`Leave for ${eventInfo.label.toLowerCase()}`)}`)
      lines.push(`TRIGGER:-PT${triggerMins}M`)
      lines.push('END:VALARM')
    } else {
      // Default 30 min before
      lines.push('BEGIN:VALARM')
      lines.push('ACTION:DISPLAY')
      lines.push(`DESCRIPTION:${escapeText(`Leave for ${eventInfo.label.toLowerCase()}`)}`)
      lines.push('TRIGGER:-PT30M')
      lines.push('END:VALARM')
    }

    lines.push('END:VEVENT')
  }

  // Add pins as all-day events (optional)
  if (options.includePins && trip.pins?.length) {
    trip.pins.forEach((pin, i) => {
      const pinDate = trip.date ? new Date(trip.date + 'T00:00:00') : eventTime || new Date()
      lines.push('BEGIN:VEVENT')
      lines.push(`UID:${uid}-pin-${pin.id}`)
      lines.push(`DTSTAMP:${dtStamp}`)
      lines.push(`DTSTART;VALUE=DATE:${formatDateOnly(pinDate)}`)
      lines.push(`SUMMARY:${escapeText(`${pin.kind || 'Stop'}: ${pin.name || `Pin ${i + 1}`}`)}`)
      if (pin.note) {
        lines.push(`DESCRIPTION:${escapeText(pin.note)}`)
      }
      if (pin.lat && pin.lng) {
        lines.push(`LOCATION:${escapeText(`${pin.lat.toFixed(6)}, ${pin.lng.toFixed(6)}`)}`)
      }
      lines.push('STATUS:CONFIRMED')
      lines.push('TRANSP:TRANSPARENT')
      lines.push('END:VEVENT')
    })
  }

  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}

function getEventData(sunData, event) {
  const key = event === 'sunset' ? 'sunset' : 'sunrise'
  const time = sunData[key]
  const azimuth = sunData.solar_position?.[key === 'sunset' ? 'sunset_azimuth' : 'sunrise_azimuth']
  return {
    label: event === 'sunset' ? 'Sunset' : 'Sunrise',
    time,
    azimuth
  }
}

function buildDescription(trip, eventInfo, leaveTime, options) {
  const parts = []

  if (trip.location) {
    parts.push(`Location: ${trip.location.label || `${trip.location.lat.toFixed(4)}, ${trip.location.lng.toFixed(4)}`}`)
  }

  parts.push(`Event: ${eventInfo.label}`)
  if (eventInfo.time) {
    parts.push(`Time: ${new Date(eventInfo.time).toLocaleString()}`)
  }
  if (eventInfo.azimuth != null) {
    parts.push(`Azimuth: ${Math.round(eventInfo.azimuth)}°`)
  }

  if (leaveTime) {
    parts.push(`Leave by: ${leaveTime.toLocaleString()}`)
  }

  if (trip.pins?.length) {
    parts.push('')
    parts.push('Stops:')
    trip.pins.forEach((pin, i) => {
      parts.push(`  ${i + 1}. ${pin.name || 'Unnamed'} (${pin.kind || 'viewpoint'})`)
    })
  }

  if (trip.track?.length) {
    parts.push('')
    parts.push(`Recorded trail: ${trip.track.length} GPS points`)
  }

  parts.push('')
  parts.push('Created with Chasing the Sun (chasingthesun.app)')

  return parts.join('\n')
}

/**
 * Download .ics file for a trip.
 */
export function downloadIcs(trip, sunData, event, leaveMs, options = {}) {
  const content = buildIcs(trip, sunData, event, leaveMs, options)
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(trip.name || 'chasing-the-sun-trip').replace(/[^a-z0-9]/gi, '-')}.ics`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}