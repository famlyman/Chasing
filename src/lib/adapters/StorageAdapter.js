/**
 * Storage Adapter Interface
 * All adapters must implement this async-first interface for consistency
 * across localStorage (sync), IndexedDB (async), and FileSystem (async).
 */

export class StorageAdapter {
  /**
   * Initialize the adapter (open DB connection, request file handle, etc.)
   * @returns {Promise<void>}
   */
  async init() {
    throw new Error('init() must be implemented by subclass')
  }

  /**
   * Read a single item by key
   * @param {string} key
   * @returns {Promise<any>}
   */
  async getItem(key) {
    throw new Error('getItem() must be implemented by subclass')
  }

  /**
   * Write a single item by key
   * @param {string} key
   * @param {any} value
   * @returns {Promise<boolean>} true if successful
   */
  async setItem(key, value) {
    throw new Error('setItem() must be implemented by subclass')
  }

  /**
   * Remove a single item by key
   * @param {string} key
   * @returns {Promise<void>}
   */
  async removeItem(key) {
    throw new Error('removeItem() must be implemented by subclass')
  }

  /**
   * Clear all data managed by this adapter
   * @returns {Promise<void>}
   */
  async clear() {
    throw new Error('clear() must be implemented by subclass')
  }

  /**
   * List all keys managed by this adapter
   * @returns {Promise<string[]>}
   */
  async getAllKeys() {
    throw new Error('getAllKeys() must be implemented by subclass')
  }

  /**
   * Export all data as a plain object (for backup/import)
   * @returns {Promise<Record<string, any>>}
   */
  async exportAll() {
    throw new Error('exportAll() must be implemented by subclass')
  }

  /**
   * Import data from a plain object (for restore)
   * @param {Record<string, any>} data
   * @returns {Promise<void>}
   */
  async importAll(data) {
    throw new Error('importAll() must be implemented by subclass')
  }
}