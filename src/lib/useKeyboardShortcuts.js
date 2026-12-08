import { useEffect } from 'react'

/**
 * Keyboard shortcuts hook
 * Registers global keyboard shortcuts for common actions
 *
 * @param {Object} shortcuts - Map of shortcut id to { key, ctrl?, shift?, alt?, action }
 * @returns {Function} cleanup function
 */
export function useKeyboardShortcuts(shortcuts) {
  const shortcutsRef = shortcuts

  const handleKeyDown = (event) => {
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
    for (const [id, shortcut] of Object.entries(shortcutsRef)) {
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
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  return handleKeyDown
}

export default useKeyboardShortcuts