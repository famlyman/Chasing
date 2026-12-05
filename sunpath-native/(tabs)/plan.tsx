/** Plan tab - Map, routing, leave-by calculator, navigation */

import React, { useEffect, useState, useCallback } from 'react'
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Platform,
  Keyboard,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { MapView } from '@/components/MapView'
import { useStore } from '@/store'
import { Colors } from '@/components/ui/Colors'
import { Card, CardTitle, CardRow, Button, Badge, Slider, SegmentedControl } from '@/components/ui'
import { formatDistance, formatDuration, formatTime } from '@/components/utils/format'
import { LatLng, RouteData, NavState, TravelMode, Pin, RoutingProvider } from '@sunpath/core'

const TRAVEL_MODES: TravelMode[] = ['drive', 'bike', 'walk', 'hike']
const MODE_LABELS: Record<TravelMode, string> = {
  drive: 'Drive',
  bike: 'Bike',
  walk: 'Walk',
  hike: 'Hike',
}
const MODE_ICONS: Record<TravelMode, string> = {
  drive: 'car-outline',
  bike: 'bicycle-outline',
  walk: 'walk-outline',
  hike: 'footprints-outline',
}

export default function PlanScreen() {
  const {
    location,
    pins,
    selectedPinId,
    date,
    event,
    travelMode,
    setTravelMode,
    routingProvider,
    setRoutingProvider,
    route,
    routing: routingState,
    navigation,
    setNavigation,
    darkTiles,
    setDarkTiles,
    follow,
    setFollow,
    addMode,
    setAddMode,
    fitSignal,
    setFitSignal,
    flyTo,
    setFlyTo,
    myPosition,
    accuracy,
    sunData,
    moonEvents,
    preferences,
    setLocation,
    addPin,
    removePin,
    reorderPins,
    updatePin,
    fetchRoute,
    startNavigation,
    stopNavigation,
    startLocationTracking,
    stopLocationTracking,
  } = useStore()

  const [leaveByTime, setLeaveByTime] = useState<Date | null>(null)
  const [leaveByLoading, setLeaveByLoading] = useState(false)
  const [showLeaveBy, setShowLeaveBy] = useState(false)
  const [bottomSheetHeight, setBottomSheetHeight] = useState(320)
  const [mapReady, setMapReady] = useState(false)

  // Start location tracking on mount
  useEffect(() => {
    startLocationTracking()
    return () => stopLocationTracking()
  }, [startLocationTracking, stopLocationTracking])

  // Auto-fit map when pins/location change
  useEffect(() => {
    if (pins.length > 0 || location) {
      setFitSignal((prev) => prev + 1)
    }
  }, [pins, location, setFitSignal])

  const handleMapClick = useCallback((point: LatLng) => {
    if (addMode) {
      const name = `Stop ${pins.length + 1}`
      addPin({ ...point, name, kind: 'viewpoint', id: Math.random().toString(36).slice(2), note: '' })
      setAddMode(false)
    }
  }, [addMode, pins.length, addPin, setAddMode])

  const handlePinSelect = useCallback((id: string) => {
    useStore.getState().setSelectedPinId(id)
    setBottomSheetHeight(400)
  }, [])

  const handlePinMove = useCallback((id: string, point: LatLng) => {
    updatePin(id, { lat: point.lat, lng: point.lng })
    setFitSignal((prev) => prev + 1)
  }, [updatePin, setFitSignal])

  const handleLeaveByPress = useCallback(async () => {
    if (!location || pins.length === 0) return
    setLeaveByLoading(true)
    try {
      const targetTimeStr = event === 'sunrise' ? sunData?.sunrise : sunData?.sunset
      if (!targetTimeStr) return
      const targetTime = new Date(targetTimeStr)
      const result = await fetchRoute(location, pins, travelMode, routingProvider, targetTime)
      if (result) {
        // Calculate leave-by time
        const leaveTime = new Date(targetTime.getTime() - result.duration * 1000)
        setLeaveByTime(leaveTime)
        setShowLeaveBy(true)
        setBottomSheetHeight(480)
      }
    } finally {
      setLeaveByLoading(false)
    }
  }, [location, pins, travelMode, routingProvider, event, sunData, fetchRoute])

  const handleStartNav = () => {
    if (!route) return
    startNavigation(route, travelMode)
    setFollow(true)
  }

  const handleStopNav = () => {
    stopNavigation()
    setFollow(false)
  }

  const handleReorder = (from: number, to: number) => {
    reorderPins(from, to)
  }

  const handlePinKindChange = (id: string, kind: Pin['kind']) => {
    updatePin(id, { kind } as Partial<Pin>)
  }

  const handlePinNameChange = (id: string, name: string) => {
    updatePin(id, { name })
  }

  const handleRemovePin = (id: string) => {
    removePin(id)
    if (selectedPinId === id) {
      useStore.getState().setSelectedPinId(null)
      setBottomSheetHeight(320)
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.mapContainer}>
        <MapView
          location={location}
          pins={pins}
          selectedPinId={selectedPinId}
          track={[]}
          myPosition={myPosition}
          accuracy={accuracy}
          sunData={sunData}
          moonEvents={moonEvents}
          event={event}
          darkTiles={darkTiles}
          addMode={addMode}
          route={route}
          navigation={navigation}
          follow={follow}
          onMapClick={handleMapClick}
          onPinSelect={handlePinSelect}
          onPinMove={handlePinMove}
          fitSignal={fitSignal}
          flyTo={flyTo}
        />

        {/* Top Controls */}
        <View style={styles.topControls}>
          {/* Location/Origin */}
          <Card style={styles.originCard}>
            <TouchableOpacity
              style={styles.originButton}
              onPress={() => {
                setAddMode(true)
                Keyboard.dismiss()
              }}
            >
              <Ionicons name="pin-outline" size={20} color={Colors.accent} />
              <View style={styles.originInfo}>
                <Text style={styles.originLabel}>Origin</Text>
                <Text style={styles.originValue}>
                  {location
                    ? `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`
                    : 'Tap to set'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.muted} />
            </TouchableOpacity>
          </Card>

          {/* Travel Mode */}
          <Card style={styles.modeCard}>
            <SegmentedControl
              options={TRAVEL_MODES.map(m => ({
                label: MODE_LABELS[m],
                icon: MODE_ICONS[m],
                value: m,
              }))}
              selectedValue={travelMode}
              onValueChange={(value) => setTravelMode(value as TravelMode)}
            />
          </Card>

          {/* Routing Provider */}
          <Card style={styles.providerCard}>
            <SegmentedControl
              options={[
                { label: 'Valhalla', value: 'valhalla' },
                { label: 'OSRM', value: 'osrm' },
              ]}
              selectedValue={routingProvider}
              onValueChange={(v) => setRoutingProvider(v as RoutingProvider)}
            />
          </Card>

          {/* Map Style Toggle */}
          <Card style={styles.styleCard}>
            <TouchableOpacity
              style={styles.styleButton}
              onPress={() => setDarkTiles(!darkTiles)}
            >
              <Ionicons
                name={darkTiles ? 'moon-outline' : 'sunny-outline'} as any
                size={20}
                color={Colors.text}
              />
              <Text style={styles.styleButtonText}>
                {darkTiles ? 'Dark' : 'Light'}
              </Text>
            </TouchableOpacity>
          </Card>

          {/* Follow Toggle */}
          {navigation.active && (
            <Card style={styles.followCard}>
              <TouchableOpacity
                style={[styles.followButton, follow && styles.followButtonActive]}
                onPress={() => setFollow(!follow)}
              >
                <Ionicons name="navigate-outline" size={20} color={follow ? Colors.accent : Colors.text} />
                <Text style={[
                  styles.followButtonText,
                  follow && { color: Colors.accent },
                ]}>
                  Follow
                </Text>
              </TouchableOpacity>
            </Card>
          )}
        </View>

        {/* Navigation Banner */}
        {navigation.active && (
          <View style={styles.navBanner}>
            <View style={styles.navBannerArrow}>
              <Ionicons
                name={(navigation.arrived ? 'checkmark' : getNavArrowName(navigation.step)) as any}
                size={20}
                color="#241705"
              />
            </View>
            <View style={styles.navBannerText}>
              <Text style={styles.navBannerInstruction}>
                {navigation.arrived
                  ? 'Arrived at your stop'
                  : `${formatDistance(navigation.distanceToStep, 'metric')} · ${navigation.step?.instruction || 'Continue'}`}
              </Text>
              <Text style={styles.navBannerMeta}>
                {formatDistance(navigation.remaining, 'metric')} left · {formatDuration(navigation.remainingMin)}
              </Text>
            </View>
            <TouchableOpacity style={styles.navBannerEnd} onPress={handleStopNav}>
              <Ionicons name="close" size={20} color={Colors.text2} />
            </TouchableOpacity>
          </View>
        )}

        {/* Add Mode Hint */}
        {addMode && (
          <View style={styles.addHint}>
            <View style={styles.addHintDot} />
            <Text style={styles.addHintText}>Tap the map to add a stop</Text>
            <TouchableOpacity onPress={() => setAddMode(false)} style={styles.addHintClose}>
              <Ionicons name="close" size={18} color={Colors.text2} />
            </TouchableOpacity>
          </View>
        )}

        {/* Loading Indicator */}
        {routingState.loading && (
          <View style={styles.loadingOverlay}>
            <View style={styles.loadingSpinner} />
            <Text style={styles.loadingText}>Calculating route...</Text>
          </View>
        )}
      </View>

      {/* Bottom Sheet */}
      <View style={[
        styles.bottomSheet,
        { height: bottomSheetHeight },
      ]}>
        <View style={styles.sheetHandle} />

        {selectedPinId && pins.find(p => p.id === selectedPinId) ? (
          <PinDetailSheet
            pin={pins.find(p => p.id === selectedPinId)!}
            onKindChange={handlePinKindChange}
            onNameChange={handlePinNameChange}
            onRemove={handleRemovePin}
            onClose={() => {
              useStore.getState().setSelectedPinId(null)
              setBottomSheetHeight(320)
            }}
          />
        ) : showLeaveBy && leaveByTime ? (
          <LeaveBySheet
            leaveTime={leaveByTime}
            event={event}
            targetTime={sunData ? new Date(event === 'sunrise' ? sunData.sunrise : sunData.sunset).getTime() : null}
            route={route}
            onClose={() => { setShowLeaveBy(false); setBottomSheetHeight(320) }}
            onStartNav={handleStartNav}
          />
        ) : (
          <PlanSummarySheet
            pins={pins}
            route={route}
            travelMode={travelMode}
            onLeaveByPress={handleLeaveByPress}
            onReorder={handleReorder}
            loading={leaveByLoading || routingState.loading}
            onAddStop={() => setAddMode(true)}
          />
        )}
      </View>
    </SafeAreaView>
  )
}

function PinDetailSheet({
  pin,
  onKindChange,
  onNameChange,
  onRemove,
  onClose,
}: {
  pin: any
  onKindChange: (id: string, kind: any) => void
  onNameChange: (id: string, name: string) => void
  onRemove: (id: string) => void
  onClose: () => void
}) {
  const KINDS = ['viewpoint', 'parking', 'trailhead', 'water', 'campsite', 'food', 'other'] as const
  const KIND_LABELS: Record<string, string> = {
    viewpoint: 'Viewpoint',
    parking: 'Parking',
    trailhead: 'Trailhead',
    water: 'Water',
    campsite: 'Campsite',
    food: 'Food',
    other: 'Other',
  }
  const KIND_COLORS: Record<string, string> = {
    viewpoint: '#ffb44d',
    parking: '#7fb0ff',
    trailhead: '#55d6a0',
    water: '#a9c8ff',
    campsite: '#ff8a3d',
    food: '#ff6b7a',
    other: '#cbb2ff',
  }

  return (
    <View style={styles.sheetContent}>
      <View style={styles.pinHeader}>
        <View style={[styles.pinColorDot, { backgroundColor: KIND_COLORS[pin.kind] }]} />
        <View style={styles.pinNameInput}>
          <Text style={styles.pinName}>{pin.name || 'Unnamed Stop'}</Text>
        </View>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Ionicons name="close" size={24} color={Colors.muted} />
        </TouchableOpacity>
      </View>

      <View style={styles.pinKindSelector}>
        {KINDS.map((kind) => (
          <TouchableOpacity
            key={kind}
            style={[
              styles.kindButton,
              pin.kind === kind && styles.kindButtonActive,
              { borderColor: KIND_COLORS[kind] },
            ]}
            onPress={() => onKindChange(pin.id, kind)}
          >
            <Text style={[
              styles.kindButtonText,
              pin.kind === kind && { color: KIND_COLORS[kind] },
            ]}>
              {KIND_LABELS[kind]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => { onRemove(pin.id); onClose() }}
      >
        <Ionicons name="trash-outline" size={18} color={Colors.danger} />
        <Text style={styles.deleteButtonText}>Remove Stop</Text>
      </TouchableOpacity>
    </View>
  )
}

function LeaveBySheet({
  leaveTime,
  event,
  targetTime,
  route,
  onClose,
  onStartNav,
}: {
  leaveTime: Date
  event: 'sunrise' | 'sunset'
  targetTime: number | null
  route: RouteData | null
  onClose: () => void
  onStartNav: () => void
}) {
  return (
    <View style={styles.sheetContent}>
      <View style={styles.leaveByHeader}>
        <View style={[
          styles.leaveByIcon,
          { backgroundColor: event === 'sunrise' ? Colors.sunrise + '20' : Colors.sunset + '20' },
        ]}>
          <Ionicons
            name={event === 'sunrise' ? 'sunny-outline' : 'sunny-outline'}
            size={24}
            color={event === 'sunrise' ? Colors.sunrise : Colors.sunset}
          />
        </View>
        <View style={styles.leaveByInfo}>
          <Text style={styles.leaveByLabel}>Leave by for {event}</Text>
          <Text style={styles.leaveByTime}>{formatTime(leaveTime)}</Text>
        </View>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Ionicons name="close" size={24} color={Colors.muted} />
        </TouchableOpacity>
      </View>

      {route && (
        <View style={styles.routeSummary}>
          <CardRow label="Distance" value={formatDistance(route.distance, 'metric')} />
          <CardRow label="Duration" value={formatDuration(route.duration / 60)} />
          <CardRow label="Arrival" value={targetTime ? formatTime(new Date(targetTime)) : '—'} />
        </View>
      )}

      <Button onPress={onStartNav} style={styles.startNavButton}>
        <Ionicons name="navigate-outline" size={20} color="#241705" />
        <Text style={styles.startNavButtonText}>Start Navigation</Text>
      </Button>
    </View>
  )
}

function PlanSummarySheet({
  pins,
  route,
  travelMode,
  onLeaveByPress,
  onReorder,
  loading,
  onAddStop,
}: {
  pins: any[]
  route: RouteData | null
  travelMode: string
  onLeaveByPress: () => void
  onReorder: (from: number, to: number) => void
  loading: boolean
  onAddStop: () => void
}) {
  return (
    <View style={styles.sheetContent}>
      <View style={styles.summaryHeader}>
        <Text style={styles.summaryTitle}>Trip Plan</Text>
        <TouchableOpacity onPress={onAddStop} style={styles.addStopButton}>
          <Ionicons name="add" size={18} color={Colors.accent} />
          <Text style={styles.addStopButtonText}>Add Stop</Text>
        </TouchableOpacity>
      </View>

      {pins.length === 0 ? (
        <View style={styles.emptyPins}>
          <Ionicons name="pin-outline" size={32} color={Colors.muted} />
          <Text style={styles.emptyPinsText}>No stops added yet</Text>
          <Text style={styles.emptyPinsSubtext}>Tap "Add Stop" or tap the map</Text>
        </View>
      ) : (
        <View style={styles.pinsList}>
          {pins.map((pin, index) => (
            <View key={pin.id} style={styles.pinRow}>
              <View style={[styles.pinNumber, { backgroundColor: getPinColor(pin.kind) }]}>
                <Text style={styles.pinNumberText}>{index + 1}</Text>
              </View>
              <View style={styles.pinInfo}>
                <Text style={styles.pinRowName}>{pin.name || `Stop ${index + 1}`}</Text>
                <Text style={styles.pinRowKind}>{getKindLabel(pin.kind)}</Text>
              </View>
              <TouchableOpacity
                style={styles.dragHandle}
                onPress={() => {}}
              >
                <Ionicons name="reorder-three-outline" size={20} color={Colors.muted} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {route && (
        <View style={styles.routeSummary}>
          <CardRow label="Total Distance" value={formatDistance(route.distance, 'metric')} />
          <CardRow label="Total Time" value={formatDuration(route.duration / 60)} />
          <CardRow label="Mode" value={MODE_LABELS[travelMode as TravelMode]} />
        </View>
      )}

      <Button
        onPress={onLeaveByPress}
        disabled={pins.length === 0 || loading}
        loading={loading}
        style={styles.leaveByButton}
      >
        <Ionicons name="time-outline" size={20} color="#241705" />
        <Text style={styles.leaveByButtonText}>Calculate Leave-By Time</Text>
      </Button>
    </View>
  )
}

const mapRef = { current: null as any }

function getPinColor(kind: string): string {
  const colors: Record<string, string> = {
    viewpoint: '#ffb44d',
    parking: '#7fb0ff',
    trailhead: '#55d6a0',
    water: '#a9c8ff',
    campsite: '#ff8a3d',
    food: '#ff6b7a',
    other: '#cbb2ff',
  }
  return colors[kind] || colors.viewpoint
}

function getKindLabel(kind: string): string {
  const labels: Record<string, string> = {
    viewpoint: 'Viewpoint',
    parking: 'Parking',
    trailhead: 'Trailhead',
    water: 'Water',
    campsite: 'Campsite',
    food: 'Food',
    other: 'Other',
  }
  return labels[kind] || 'Other'
}

function getNavArrowName(step: any): string {
  if (!step) return 'navigate'
  switch (step.icon) {
    case 'left': return 'arrow-back'
    case 'right': return 'arrow-forward'
    case 'uturn': return 'refresh'
    case 'roundabout': return 'repeat'
    case 'arrive': return 'checkmark'
    default: return 'arrow-forward'
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  topControls: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 12,
    left: 12,
    right: 12,
    zIndex: 10,
    gap: 8,
  },
  originCard: {
    padding: 0,
  },
  originButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  originInfo: {
    flex: 1,
  },
  originLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  originValue: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.text,
  },
  modeCard: {
    padding: 8,
  },
  providerCard: {
    padding: 8,
  },
  styleCard: {
    padding: 0,
  },
  styleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
  },
  styleButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  followCard: {
    padding: 0,
  },
  followButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
  },
  followButtonActive: {
    backgroundColor: Colors.accent + '15',
  },
  followButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  navBanner: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 90,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 180, 77, 0.4)',
    backgroundColor: 'rgba(10, 15, 26, 0.94)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  navBannerArrow: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navBannerText: { flex: 1 },
  navBannerInstruction: { fontSize: 13, fontWeight: '600', color: Colors.text },
  navBannerMeta: { fontSize: 11, color: Colors.muted },
  navBannerEnd: { padding: 4 },
  addHint: {
    position: 'absolute',
    top: 60,
    left: '50%',
    marginLeft: -140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(10, 15, 26, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 180, 77, 0.4)',
    zIndex: 100,
  },
  addHintDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.accent,
  },
  addHintText: {
    color: Colors.text2,
    fontSize: 12,
    fontWeight: '600',
  },
  addHintClose: { padding: 2 },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(10, 15, 26, 0.7)',
    zIndex: 50,
  },
  loadingSpinner: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: Colors.accent,
    borderTopColor: 'transparent',
    marginBottom: 12,
  },
  loadingText: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  bottomSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
    overflow: 'hidden',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  sheetContent: {
    padding: 16,
    gap: 16,
  },
  pinHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pinColorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  pinNameInput: { flex: 1 },
  pinName: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },
  closeButton: { padding: 4 },
  pinKindSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kindButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: Colors.bg,
  },
  kindButtonActive: {
    backgroundColor: Colors.accent + '15',
  },
  kindButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text2,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.danger + '40',
    backgroundColor: Colors.danger + '10',
  },
  deleteButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.danger,
  },
  leaveByHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  leaveByIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  leaveByInfo: { flex: 1 },
  leaveByLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  leaveByTime: {
    fontSize: 36,
    fontWeight: '700',
    color: Colors.text,
  },
  routeSummary: {
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  startNavButton: { marginTop: 8 },
  startNavButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },
  addStopButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.accent + '15',
    borderWidth: 1,
    borderColor: Colors.accent + '40',
  },
  addStopButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.accent,
  },
  emptyPins: {
    alignItems: 'center',
    padding: 32,
    gap: 8,
  },
  emptyPinsText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text2,
  },
  emptyPinsSubtext: {
    fontSize: 13,
    color: Colors.muted,
  },
  pinsList: {
    gap: 10,
    maxHeight: 200,
  },
  pinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    backgroundColor: Colors.bg,
    borderRadius: 10,
  },
  pinNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pinNumberText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#10131a',
  },
  pinInfo: { flex: 1 },
  pinRowName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  pinRowKind: {
    fontSize: 12,
    color: Colors.muted,
  },
  dragHandle: { padding: 4 },
  leaveByButton: { marginTop: 8 },
  leaveByButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
})