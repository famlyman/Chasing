import { localStorageAdapter } from './adapters/localStorageAdapter.js'
import { indexedDBAdapter } from './adapters/indexedDBAdapter.js'
import { fileSystemAdapter } from './adapters/fileSystemAdapter.js'

// Storage keys (matching existing storage.js)
export const TRIPS_KEY = 'trips:v1'
export const PREFS_KEY = 'prefs:v2'
export const LEGACY_PREFS_KEY = 'prefs:v1'
export const LAST_KEY = 'last-trip:v1'
export const PLACES_KEY = 'places:v1'

/**
 * StorageManager
 * Routes operations to the appropriate adapter based on data type:
 * - Preferences (PREFS_KEY, LEGACY_PREFS_KEY) -> localStorageAdapter (small, sync access needed)
 * - Last trip (LAST_KEY) -> localStorageAdapter (small, frequently accessed)
 * - Trips (TRIPS_KEY) -> indexedDBAdapter (larger arrays, up to 60 trips with tracks)
 * - Places (PLACES_KEY) -> indexedDBAdapter (larger arrays, up to 500 places)
 *
 * On first load, migrates data from localStorage to IndexedDB if needed.
 * fileSystemAdapter is opt-in only (export/import buttons in UI).
 */

class StorageManager {
  constructor() {
    this._initialized = false
    this._migrationDone = false
  }

  async init() {
    if (this._initialized) return

    // Initialize adapters in parallel
    await Promise.all([
      localStorageAdapter.init(),
      indexedDBAdapter.init(),
      fileSystemAdapter.init()
    ])

    // Run one-time migration from localStorage to IndexedDB
    if (!this._migrationDone) {
      await this._migrateIfNeeded()
      this._migrationDone = true
    }

    this._initialized = true
  }

  _getAdapter(key) {
    // Route to appropriate adapter based on key
    if (key === PREFS_KEY || key === LEGACY_PREFS_KEY || key === LAST_KEY) {
      return localStorageAdapter
    }
    if (key === TRIPS_KEY || key === PLACES_KEY) {
      return indexedDBAdapter
    }
    // Default to localStorage for unknown keys
    return localStorageAdapter
  }

  async _migrateIfNeeded() {
    // Check if trips exist in localStorage but not in IndexedDB
    const tripsInLS = await localStorageAdapter.getItem(TRIPS_KEY)
    const tripsInIDB = await indexedDBAdapter.getItem(TRIPS_KEY)

    if (tripsInLS && (!tripsInIDB || (Array.isArray(tripsInIDB) && tripsInIDB.length === 0))) {
      console.log('[StorageManager] Migrating trips from localStorage to IndexedDB...')
      await indexedDBAdapter.setItem(TRIPS_KEY, tripsInLS)
    }

    // Check places
    const placesInLS = await localStorageAdapter.getItem(PLACES_KEY)
    const placesInIDB = await indexedDBAdapter.getItem(PLACES_KEY)

    if (placesInLS && (!placesInIDB || (Array.isArray(placesInIDB) && placesInIDB.length === 0))) {
      console.log('[StorageManager] Migrating places from localStorage to IndexedDB...')
      await indexedDBAdapter.setItem(PLACES_KEY, placesInLS)
    }
  }

  async getItem(key) {
    await this.init()
    const adapter = this._getAdapter(key)
    return adapter.getItem(key)
  }

  async setItem(key, value) {
    await this.init()
    const adapter = this._getAdapter(key)
    return adapter.setItem(key, value)
  }

  async removeItem(key) {
    await this.init()
    const adapter = this._getAdapter(key)
    return adapter.removeItem(key)
  }

  async clear(key) {
    await this.init()
    if (key) {
      const adapter = this._getAdapter(key)
      return adapter.removeItem(key)
    }
    // Clear all adapters
    await Promise.all([
      localStorageAdapter.clear(),
      indexedDBAdapter.clear()
    ])
  }

  async getAllKeys() {
    await this.init()
    const [lsKeys, idbKeys] = await Promise.all([
      localStorageAdapter.getAllKeys(),
      indexedDBAdapter.getAllKeys()
    ])
    return [...new Set([...lsKeys, ...idbKeys])]
  }

  /**
   * Export all data for backup (uses fileSystemAdapter for file download)
   * @returns {Promise<Record<string, any>>} All data keyed by storage key
   */
  async exportAll() {
    await this.init()
    const [lsData, idbData] = await Promise.all([
      localStorageAdapter.exportAll(),
      indexedDBAdapter.exportAll()
    ])
    return { ...lsData, ...idbData }
  }

  /**
   * Import all data from backup
   * @param {Record<string, any>} data - Data to import
   */
  async importAll(data) {
    await this.init()
    // Route each key to appropriate adapter
    await Promise.all(
      Object.entries(data).map(([key, value]) => {
        const adapter = this._getAdapter(key)
        return adapter.setItem(key, value)
      })
    )
  }

  /**
   * Export to file (user-initiated backup)
   * @returns {Promise<boolean>} true if successful
   */
  async exportToFile() {
    const data = await this.exportAll()
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-')
    return fileSystemAdapter.exportToFile(data, `sunpath-backup-${timestamp}.json`)
  }

  /**
   * Import from file (user-initiated restore)
   * @returns {Promise<Record<string, any> | null>} Imported data or null
   */
  async importFromFile() {
    return fileSystemAdapter.importFromFile()
  }
}

// Singleton instance
export const storageManager = new StorageManager()