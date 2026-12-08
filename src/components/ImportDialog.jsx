import { useRef, useState } from 'react'
import Modal from './Modal'
import Icon from './Icons'
import { readWaypoints } from '../lib/import'

export default function ImportDialog({ open, onClose, onImport, onToast }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [createTrip, setCreateTrip] = useState(false)
  const [lastImport, setLastImport] = useState(null)

  const close = () => {
    setError('')
    onClose?.()
  }

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const imported = await readWaypoints(file)
      const pins = imported.pins || []
      const track = imported.track || []
      const metadata = imported.metadata || {}
      if (!pins.length && !track.length) throw new Error('No coordinates found in that file.')

      if (createTrip && metadata.name) {
        // Create a full trip from GPX metadata
        const trip = {
          name: metadata.name,
          pins,
          track,
          metadata
        }
        onImport?.({ trip, fileName: file.name })
        onToast?.(`Created trip "${metadata.name}" with ${pins.length} waypoint${pins.length === 1 ? '' : 's'}`)
      } else {
        // Just import waypoints
        onImport?.({ pins, track, fileName: file.name })
        onToast?.(`Imported ${pins.length} waypoint${pins.length === 1 ? '' : 's'}${track.length ? ` and a ${track.length}-point track` : ''}`)
      }
      setLastImport({ pins, track, metadata, fileName: file.name })
      close()
    } catch (err) {
      setError(err?.message || 'Could not import that file.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={close} title="Import waypoints">
      <div className="import-dialog">
        <p className="hint">
          Import a GPX or GeoJSON file exported from other map apps. Waypoints become stops. Tracks
          can be imported too. For Google Maps, use <strong>Maps (your places)</strong> →
          <strong>Saved Places.json</strong>.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".gpx,.geojson,.json,application/gpx+xml,application/geo+json,application/json"
          style={{ display: 'none' }}
          onChange={handleFile}
        />
        <button className="btn btn--accent btn--block" onClick={() => inputRef.current?.click()} disabled={busy}>
          <Icon name="upload" size={16} /> {busy ? 'Importing…' : 'Choose GPX or GeoJSON file'}
        </button>
        {lastImport?.metadata?.name && (
          <label className="check">
            <input
              type="checkbox"
              checked={createTrip}
              onChange={(e) => setCreateTrip(e.target.checked)}
              disabled={busy}
            />
            <span>
              <strong>Create trip from GPX</strong>
              <small>Use GPX name/track as trip (name: "{lastImport.metadata.name}")</small>
            </span>
          </label>
        )}
        {error && <p className="notice notice--error">{error}</p>}
        <p className="hint muted">Supported: GPX waypoints/routes/tracks and GeoJSON points/lines.</p>
      </div>
    </Modal>
  )
}
