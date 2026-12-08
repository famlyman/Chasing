import { useCallback, useRef } from 'react'

/**
 * Haptic feedback hook using the Vibration API
 * Provides tactile feedback for mobile interactions
 */
export function useHaptics() {
  const _enabled = useRef(true)

  const setEnabled = useCallback((enabled) => {
    _enabled.current = enabled
  }, [])

  const vibrate = useCallback((pattern) => {
    if (!_enabled.current) return
    if (!('vibrate' in navigator)) return
    try {
      navigator.vibrate(pattern)
    } catch {
      // Ignore vibration errors (e.g., permission denied)
    }
  }, [])

  // Predefined patterns
  const light = useCallback(() => vibrate(10), [vibrate])
  const medium = useCallback(() => vibrate(20), [vibrate])
  const heavy = useCallback(() => vibrate(40), [vibrate])
  const selection = useCallback(() => vibrate([5, 10, 5]), [vibrate])
  const success = useCallback(() => vibrate([10, 50, 10]), [vibrate])
  const warning = useCallback(() => vibrate([20, 50, 20, 50, 20]), [vibrate])
  const error = useCallback(() => vibrate([50, 100, 50]), [vibrate])

  return {
    setEnabled,
    light,
    medium,
    heavy,
    selection,
    success,
    warning,
    error
  }
}

/**
 * Keyboard shortcuts hook
 * Registers global keyboard shortcuts for common actions
 */
export function useKeyboardShortcuts(shortcuts) {
  const shortcutsRef = useRef(shortcuts)
  shortcutsRef.current = shortcuts

  const handleKeyDown = useCallback((event) => {
    // Don't trigger shortcuts when typing in inputs
    const target = event.target
    const isInput = target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable
    if (isInput && !event.metaKey && !event.ctrlKey) return

    const key = event.key.toLowerCase()
    const mods = {
      ctrl: event.ctrlKey || event.metaKey,
      shift: event.shiftKey,
      alt: event.altKey
    }

    // Check each shortcut
    for (const [id, shortcut] of Object.entries(shortcutsRef.current)) {
      const { key: shortcutKey, ctrl = false, shift = false, alt = false, action } = shortcut
      if (
        key === shortcutKey.toLowerCase() &&
        mods.ctrl === ctrl &&
        mods.shift === shift &&
        mods.alt === alt
      ) {
        event.preventDefault()
        action?.(event)
        break
      }
    }
  }, [])

  // Register listener on mount
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleKeyDown)
    // Note: cleanup would be in a useEffect in the actual component
  }

  return handleKeyDown
}

export default useHaptics