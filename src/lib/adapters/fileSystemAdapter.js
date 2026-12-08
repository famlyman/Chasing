import { StorageAdapter } from './StorageAdapter.js'

/**
 * FileSystem Adapter
 * Uses the File System Access API for user-initiated export/import of all data.
 * Not used for automatic persistence - only for explicit backup/restore actions.
 */
export class FileSystemAdapter extends StorageAdapter {
  constructor() {
    super()
    this._fileHandle = null
    this._initialized = false
  }

  async init() {
    // FileSystem adapter doesn't need persistent initialization
    // It requests file handles on-demand for export/import
    this._initialized = true
  }

  // Not used for automatic persistence
  async getItem() {
    return null
  }

  async setItem() {
    return false
  }

  async removeItem() {
    // no-op
  }

  async clear() {
    // no-op
  }

  async getAllKeys() {
    return []
  }

  /**
   * Export all data to a JSON file chosen by the user
   * @param {Record<string, any>} data - All app data to export
   * @param {string} suggestedName - Suggested filename
   * @returns {Promise<boolean>} true if successful
   */
  async exportToFile(data, suggestedName = 'sunpath-backup.json') {
    if (!('showSaveFilePicker' in window)) {
      // Fallback for browsers without File System Access API
      return this._downloadFallback(data, suggestedName)
    }

    try {
      const handle = await window.showSaveFilePicker({
        suggestedName,
        types: [{
          description: 'Sunpath Backup',
          accept: { 'application/json': ['.json'] }
        }]
      })

      const writable = await handle.createWritable()
      await writable.write(JSON.stringify(data, null, 2))
      await writable.close()
      return true
    } catch (err) {
      if (err.name === 'AbortError') return false // User cancelled
      console.error('File export failed:', err)
      return false
    }
  }

  /**
   * Import data from a JSON file chosen by the user
   * @returns {Promise<Record<string, any> | null>} Imported data or null if cancelled/failed
   */
  async importFromFile() {
    if (!('showOpenFilePicker' in window)) {
      // Fallback for browsers without File System Access API
      return this._uploadFallback()
    }

    try {
      const [handle] = await window.showOpenFilePicker({
        types: [{
          description: 'Sunpath Backup',
          accept: { 'application/json': ['.json'] }
        }]
      })

      const file = await handle.getFile()
      const text = await file.text()
      const data = JSON.parse(text)
      return data
    } catch (err) {
      if (err.name === 'AbortError') return null // User cancelled
      console.error('File import failed:', err)
      return null
    }
  }

  async exportAll() {
    // Not used for automatic export - use exportToFile instead
    return {}
  }

  async importAll() {
    // Not used for automatic import - use importFromFile instead
    return {}
  }

  _downloadFallback(data, filename) {
    return new Promise((resolve) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      resolve(true)
    })
  }

  _uploadFallback() {
    return new Promise((resolve) => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.json'
      input.style.display = 'none'
      input.onchange = async (e) => {
        const file = e.target.files[0]
        if (!file) {
          resolve(null)
          return
        }
        try {
          const text = await file.text()
          const data = JSON.parse(text)
          resolve(data)
        } catch {
          resolve(null)
        }
      }
      document.body.appendChild(input)
      input.click()
      document.body.removeChild(input)
    })
  }
}

// Singleton instance
export const fileSystemAdapter = new FileSystemAdapter()