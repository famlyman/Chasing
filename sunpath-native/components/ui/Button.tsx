/** Button component */

import React from 'react'
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native'
import { Colors } from './Colors'

export interface ButtonProps extends React.ComponentPropsWithoutRef<typeof TouchableOpacity> {
  children: React.ReactNode
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  loading?: boolean
  disabled?: boolean
  fullWidth?: boolean
  style?: ViewStyle
  textStyle?: TextStyle
  onPress?: () => void
}

import { ViewStyle, TextStyle } from 'react-native'

export function Button({
  children,
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = true,
  style,
  textStyle,
  onPress,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading

  const variantStyles = {
    primary: styles.primary,
    secondary: styles.secondary,
    danger: styles.danger,
    ghost: styles.ghost,
  }

  return (
    <TouchableOpacity
      style={[
        styles.button,
        variantStyles[variant],
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.85}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" color={variant === 'primary' || variant === 'danger' ? '#fff' : Colors.accent} />
      ) : (
        <Text style={[
          styles.buttonText,
          variant === 'primary' && styles.buttonTextPrimary,
          variant === 'danger' && styles.buttonTextDanger,
          variant === 'secondary' && styles.buttonTextSecondary,
          variant === 'ghost' && styles.buttonTextGhost,
          isDisabled && styles.buttonTextDisabled,
          textStyle,
        ]}>
          {children}
        </Text>
      )}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.5,
  },
  primary: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  secondary: {
    backgroundColor: Colors.bg,
    borderColor: Colors.border,
  },
  danger: {
    backgroundColor: Colors.danger,
    borderColor: Colors.danger,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  buttonTextPrimary: {
    color: '#241705',
  },
  buttonTextDanger: {
    color: '#fff',
  },
  buttonTextSecondary: {
    color: Colors.text,
  },
  buttonTextGhost: {
    color: Colors.accent,
  },
  buttonTextDisabled: {
    color: Colors.muted,
  },
})