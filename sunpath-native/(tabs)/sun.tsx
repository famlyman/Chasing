/** Sun tab - Sunrise/sunset events, timeline, moon phases */

import React, { useEffect, useState } from 'react'
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Platform,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useStore } from '@/store'
import { Colors } from '@/components/ui/Colors'
import { SunTimeline } from '@/components/SunTimeline'
import { Card, CardTitle, CardRow, Badge, Button } from '@/components/ui'
import { format, addDays, startOfDay } from 'date-fns'

export default function SunScreen() {
  const {
    location,
    date,
    event,
    setEvent,
    setDate,
    sunData,
    moonEvents,
    loading: sunLoading,
    error: sunError,
    fetchSunData,
    preferences,
  } = useStore()

  const [selectedDate, setSelectedDate] = useState(date)

  useEffect(() => {
    if (location) {
      fetchSunData(location, date)
    }
  }, [location, date, fetchSunData])

  const handleDateChange = (newDate: Date) => {
    setSelectedDate(newDate)
    setDate(newDate)
  }

  const goToToday = () => {
    const today = startOfDay(new Date())
    setSelectedDate(today)
    setDate(today)
  }

  const eventIcons: Record<'sunrise' | 'sunset', string> = {
    sunrise: 'sunny-outline',
    sunset: 'sunny-outline',
  }

  const eventColors: Record<'sunrise' | 'sunset', string> = {
    sunrise: Colors.sunrise,
    sunset: Colors.sunset,
  }

  if (!location) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.emptyState}>
          <Ionicons name="location-outline" size={48} color={Colors.muted} />
          <Text style={styles.emptyText}>No location set</Text>
          <Text style={styles.emptySubtext}>
            Go to Plan tab to set your trip origin
          </Text>
        </View>
      </SafeAreaView>
    )
  }

  const eventTime = event === 'sunrise' ? sunData?.sunrise : sunData?.sunset
  const eventAzimuth = event === 'sunrise' ? sunData?.sunrise_azimuth : sunData?.sunset_azimuth
  const eventElevation = event === 'sunrise' ? sunData?.sunrise_elevation : sunData?.sunset_elevation

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Location & Date Header */}
        <View style={styles.header}>
          <View style={styles.locationRow}>
            <Ionicons name="pin-outline" size={20} color={Colors.accent} />
            <Text style={styles.locationText}>
              {`${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`}
            </Text>
          </View>
          <View style={styles.dateRow}>
            <TouchableOpacity onPress={goToToday} style={styles.todayButton}>
              <Ionicons name="calendar-outline" size={18} color={Colors.text2} />
              <Text style={styles.todayText}>Today</Text>
            </TouchableOpacity>
            <Text style={styles.dateText}>{format(selectedDate, 'EEEE, MMMM d, yyyy')}</Text>
            <TouchableOpacity onPress={() => handleDateChange(addDays(selectedDate, -1))} style={styles.navButton}>
              <Ionicons name="chevron-back" size={24} color={Colors.text2} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleDateChange(addDays(selectedDate, 1))} style={styles.navButton}>
              <Ionicons name="chevron-forward" size={24} color={Colors.text2} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Event Selector */}
        <View style={styles.eventSelector}>
          {(['sunrise', 'sunset'] as const).map((e) => (
            <TouchableOpacity
              key={e}
              style={[
                styles.eventButton,
                event === e && styles.eventButtonActive,
                { borderColor: eventColors[e] },
              ]}
              onPress={() => setEvent(e)}
            >
              <Ionicons name={eventIcons[e] as any} size={20} color={event === e ? eventColors[e] : Colors.text2} />
              <Text style={[
                styles.eventButtonText,
                event === e && { color: eventColors[e] },
              ]}>
                {e.charAt(0).toUpperCase() + e.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Main Event Card */}
        <Card style={styles.mainCard}>
          <View style={styles.mainEventRow}>
            <View style={styles.mainEventInfo}>
              <Text style={styles.mainEventLabel}>{event === 'sunrise' ? 'Sunrise' : 'Sunset'}</Text>
              <Text style={[
                styles.mainEventTime,
                { color: eventColors[event] },
              ]}>
                {sunLoading ? '—' : eventTime ? format(new Date(eventTime), 'h:mm a') : '—'}
              </Text>
              {eventAzimuth != null && (
                <Text style={styles.mainEventAzimuth}>
                  {eventAzimuth}° {event === 'sunrise' ? 'NE' : 'NW'}
                </Text>
              )}
            </View>
            <View style={[
              styles.mainEventCircle,
              { borderColor: eventColors[event] },
            ]}>
              <Ionicons
                name={eventIcons[event] as any}
                size={32}
                color={eventColors[event]}
              />
            </View>
          </View>
        </Card>

        {/* Sun Timeline */}
        {sunData && (
          <Card style={styles.timelineCard}>
            <CardTitle>Day Timeline</CardTitle>
            <SunTimeline
              sunrise={sunData.sunrise ? new Date(sunData.sunrise).getTime() : null}
              sunset={sunData.sunset ? new Date(sunData.sunset).getTime() : null}
              civilDawn={sunData.civil_dawn ? new Date(sunData.civil_dawn).getTime() : null}
              civilDusk={sunData.civil_dusk ? new Date(sunData.civil_dusk).getTime() : null}
              nauticalDawn={sunData.nautical_dawn ? new Date(sunData.nautical_dawn).getTime() : null}
              nauticalDusk={sunData.nautical_dusk ? new Date(sunData.nautical_dusk).getTime() : null}
              astronomicalDawn={sunData.astronomical_dawn ? new Date(sunData.astronomical_dawn).getTime() : null}
              astronomicalDusk={sunData.astronomical_dusk ? new Date(sunData.astronomical_dusk).getTime() : null}
              date={date}
              event={event}
            />
          </Card>
        )}

        {/* Details Grid */}
        {sunData && (
          <Card style={styles.detailsCard}>
            <CardTitle>Details</CardTitle>
            <View style={styles.detailsGrid}>
              <CardRow label="Civil Dawn" value={sunData.civil_dawn ? format(new Date(sunData.civil_dawn), 'h:mm a') : '—'} />
              <CardRow label="Sunrise" value={sunData.sunrise ? format(new Date(sunData.sunrise), 'h:mm a') : '—'} />
              <CardRow label="Solar Noon" value={sunData.solar_noon ? format(new Date(sunData.solar_noon), 'h:mm a') : '—'} />
              <CardRow label="Sunset" value={sunData.sunset ? format(new Date(sunData.sunset), 'h:mm a') : '—'} />
              <CardRow label="Civil Dusk" value={sunData.civil_dusk ? format(new Date(sunData.civil_dusk), 'h:mm a') : '—'} />
              <CardRow label="Day Length" value={sunData.day_length ? `${Math.floor(sunData.day_length / 3600)}h ${Math.floor((sunData.day_length % 3600) / 60)}m` : '—'} />
              <CardRow label="Golden Hour AM" value={sunData.golden_hour_am ? `${format(new Date(sunData.golden_hour_am.begin), 'h:mm a')} – ${format(new Date(sunData.golden_hour_am.end), 'h:mm a')}` : '—'} />
              <CardRow label="Golden Hour PM" value={sunData.golden_hour_pm ? `${format(new Date(sunData.golden_hour_pm.begin), 'h:mm a')} – ${format(new Date(sunData.golden_hour_pm.end), 'h:mm a')}` : '—'} />
            </View>
          </Card>
        )}

        {/* Moon Events */}
        {moonEvents.length > 0 && (
          <Card style={styles.moonCard}>
            <CardTitle>Moon</CardTitle>
            <View style={styles.moonList}>
              {moonEvents.map((m) => (
                <View key={m.key} style={styles.moonRow}>
                  <View style={[
                    styles.moonIcon,
                    { backgroundColor: m.color + '20', borderColor: m.color },
                  ]}>
                    <Ionicons name={(m.key === 'moonrise' ? 'moon-outline' : 'moon-outline') as any} size={20} color={m.color} />
                  </View>
                  <View style={styles.moonInfo}>
                    <Text style={styles.moonLabel}>{m.label}</Text>
                    <Text style={styles.moonTime}>
                      {m.time ? format(new Date(m.time), 'h:mm a') : '—'}
                      {m.azimuth != null && ` · ${m.azimuth}°`}
                    </Text>
                  </View>
                  {m.phase != null && (
                    <Badge color={m.color}>{Math.round(parseFloat(m.phase) * 100)}%</Badge>
                  )}
                </View>
              ))}
            </View>
          </Card>
        )}

        {sunError?.sun && (
          <View style={styles.error}>
            <Ionicons name="alert-circle-outline" as any size={20} color={Colors.danger} />
            <Text>{sunError.sun}</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
    gap: 16,
  },
  header: {
    gap: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  locationText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    flex: 1,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  todayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: Colors.card,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  todayText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.accent,
  },
  dateText: {
    fontSize: 15,
    fontWeight: '500',
    color: Colors.text2,
    flex: 1,
    textAlign: 'center',
  },
  navButton: {
    padding: 4,
  },
  eventSelector: {
    flexDirection: 'row',
    gap: 8,
  },
  eventButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 2,
    backgroundColor: Colors.card,
  },
  eventButtonActive: {
    backgroundColor: Colors.accent + '15',
  },
  eventButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  mainCard: {
    padding: 20,
  },
  mainEventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mainEventInfo: {
    flex: 1,
  },
  mainEventLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  mainEventTime: {
    fontSize: 48,
    fontWeight: '700',
    color: Colors.text,
    lineHeight: 52,
  },
  mainEventAzimuth: {
    fontSize: 14,
    color: Colors.text2,
    marginTop: 4,
  },
  mainEventCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timelineCard: {
    padding: 16,
  },
  detailsCard: {
    padding: 16,
  },
  detailsGrid: {
    gap: 12,
  },
  moonCard: {
    padding: 16,
  },
  moonList: {
    gap: 10,
  },
  moonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  moonIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  moonInfo: {
    flex: 1,
  },
  moonLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  moonTime: {
    fontSize: 12,
    color: Colors.text2,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: Colors.danger + '15',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.danger + '40',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    gap: 12,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text2,
  },
  emptySubtext: {
    fontSize: 14,
    color: Colors.muted,
    textAlign: 'center',
  },
})