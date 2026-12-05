/** SegmentedControl component */

import React from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import { Colors } from './Colors'
import { Ionicons } from '@expo/vector-icons'

export interface SegmentedControlOption {
  label: string
  value: string
  icon?: string
}

export interface SegmentedControlProps {
  options: SegmentedControlOption[]
  selectedValue: string
  onValueChange: (value: string) => void
  style?: ViewStyle
  optionStyle?: ViewStyle
  selectedOptionStyle?: ViewStyle
}

import { ViewStyle } from 'react-native'

export function SegmentedControl({
  options,
  selectedValue,
  onValueChange,
  style,
  optionStyle,
  selectedOptionStyle,
}: SegmentedControlProps) {
  return (
    <View style={[
      styles.container,
      style,
    ]}>
      {options.map((option) => (
        <TouchableOpacity
          key={option.value}
          style={[
            styles.option,
            selectedValue === option.value ? styles.optionSelected : null,
            selectedValue === option.value ? selectedOptionStyle : null,
            optionStyle,
          ]}
          onPress={() => onValueChange(option.value)}
          activeOpacity={0.8}
        >
          {option.icon && (
            <Ionicons
              name={option.icon as any}
              size={18}
              color={selectedValue === option.value ? Colors.accent : Colors.text2}
              style={styles.optionIcon}
            />
          )}
          <Text style={[
            styles.optionText,
            selectedValue === option.value ? styles.optionTextSelected : null,
          ]}>
            {option.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: Colors.bg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 3,
    gap: 3,
  },
  option: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  optionSelected: {
    backgroundColor: Colors.accent + '15',
  },
  optionIcon: {
    marginRight: 2,
  },
  optionText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text2,
  },
  optionTextSelected: {
    color: Colors.accent,
  },
})