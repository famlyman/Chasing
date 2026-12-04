import { useRef, useState } from 'react'
import Modal from './Modal'
import Icon from './Icons'
import { readWaypoints } from '../lib/import'

export default function ImportDialog({ open, onClose, onImport, onToast }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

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
      if (!pins.length && !track.length) throw new Error('No coordinates found in that file.')
      onImport?.({ pins, track, fileName: file.name })
      onToast?.(`Imported ${pins.length} waypoint${pins.length === 1 ? '' : 's'}${track.length ? ` and a ${track.length}-point track` : ''}`)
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
        {error && <p className="notice notice--error">{error}</p>}
        <p className="hint muted">Supported: GPX waypoints/routes/tracks and GeoJSON points/lines.</p>
      </div>
    </Modal>
  )
}
