const DB_NAME = 'sunpath-media'
const DB_VERSION = 1
const STORE = 'items'

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Photo storage is not available in this browser.'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' })
        store.createIndex('tripId', 'tripId', { nonUnique: true })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('Could not open photo storage.'))
  })
}

function tx(db, mode, run) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode)
    const store = transaction.objectStore(STORE)
    let result
    try {
      result = run(store)
    } catch (err) {
      transaction.abort()
      reject(err)
      return
    }
    transaction.oncomplete = () => resolve(result?.result ?? result)
    transaction.onerror = () => reject(transaction.error || new Error('Photo storage failed.'))
    transaction.onabort = () => reject(transaction.error || new Error('Photo storage was cancelled.'))
  })
}

export async function addMedia(tripId, files) {
  if (!tripId) throw new Error('Save or start a trip before adding media.')
  const db = await openDb()
  const saved = []
  const list = Array.from(files || [])
  for (const file of list) {
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) continue
    const id = `${tripId}:${Date.now()}:${Math.random().toString(36).slice(2, 9)}`
    const record = {
      id,
      tripId,
      name: file.name || 'media',
      type: file.type,
      size: file.size,
      createdAt: Date.now(),
      blob: file
    }
    await tx(db, 'readwrite', (store) => store.put(record))
    saved.push(record)
  }
  db.close()
  return saved
}

export async function listMedia(tripId) {
  if (!tripId) return []
  const db = await openDb()
  const index = db.transaction(STORE).objectStore(STORE).index('tripId')
  const records = await new Promise((resolve, reject) => {
    const request = index.getAll(tripId)
    request.onsuccess = () => resolve(request.result || [])
    request.onerror = () => reject(request.error || new Error('Could not read media.'))
  })
  db.close()
  return records.sort((a, b) => b.createdAt - a.createdAt)
}

export async function deleteMedia(id) {
  const db = await openDb()
  await tx(db, 'readwrite', (store) => store.delete(id))
  db.close()
}

export async function clearTripMedia(tripId) {
  const records = await listMedia(tripId)
  await Promise.all(records.map((record) => deleteMedia(record.id)))
}

export function mediaUrl(blob) {
  return URL.createObjectURL(blob)
}
