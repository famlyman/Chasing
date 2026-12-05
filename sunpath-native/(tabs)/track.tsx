/** Track tab - GPS recording, stats, GPX export, point preview */

import React, { useEffect, useState } from 'react'
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useStore } from '@/store'
import { Colors } from '@/components/ui/Colors'
import { Card, CardTitle, CardRow, Button, Badge } from '@/components/ui'
import { formatDistance, formatDuration, formatSpeed, formatElevation } from '@/components/utils/format'
import { TrackPoint } from '@sunpath/core'
import { buildGpx } from '@sunpath/core'
import * as Sharing from 'expo-sharing'

export default function TrackScreen() {
  const {
    track,
    tracking,
    myPosition,
    accuracy,
    speed,
    elevation,
    startTracking,
    stopTracking,
    clearTrack,
    exportGpx,
    location,
  } = useStore()

  const [elapsed, setElapsed] = useState(0)
  const [selectedPoint, setSelectedPoint] = useState<TrackPoint | null>(null)
  const [showPointDetail, setShowPointDetail] = useState(false)

  // Update elapsed time when tracking
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>
    if (tracking) {
      interval = setInterval(() => {
        setElapsed((e) => e + 1)
      }, 1000)
    } else {
      setElapsed(0)
    }
    return () => clearInterval(interval)
  }, [tracking])

  const handleStartTracking = async () => {
    if (!location) {
      Alert.alert('No Location', 'Set your origin in the Plan tab first')
      return
    }
    await startTracking()
  }

  const handleStopTracking = () => {
    stopTracking()
  }

  const handleClearTrack = () => {
    Alert.alert(
      'Clear Track?',
      'This will delete all recorded GPS points. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: clearTrack },
      ]
    )
  }

  const handleExportGpx = async () => {
    if (track.length < 2) {
      Alert.alert('No Track', 'Record a track first')
      return
    }
    try {
      const gpx = buildGpx({ name: 'Sunpath Track', track, pins: [] })

      // Use expo-sharing to share the GPX file
      const uri = `data:application/gpx+xml;charset=utf-8,${encodeURIComponent(gpx)}`
      await Sharing.shareAsync(uri)
    } catch (error) {
      Alert.alert('Export Failed', 'Could not export GPX file')
    }
  }

  const handlePointPress = (point: TrackPoint) => {
    setSelectedPoint(point)
    setShowPointDetail(true)
  }

  const stats = calculateStats(track)

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Tracking Status Card */}
        <Card style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <View style={[
              styles.statusIndicator,
              tracking && styles.statusIndicatorActive,
            ]} />
            <Text style={[
              styles.statusText,
              tracking && styles.statusTextActive,
            ]}>
              {tracking ? 'Recording' : 'Ready'}
            </Text>
            {tracking && (
              <Text style={styles.elapsedTime}>
                {formatElapsed(elapsed)}
              </Text>
            )}
          </View>

          {/* Main Controls */}
          <View style={styles.mainControls}>
            {tracking ? (
              <Button
                onPress={handleStopTracking}
                variant="danger"
                style={styles.mainButton}
              >
                <Ionicons name="pause-outline" size={22} color="#fff" />
                <Text style={styles.mainButtonText}>Stop Recording</Text>
              </Button>
            ) : track.length > 0 ? (
              <View style={styles.buttonRow}>
                <Button
                  onPress={handleStartTracking}
                  style={[styles.mainButton, styles.mainButtonSecondary] as any}
                >
                  <Ionicons name="play-outline" size={22} color={Colors.accent} />
                  <Text style={[styles.mainButtonText, { color: Colors.accent }]}>Resume</Text>
                </Button>
                <Button
                  onPress={handleClearTrack}
                  variant="danger"
                  style={styles.mainButtonSecondary as any}
                >
                  <Ionicons name="trash-outline" size={22} color={Colors.danger} />
                  <Text style={styles.mainButtonText}>Clear</Text>
                </Button>
              </View>
            ) : (
              <Button
                onPress={handleStartTracking}
                style={styles.mainButton}
              >
                <Ionicons name="play-outline" size={22} color="#fff" />
                <Text style={styles.mainButtonText}>Start Recording</Text>
              </Button>
            )}
          </View>

          {/* Live Stats when tracking */}
          {tracking && myPosition && (
            <View style={styles.liveStats}>
              <CardRow label="Position" value={`${myPosition.lat.toFixed(6)}, ${myPosition.lng.toFixed(6)}`} />
              {accuracy != null && <CardRow label="Accuracy" value={`${Math.round(accuracy)} m`} />}
              {speed != null && <CardRow label="Speed" value={formatSpeed(speed)} />}
              {elevation != null && <CardRow label="Elevation" value={formatElevation(elevation)} />}
            </View>
          )}
        </Card>

        {/* Trip Stats */}
        {track.length > 0 && (
          <Card style={styles.statsCard}>
            <CardTitle>Trip Statistics</CardTitle>
            <View style={styles.statsGrid}>
              <StatItem
                icon="location-outline"
                label="Distance"
                value={formatDistance(stats.distance)}
                color={Colors.blue}
              />
              <StatItem
                icon="time-outline"
                label="Duration"
                value={formatDuration(stats.duration)}
                color={Colors.green}
              />
              <StatItem
                icon="speedometer-outline"
                label="Avg Speed"
                value={stats.avgSpeed ? formatSpeed(stats.avgSpeed) : '—'}
                color={Colors.orange}
              />
              <StatItem
                icon="trending-up-outline"
                label="Max Speed"
                value={stats.maxSpeed ? formatSpeed(stats.maxSpeed) : '—'}
                color={Colors.red}
              />
              <StatItem
                icon="arrow-up-outline"
                label="Elevation Gain"
                value={stats.elevationGain ? formatElevation(stats.elevationGain) : '—'}
                color={Colors.purple}
              />
              <StatItem
                icon="arrow-down-outline"
                label="Elevation Loss"
                value={stats.elevationLoss ? formatElevation(stats.elevationLoss) : '—'}
                color={Colors.teal}
              />
            </View>

            {/* Export Button */}
            <Button
              onPress={handleExportGpx}
              style={styles.exportButton}
            >
              <Ionicons name="download-outline" size={20} color="#fff" />
              <Text style={styles.exportButtonText}>Export GPX</Text>
            </Button>
          </Card>
        )}

        {/* Track Points List */}
        {track.length > 0 && (
          <Card style={styles.pointsCard}>
            <View style={styles.pointsHeader}>
              <CardTitle>Track Points ({track.length})</CardTitle>
              <TouchableOpacity
                style={styles.clearTrackButton}
                onPress={handleClearTrack}
              >
                <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                <Text style={styles.clearTrackText}>Clear</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.pointsList}>
              {track.slice().reverse().map((point, reverseIndex) => (
                <TouchableOpacity
                  key={point.t}
                  style={styles.pointRow}
                  onPress={() => handlePointPress(point)}
                >
                  <View style={styles.pointTime}>
                    <Text style={styles.pointTimeText}>
                      {formatTime(new Date(point.t))}
                    </Text>
                    <Text style={styles.pointTimeSub}>
                      #{track.length - reverseIndex}
                    </Text>
                  </View>
                  <View style={styles.pointCoords}>
                    <Text style={styles.pointCoordText}>
                      {point.lat.toFixed(5)}, {point.lng.toFixed(5)}
                    </Text>
                    {point.ele != null && (
                      <Text style={styles.pointElevation}>
                        {formatElevation(point.ele)}
                      </Text>
                    )}
                  </View>
                  <View style={styles.pointStats}>
                    {point.speed != null && (
                      <Text style={styles.pointSpeed}>
                        {formatSpeed(point.speed)}
                      </Text>
                    )}
                    {point.acc != null && (
                      <Text style={styles.pointAccuracy}>
                        ±{Math.round(point.acc)}m
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </Card>
        )}

        {track.length === 0 && !tracking && (
          <View style={styles.emptyState}>
            <Ionicons name="location-outline" size={48} color={Colors.muted} />
            <Text style={styles.emptyText}>No track recorded</Text>
            <Text style={styles.emptySubtext}>
              Start recording to capture your GPS path
            </Text>
            <Button onPress={handleStartTracking} style={styles.emptyButton} disabled={!location}>
              <Ionicons name="play-outline" size={20} color="#fff" />
              <Text style={styles.emptyButtonText}>Start Recording</Text>
            </Button>
          </View>
        )}
      </ScrollView>

      {/* Point Detail Modal */}
      {showPointDetail && selectedPoint && (
        <PointDetailModal
          point={selectedPoint}
          index={track.findIndex(p => p.t === selectedPoint!.t)}
          total={track.length}
          onClose={() => setShowPointDetail(false)}
        />
      )}
    </SafeAreaView>
  )
}

function StatItem({ icon, label, value, color }: { icon: string; label: string; value: string; color: string }) {
  return (
    <View style={styles.statItem}>
      <View style={[styles.statIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon as any} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  )
}

function PointDetailModal({
  point,
  index,
  total,
  onClose,
}: {
  point: TrackPoint
  index: number
  total: number
  onClose: () => void
}) {
  return (
    <View style={styles.modalOverlay}>
      <View style={styles.modalContent}>
        <View style={styles.modalHandle} />
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Track Point #{index + 1} of {total}</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color={Colors.muted} />
          </TouchableOpacity>
        </View>
        <View style={styles.modalBody}>
          <CardRow label="Time" value={formatTime(new Date(point.t))} />
          <CardRow label="Coordinates" value={`${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`} />
          {point.ele != null && <CardRow label="Elevation" value={formatElevation(point.ele)} />}
          {point.speed != null && <CardRow label="Speed" value={formatSpeed(point.speed)} />}
          {point.acc != null && <CardRow label="Accuracy" value={`±${Math.round(point.acc)} m`} />}
          {point.heading != null && <CardRow label="Heading" value={`${Math.round(point.heading)}°`} />}
        </View>
      </View>
    </View>
  )
}

function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return `${m}:${s.toString().padStart(2, '0')}`
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function calculateStats(track: TrackPoint[]) {
  if (track.length < 2) return { distance: 0, duration: 0, avgSpeed: 0, maxSpeed: 0, elevationGain: 0, elevationLoss: 0 }

  let distance = 0
  let elevationGain = 0
  let elevationLoss = 0
  let maxSpeed = 0
  let speedSum = 0
  let speedCount = 0

  for (let i = 1; i < track.length; i++) {
    const prev = track[i - 1]
    const curr = track[i]

    // Distance
    const R = 6371000
    const dLat = ((curr.lat - prev.lat) * Math.PI) / 180
    const dLng = ((curr.lng - prev.lng) * Math.PI) / 180
    const a = Math.sin(dLat / 2) ** 2 + Math.cos((prev.lat * Math.PI) / 180) * Math.cos((curr.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    distance += R * c

    // Elevation
    if (prev.ele != null && curr.ele != null) {
      const diff = curr.ele - prev.ele
      if (diff > 0) elevationGain += diff
      else elevationLoss += Math.abs(diff)
    }

    // Speed
    if (curr.speed != null) {
      maxSpeed = Math.max(maxSpeed, curr.speed)
      speedSum += curr.speed
      speedCount++
    }
  }

  const duration = (track[track.length - 1].t - track[0].t) / 1000
  const avgSpeed = speedCount > 0 ? speedSum / speedCount : 0

  return { distance, duration, avgSpeed, maxSpeed, elevationGain, elevationLoss }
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
  statusCard: {
    padding: 16,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.muted,
  },
  statusIndicatorActive: {
    backgroundColor: Colors.danger,
    shadowColor: Colors.danger,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 3,
  },
  statusText: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text2,
  },
  statusTextActive: {
    color: Colors.danger,
  },
  elapsedTime: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.text,
    fontFamily: 'monospace',
    marginLeft: 'auto',
  },
  mainControls: {
    marginBottom: 16,
  },
  mainButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 14,
  },
  mainButtonSecondary: {
    flex: 1,
    paddingVertical: 14,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  mainButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  liveStats: {
    gap: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  statsCard: {
    padding: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  statItem: {
    flex: 1,
    minWidth: '45%',
    alignItems: 'center',
    padding: 14,
    backgroundColor: Colors.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  exportButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  pointsCard: {
    padding: 16,
  },
  pointsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  clearTrackButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.danger + '10',
    borderWidth: 1,
    borderColor: Colors.danger + '40',
  },
  clearTrackText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.danger,
  },
  pointsList: {
    gap: 8,
    maxHeight: 300,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    backgroundColor: Colors.bg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pointTime: {
    width: 70,
    alignItems: 'flex-end',
  },
  pointTimeText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
    fontFamily: 'monospace',
  },
  pointTimeSub: {
    fontSize: 11,
    color: Colors.muted,
    fontFamily: 'monospace',
  },
  pointCoords: {
    flex: 1,
  },
  pointCoordText: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.text,
    fontFamily: 'monospace',
  },
  pointElevation: {
    fontSize: 11,
    color: Colors.text2,
    marginTop: 2,
  },
  pointStats: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  pointSpeed: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.blue,
    fontFamily: 'monospace',
  },
  pointAccuracy: {
    fontSize: 11,
    color: Colors.muted,
    fontFamily: 'monospace',
  },
  emptyState: {
    alignItems: 'center',
    padding: 48,
    gap: 16,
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
  emptyButton: {
    marginTop: 8,
  },
  emptyButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
    zIndex: 1000,
  },
  modalContent: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },
  modalBody: {
    gap: 8,
  },
})