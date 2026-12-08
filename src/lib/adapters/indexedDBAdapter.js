import { StorageAdapter } from './StorageAdapter.js'

const DB_NAME = 'SunpathDB'
const DB_VERSION = 1
const STORE_NAME = 'sunpath-data'

/**
 * IndexedDB Adapter
 * For larger datasets (trips with tracks, places) that exceed localStorage limits.
 * Provides async API with better performance for large arrays.
 */
export class IndexedDBAdapter extends StorageAdapter {
  constructor() {
    super()
    this._db = null
    this._initialized = false
  }

  async init() {
    if (this._initialized && this._db) return

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)

      request.onerror = () => reject(new Error('Failed to open IndexedDB'))
      request.onsuccess = () => {
        this._db = request.result
        this._initialized = true
        resolve()
      }

      request.onupgradeneeded = (event) => {
        const db = event.target.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      }
    })
  }

  _ensureReady() {
    if (!this._initialized || !this._db) {
      throw new Error('IndexedDBAdapter not initialized. Call init() first.')
    }
  }

  _transaction(mode) {
    this._ensureReady()
    return this._db.transaction(STORE_NAME, mode).objectStore(STORE_NAME)
  }

  async getItem(key) {
    return new Promise((resolve, reject) => {
      try {
        const request = this._transaction('readonly').get(key)
        request.onsuccess = () => resolve(request.result ?? null)
        request.onerror = () => reject(request.error)
      } catch (err) {
        reject(err)
      }
    })
  }

  async setItem(key, value) {
    return new Promise((resolve, reject) => {
      try {
        const request = this._transaction('readwrite').put(value, key)
        request.onsuccess = () => resolve(true)
        request.onerror = () => reject(request.error)
      } catch (err) {
        reject(err)
      }
    })
  }

  async removeItem(key) {
    return new Promise((resolve, reject) => {
      try {
        const request = this._transaction('readwrite').delete(key)
        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error)
      } catch (err) {
        reject(err)
      }
    })
  }

  async clear() {
    return new Promise((resolve, reject) => {
      try {
        const request = this._transaction('readwrite').clear()
        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error)
      } catch (err) {
        reject(err)
      }
    })
  }

  async getAllKeys() {
    return new Promise((resolve, reject) => {
      try {
        const request = this._transaction('readonly').getAllKeys()
        request.onsuccess = () => resolve(request.result || [])
        request.onerror = () => reject(request.error)
      } catch (err) {
        reject(err)
      }
    })
  }

  async exportAll() {
    const data = {}
    return new Promise((resolve, reject) => {
      try {
        const request = this._transaction('readonly').getAll()
        request.onsuccess = () => {
          const keysRequest = this._transaction('readonly').getAllKeys()
          keysRequest.onsuccess = () => {
            const keys = keysRequest.result || []
            const values = request.result || []
            keys.forEach((key, i) => {
              data[key] = values[i]
            })
            resolve(data)
          }
          keysRequest.onerror = () => reject(keysRequest.error)
        }
        request.onerror = () => reject(request.error)
      } catch (err) {
        reject(err)
      }
    })
  }

  async importAll(data) {
    const tx = this._db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)

    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)

      for (const [key, value] of Object.entries(data)) {
        store.put(value, key)
      }
    })
  }
}

// Singleton instance
export const indexedDBAdapter = new IndexedDBAdapter()