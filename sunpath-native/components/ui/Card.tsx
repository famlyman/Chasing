/** Card components */

import React from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import { Colors } from './Colors'

export interface CardProps {
  children: React.ReactNode
  style?: ViewStyle
  padding?: number
}

export interface CardTitleProps {
  children: React.ReactNode
  style?: ViewStyle
}

export interface CardRowProps {
  label: string
  value: string
  style?: ViewStyle
  labelStyle?: TextStyle
  valueStyle?: TextStyle
}

export interface BadgeProps {
  children: React.ReactNode
  color?: string
  style?: ViewStyle
  textStyle?: TextStyle
}

import { ViewStyle, TextStyle } from 'react-native'

export function Card({ children, style, padding = 16 }: CardProps) {
  return (
    <View style={[
      styles.card,
      { padding },
      style,
    ]}>
      {children}
    </View>
  )
}

export function CardTitle({ children, style }: CardTitleProps) {
  return (
    <Text style={[
      styles.cardTitle,
      style,
    ]}>
      {children}
    </Text>
  )
}

export function CardRow({ label, value, style, labelStyle, valueStyle }: CardRowProps) {
  return (
    <View style={[
      styles.cardRow,
      style,
    ]}>
      <Text style={[
        styles.cardRowLabel,
        labelStyle,
      ]}>
        {label}
      </Text>
      <Text style={[
        styles.cardRowValue,
        valueStyle,
      ]}>
        {value}
      </Text>
    </View>
  )
}

export function Badge({ children, color = Colors.accent, style, textStyle }: BadgeProps) {
  return (
    <View style={[
      styles.badge,
      { backgroundColor: color + '20', borderColor: color },
      style,
    ]}>
      <Text style={[
        styles.badgeText,
        { color },
        textStyle,
      ]}>
        {children}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 12,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  cardRowLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.text2,
  },
  cardRowValue: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
    textAlign: 'right',
    flex: 1,
    marginLeft: 12,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
})