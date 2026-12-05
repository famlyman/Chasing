/** Stops tab - Pin list with reorder, edit, kind selection, distance display */

import React, { useState } from 'react'
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Keyboard,
  Platform,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useStore } from '@/store'
import { Colors } from '@/components/ui/Colors'
import { Card, CardTitle, CardRow, Button, Badge } from '@/components/ui'
import { formatDistance } from '@/components/utils/format'
import { Pin } from '@sunpath/core'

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
const KIND_ICONS: Record<string, string> = {
  viewpoint: 'camera-outline',
  parking: 'car-outline',
  trailhead: 'navigate-outline',
  water: 'water-outline',
  campsite: 'home-outline',
  food: 'restaurant-outline',
  other: 'ellipsis-horizontal-outline',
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

export default function StopsScreen() {
  const {
    pins,
    location,
    selectedPinId,
    route,
    travelMode,
    setSelectedPinId,
    removePin,
    reorderPins,
    updatePin,
    setLocation,
    addPin,
    clearTrip,
    fetchRoute,
  } = useStore()

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')

  const handleDragStart = (index: number) => {
    // Reordering handled by onReorder in PinList
  }

  const handleReorder = (from: number, to: number) => {
    reorderPins(from, to)
    fetchRoute()
  }

  const handleKindChange = (id: string, kind: Pin['kind']) => {
    updatePin(id, { kind })
    fetchRoute()
  }

  const handleNameSubmit = (id: string) => {
    if (editName.trim()) {
      updatePin(id, { name: editName.trim() })
    }
    setEditingId(null)
    setEditName('')
    Keyboard.dismiss()
  }

  const handleNameChange = (text: string) => {
    setEditName(text)
  }

  const handleStartEdit = (pin: Pin) => {
    setEditingId(pin.id)
    setEditName(pin.name || '')
  }

  const handleRemove = (id: string) => {
    removePin(id)
    if (selectedPinId === id) {
      setSelectedPinId(null)
    }
    fetchRoute()
  }

  const handleAddStop = () => {
    if (!location) return
    const newPin = {
      lat: location.lat + (Math.random() - 0.5) * 0.01,
      lng: location.lng + (Math.random() - 0.5) * 0.01,
      name: `Stop ${pins.length + 1}`,
      kind: 'viewpoint' as const,
      id: Math.random().toString(36).slice(2),
      note: '',
    }
    addPin(newPin)
    fetchRoute()
  }

  const handleClearAll = () => {
    clearTrip()
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Stops</Text>
          <Text style={styles.subtitle}>
            {pins.length} stop{pins.length !== 1 ? 's' : ''}
            {route && ` · ${formatDistance(route.distance, 'metric')} · ${formatDuration(route.duration / 60)}`}
          </Text>
        </View>

        {/* Add Stop Button */}
        <TouchableOpacity style={styles.addStopCard} onPress={handleAddStop} activeOpacity={0.8}>
          <View style={styles.addStopIcon}>
            <Ionicons name="add" size={24} color={Colors.accent} />
          </View>
          <View style={styles.addStopText}>
            <Text style={styles.addStopLabel}>Add Stop</Text>
            <Text style={styles.addStopHint}>
              {location ? 'Add a waypoint to your trip' : 'Set origin first in Plan tab'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.muted} />
        </TouchableOpacity>

        {/* Pins List */}
        {pins.length > 0 ? (
          <View style={styles.pinsList}>
            {pins.map((pin, index) => (
              <PinCard
                key={pin.id}
                pin={pin}
                index={index}
                isSelected={selectedPinId === pin.id}
                isEditing={editingId === pin.id}
                editName={editName}
                onPress={() => setSelectedPinId(pin.id)}
                onKindChange={handleKindChange}
                onStartEdit={handleStartEdit}
                onNameChange={handleNameChange}
                onNameSubmit={() => handleNameSubmit(pin.id)}
                onRemove={() => handleRemove(pin.id)}
                onReorder={handleReorder}
                distance={location ? calculateDistance(location, pin) : null}
              />
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="pin-outline" size={48} color={Colors.muted} />
            <Text style={styles.emptyText}>No stops yet</Text>
            <Text style={styles.emptySubtext}>
              Add stops to plan your sunrise/sunset trip
            </Text>
          </View>
        )}

        {/* Clear Trip Button */}
        {pins.length > 0 && (
          <TouchableOpacity style={styles.clearButton} onPress={handleClearAll}>
            <Ionicons name="trash-outline" size={18} color={Colors.danger} />
            <Text style={styles.clearButtonText}>Clear All Stops</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function PinCard({
  pin,
  index,
  isSelected,
  isEditing,
  editName,
  onPress,
  onKindChange,
  onStartEdit,
  onNameChange,
  onNameSubmit,
  onRemove,
  onReorder,
  distance,
}: {
  pin: Pin
  index: number
  isSelected: boolean
  isEditing: boolean
  editName: string
  onPress: () => void
  onKindChange: (id: string, kind: Pin['kind']) => void
  onStartEdit: (pin: Pin) => void
  onNameChange: (text: string) => void
  onNameSubmit: () => void
  onRemove: () => void
  onReorder: (from: number, to: number) => void
  distance: number | null
}) {
  const color = KIND_COLORS[pin.kind]
  const icon = KIND_ICONS[pin.kind]
  const label = KIND_LABELS[pin.kind]

  return (
    <TouchableOpacity
      style={[
        styles.pinCard,
        isSelected && styles.pinCardSelected,
      ]}
      onPress={onPress}
      activeOpacity={0.9}
    >
      <View style={styles.pinCardMain}>
        {/* Drag Handle */}
        <TouchableOpacity
          style={styles.dragHandle}
          onPress={() => {}}
          onLongPress={() => {}}
        >
          <Ionicons name="reorder-three-outline" size={22} color={Colors.muted} />
        </TouchableOpacity>

        {/* Number Badge */}
        <View style={[styles.numberBadge, { backgroundColor: color }]}>
          <Text style={styles.numberText}>{index + 1}</Text>
        </View>

        {/* Kind Icon */}
        <View style={[styles.kindIcon, { backgroundColor: color + '20', borderColor: color }]}>
          <Ionicons name={icon as any} size={20} color={color} />
        </View>

        {/* Name & Kind */}
        <View style={styles.nameSection}>
          {isEditing ? (
            <TextInput
              style={styles.nameInput}
              value={editName}
              onChangeText={onNameChange}
              onSubmitEditing={onNameSubmit}
              onBlur={onNameSubmit}
              autoFocus
              placeholder="Stop name"
              placeholderTextColor={Colors.muted}
            />
          ) : (
            <Text style={styles.nameText} numberOfLines={1}>
              {pin.name || `Stop ${index + 1}`}
            </Text>
          )}
          <View style={styles.kindRow}>
            <Badge color={color} style={styles.kindBadge}>{label}</Badge>
            {distance != null && (
              <Text style={styles.distanceText}>
                {formatDistance(distance, 'metric')} from origin
              </Text>
            )}
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionButton, isEditing && styles.actionButtonActive]}
            onPress={() => isEditing ? onNameSubmit() : onStartEdit(pin)}
          >
            <Ionicons
              name={isEditing ? 'checkmark' : 'create-outline'}
              size={20}
              color={isEditing ? Colors.green : Colors.text2}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={onRemove}
          >
            <Ionicons name="trash-outline" size={20} color={Colors.danger} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Kind Selector (expanded when selected) */}
      {isSelected && !isEditing && (
        <View style={styles.kindSelector}>
          <Text style={styles.kindSelectorLabel}>Change type</Text>
          <View style={styles.kindButtons}>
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
                <View style={styles.kindButtonContent}>
                  <Ionicons
                    name={KIND_ICONS[kind] as any}
                    size={16}
                    color={pin.kind === kind ? KIND_COLORS[kind] : Colors.text2}
                  />
                  <Text style={[
                    styles.kindButtonText,
                    pin.kind === kind && { color: KIND_COLORS[kind] },
                  ]}>
                    {KIND_LABELS[kind]}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </TouchableOpacity>
  )
}

function calculateDistance(from: { lat: number; lng: number }, to: { lat: number; lng: number }): number {
  const R = 6371000
  const dLat = ((to.lat - from.lat) * Math.PI) / 180
  const dLng = ((to.lng - from.lng) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((from.lat * Math.PI) / 180) *
    Math.cos((to.lat * Math.PI) / 180) *
    Math.sin(dLng / 2) *
    Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds)) return '—'
  const total = Math.max(0, Math.round(seconds / 60))
  if (total < 60) return `${total} min`
  const h = Math.floor(total / 60)
  const m = total % 60
  return m ? `${h} h ${m} min` : `${h} h`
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
    gap: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.text2,
  },
  addStopCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.accent + '40',
  },
  addStopIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.accent + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addStopText: { flex: 1 },
  addStopLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
  },
  addStopHint: {
    fontSize: 12,
    color: Colors.muted,
    marginTop: 2,
  },
  pinsList: {
    gap: 10,
  },
  pinCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  pinCardSelected: {
    borderColor: Colors.accent + '60',
    borderWidth: 2,
  },
  pinCardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  dragHandle: {
    padding: 4,
  },
  numberBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  numberText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#10131a',
  },
  kindIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nameSection: { flex: 1 },
  nameInput: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    backgroundColor: Colors.bg,
    borderRadius: 8,
    padding: 8,
    marginBottom: 4,
  },
  nameText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
  },
  kindRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  kindBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  distanceText: {
    fontSize: 11,
    color: Colors.muted,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonActive: {
    backgroundColor: Colors.green + '15',
  },
  kindSelector: {
    padding: 14,
    paddingTop: 0,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  kindSelectorLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  kindButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  kindButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: Colors.bg,
  },
  kindButtonActive: {
    backgroundColor: Colors.accent + '10',
  },
  kindButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  kindButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text2,
  },
  emptyState: {
    alignItems: 'center',
    padding: 48,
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
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.danger + '40',
    backgroundColor: Colors.danger + '10',
  },
  clearButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.danger,
  },
})