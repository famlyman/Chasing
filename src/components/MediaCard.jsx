import { useEffect, useState } from 'react'
import { addMedia, deleteMedia, listMedia, mediaUrl } from '../lib/media'
import Icon from './Icons'

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function MediaCard({ tripId, onToast }) {
  const [items, setItems] = useState([])
  const [urls, setUrls] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setItems([])
    setUrls({})
    setError('')
    if (!tripId) return () => { alive = false }
    listMedia(tripId)
      .then((records) => {
        if (!alive) return
        setItems(records)
        setUrls(Object.fromEntries(records.map((r) => [r.id, mediaUrl(r.blob)])))
      })
      .catch((err) => alive && setError(err?.message || 'Could not load media.'))
    return () => { alive = false }
  }, [tripId])

  useEffect(() => () => Object.values(urls).forEach((url) => URL.revokeObjectURL(url)), [urls])

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    setBusy(true)
    setError('')
    try {
      const saved = await addMedia(tripId, files)
      setItems((prev) => [...saved, ...prev])
      setUrls((prev) => ({ ...prev, ...Object.fromEntries(saved.map((r) => [r.id, mediaUrl(r.blob)])) }))
      onToast?.(`${saved.length} item${saved.length === 1 ? '' : 's'} added to this trip`)
    } catch (err) {
      setError(err?.message || 'Could not add media.')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (item) => {
    try {
      await deleteMedia(item.id)
      setItems((prev) => prev.filter((r) => r.id !== item.id))
      setUrls((prev) => {
        if (prev[item.id]) URL.revokeObjectURL(prev[item.id])
        const next = { ...prev }
        delete next[item.id]
        return next
      })
    } catch (err) {
      setError(err?.message || 'Could not remove media.')
    }
  }

  return (
    <section className="card media-card">
      <div className="card-head">
        <h2>
          <Icon name="camera" size={18} /> Photos &amp; video
        </h2>
        {items.length > 0 && <span className="tag">{items.length}</span>}
      </div>

      {!tripId && <p className="hint">Start a trip before adding media.</p>}

      <div className="row row--gap">
        <label className="btn btn--small btn--accent media-upload">
          <Icon name="camera" size={15} /> Take photo
          <input type="file" accept="image/*" capture="environment" multiple onChange={handleFiles} disabled={busy || !tripId} />
        </label>
        <label className="btn btn--small btn--soft media-upload">
          <Icon name="plus" size={15} /> Add media
          <input type="file" accept="image/*,video/*" multiple onChange={handleFiles} disabled={busy || !tripId} />
        </label>
      </div>

      {error && <p className="notice notice--error">{error}</p>}
      {busy && <p className="hint">Saving to this device…</p>}

      {items.length > 0 ? (
        <div className="media-grid">
          {items.map((item) => (
            <div className="media-item" key={item.id}>
              {item.type.startsWith('video/') ? (
                <video src={urls[item.id]} controls playsInline preload="metadata" />
              ) : (
                <img src={urls[item.id]} alt={item.name} loading="lazy" />
              )}
              <button className="media-remove" onClick={() => remove(item)} aria-label={`Remove ${item.name}`}>
                <Icon name="trash" size={13} />
              </button>
              <span className="media-name" title={item.name}>
                {item.name} · {formatBytes(item.size)}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="hint">Photos and videos stay on this device, attached to the current trip.</p>
      )}
    </section>
  )
}
