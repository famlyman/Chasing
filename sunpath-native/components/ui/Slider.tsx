/** Slider component */

import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import RNSlider from '@react-native-community/slider'
import { Colors } from './Colors'

export interface SliderProps {
  value: number
  onValueChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  style?: ViewStyle
  trackStyle?: ViewStyle
  thumbStyle?: ViewStyle
  minLabel?: string
  maxLabel?: string
  valueLabel?: string
}

import { ViewStyle } from 'react-native'

export function Slider({
  value,
  onValueChange,
  min = 0,
  max = 1,
  step = 0.01,
  style,
  trackStyle,
  thumbStyle,
  minLabel,
  maxLabel,
  valueLabel,
}: SliderProps) {
  return (
    <View style={[
      styles.container,
      style,
    ]}>
      {(minLabel || maxLabel) && (
        <View style={styles.labels}>
          {minLabel && <Text style={styles.label}>{minLabel}</Text>}
          {maxLabel && <Text style={styles.label}>{maxLabel}</Text>}
        </View>
      )}
      <View style={styles.sliderWrapper}>
        <RNSlider
          style={styles.slider}
          value={value}
          onValueChange={onValueChange}
          minimumValue={min}
          maximumValue={max}
          step={step}
          minimumTrackTintColor={Colors.accent}
          maximumTrackTintColor={Colors.border}
          thumbTintColor={Colors.accent}
        />
      </View>
      {valueLabel && (
        <Text style={styles.valueLabel}>{valueLabel}</Text>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sliderWrapper: {
    height: 40,
  },
  slider: {
    flex: 1,
  },
  valueLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.accent,
    textAlign: 'center',
  },
})