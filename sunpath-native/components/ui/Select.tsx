/** Select component */

import React, { useState } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Colors } from './Colors'

export interface SelectOption {
  label: string
  value: string
}

export interface SelectProps {
  options: SelectOption[]
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  style?: ViewStyle
  label?: string
  error?: string
  disabled?: boolean
}

import { ViewStyle } from 'react-native'

export function Select({
  options,
  value,
  onValueChange,
  placeholder = 'Select...',
  style,
  label,
  error,
  disabled = false,
}: SelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const selectedOption = options.find(o => o.value === value)

  return (
    <View style={[
      styles.container,
      error && styles.containerError,
      style,
    ]}>
      {label && (
        <Text style={styles.label}>{label}</Text>
      )}
      <TouchableOpacity
        style={[
          styles.select,
          disabled && styles.selectDisabled,
          isOpen && styles.selectOpen,
        ]}
        onPress={() => !disabled && setIsOpen(true)}
        activeOpacity={0.9}
      >
        <Text style={[
          styles.selectText,
          selectedOption ? styles.selectTextSelected : styles.selectTextPlaceholder,
          disabled && styles.selectTextDisabled,
        ]}>
          {selectedOption?.label || placeholder}
        </Text>
        <Ionicons
          name={isOpen ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={disabled ? Colors.muted : Colors.text2}
          style={styles.selectIcon}
        />
      </TouchableOpacity>
      {error && <Text style={styles.errorText}>{error}</Text>}

      <Modal
        visible={isOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsOpen(false)}
      >
        <TouchableOpacity onPress={() => setIsOpen(false)} style={styles.modalOverlay} />
        <View style={styles.modalContent}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>{label || 'Select'}</Text>
          <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
            {options.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.modalOption,
                  value === option.value && styles.modalOptionSelected,
                ]}
                onPress={() => {
                  onValueChange(option.value)
                  setIsOpen(false)
                }}
              >
                <Text style={[
                  styles.modalOptionText,
                  value === option.value && styles.modalOptionTextSelected,
                ]}>
                  {option.label}
                </Text>
                {value === option.value && (
                  <Ionicons name="checkmark" size={20} color={Colors.accent} style={styles.modalCheck} />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  containerError: {
    // borderColor handled by select
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: Colors.bg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  selectDisabled: {
    opacity: 0.5,
  },
  selectOpen: {
    borderColor: Colors.accent,
  },
  selectText: {
    fontSize: 15,
    fontWeight: '500',
    flex: 1,
  },
  selectTextSelected: {
    color: Colors.text,
  },
  selectTextPlaceholder: {
    color: Colors.placeholder,
  },
  selectTextDisabled: {
    color: Colors.muted,
  },
  selectIcon: {
    marginLeft: 8,
  },
  errorText: {
    fontSize: 11,
    color: Colors.danger,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '70%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 12,
    textAlign: 'center',
  },
  modalList: {
    gap: 4,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    backgroundColor: Colors.bg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalOptionSelected: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accent + '10',
  },
  modalOptionText: {
    fontSize: 15,
    fontWeight: '500',
    color: Colors.text,
    flex: 1,
  },
  modalOptionTextSelected: {
    color: Colors.accent,
  },
  modalCheck: {
    marginLeft: 12,
  },
})