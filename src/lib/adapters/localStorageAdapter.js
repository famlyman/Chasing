import { StorageAdapter } from './StorageAdapter.js'

const PREFIX = 'sunpath:'

/**
 * localStorage Adapter
 * Wraps synchronous localStorage calls in Promises for interface consistency.
 * Best for small, frequently accessed data (preferences, last trip).
 */
export class LocalStorageAdapter extends StorageAdapter {
  constructor() {
    super()
    this._initialized = true
  }

  async init() {
    // localStorage is always available synchronously
    this._initialized = true
  }

  _key(key) {
    return `${PREFIX}${key}`
  }

  async getItem(key) {
    try {
      const raw = localStorage.getItem(this._key(key))
      if (!raw) return null
      return JSON.parse(raw)
    } catch {
      return null
    }
  }

  async setItem(key, value) {
    try {
      localStorage.setItem(this._key(key), JSON.stringify(value))
      return true
    } catch {
      return false
    }
  }

  async removeItem(key) {
    localStorage.removeItem(this._key(key))
  }

  async clear() {
    // Only clear keys with our prefix
    const keysToRemove = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith(PREFIX)) {
        keysToRemove.push(key)
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key))
  }

  async getAllKeys() {
    const keys = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith(PREFIX)) {
        keys.push(key.slice(PREFIX.length))
      }
    }
    return keys
  }

  async exportAll() {
    const data = {}
    const keys = await this.getAllKeys()
    for (const key of keys) {
      data[key] = await this.getItem(key)
    }
    return data
  }

  async importAll(data) {
    for (const [key, value] of Object.entries(data)) {
      await this.setItem(key, value)
    }
  }
}

// Singleton instance
export const localStorageAdapter = new LocalStorageAdapter()