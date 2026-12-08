import { useEffect, useRef, useState } from 'react'
import Modal from './Modal'
import Icon from './Icons'
import { EVENTS } from '../lib/sun'
import { formatDateLong } from '../lib/geo'
import { exportToFile, importFromFile } from '../lib/storage'

function defaultName(trip) {
  const firstStop = trip.pins?.[0]?.name
  return `${EVENTS[trip.event]?.label || 'Sunrise'}${firstStop ? ` at ${firstStop}` : ' trip'}`
}

export default function TripsDialog({
  open,
  mode = 'list',
  onClose,
  trips,
  currentTrip,
  onLoad,
  onDelete,
  onSave,
  onNew,
  onEraseAll
}) {
  const [name, setName] = useState('')
  const [confirmErase, setConfirmErase] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [importing, setImporting] = useState(false)
  const inputRef = useRef(null)

  const handleExport = async () => {
    setExporting(true)
    try {
      await exportToFile()
    } finally {
      setExporting(false)
    }
  }

  const handleImport = async () => {
    setImporting(true)
    try {
      const data = await importFromFile()
      if (data) {
        // The import will be handled by the parent via storage change detection
        // For now, just show success
        console.log('Import successful, data:', data)
      }
    } finally {
      setImporting(false)
    }
  }

  useEffect(() => {
    if (!open) return
    setName(currentTrip?.name || defaultName(currentTrip || {}))
    setConfirmErase(false)
    if (mode === 'save') {
      const timer = setTimeout(() => inputRef.current?.select(), 120)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [open, mode, currentTrip?.id, currentTrip?.name])

  const sorted = [...trips].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))

  const save = () => {
    const finalName = name.trim() || defaultName(currentTrip)
    onSave(finalName)
    if (mode === 'save') onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'save' ? 'Save trip' : 'Your trips'}
      size="lg"
    >
      <div className="save-row">
        <input
          ref={inputRef}
          type="text"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
          placeholder="Name this trip"
          aria-label="Trip name"
        />
        <button className="btn btn--accent" onClick={save} disabled={!currentTrip?.location}>
          <Icon name="save" size={16} /> Save
        </button>
      </div>
      {!currentTrip?.location && (
        <p className="field-error">Add a start point first so the trip has somewhere to begin.</p>
      )}

      <div className="saved-list">
        {sorted.length === 0 ? (
          <p className="muted small">
            No saved trips yet. Saved trips stay in this browser and are never uploaded.
          </p>
        ) : (
          sorted.map((trip) => (
            <div
              className={`saved-item${trip.id === currentTrip?.id ? ' is-current' : ''}`}
              key={trip.id}
            >
              <button className="saved-main" onClick={() => onLoad(trip)}>
                <strong>{trip.name || 'Untitled trip'}</strong>
                <span className="saved-meta">
                  {EVENTS[trip.event]?.label} · {formatDateLong(trip.date)} ·{' '}
                  {trip.pins?.length || 0} stops
                </span>
              </button>
              <button
                className="mini-btn"
                onClick={() => onDelete(trip.id)}
                aria-label={`Delete ${trip.name || 'trip'}`}
                title="Delete trip"
              >
                <Icon name="trash" size={15} />
              </button>
            </div>
          ))
        )}
      </div>

      <div className="row row--between">
        <button className="btn btn--soft btn--small" onClick={onNew}>
          <Icon name="plus" size={15} /> New trip
        </button>
        <button className="link-btn muted" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="row row--gap" style={{ marginTop: 8 }}>
        <button className="btn btn--small btn--soft" onClick={handleExport}>
          <Icon name="download" size={14} /> Export data
        </button>
        <button className="btn btn--small btn--soft" onClick={handleImport}>
          <Icon name="upload" size={14} /> Import data
        </button>
      </div>

      <details className="about">
        <summary>
          <Icon name="info" size={15} /> Privacy &amp; about
        </summary>
        <div className="about-body">
          <p>
            Chasing the Sun has no accounts and no server. Your start point, stops and recorded trail are
            stored only in this browser.
          </p>
          <ul>
            <li>
              Location access is opt-in. Coordinates are stored on this device and sent to the sun
              API to calculate times.
            </li>
            <li>
              Map tiles come from{' '}
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                OpenStreetMap
              </a>{' '}
              and place search from Nominatim, so those services see your IP, as any website
              request would.
            </li>
            <li>
              With directions on, your waypoints are sent to the open{' '}
              <a
                href="https://routing.openstreetmap.de"
                target="_blank"
                rel="noreferrer"
              >
                Valhalla
              </a>{' '}
              and{' '}
              <a
                href="https://routing.openstreetmap.de"
                target="_blank"
                rel="noreferrer"
              >
                FOSSGIS/OSRM
              </a>{' '}
              routing services. Turn directions off to use straight-line estimates instead.
            </li>
            <li>
              Sun times come from the{' '}
              <a href="https://sunrise-sunset.org" target="_blank" rel="noreferrer">
                Sunrise-Sunset.org API
              </a>{' '}
              and are cached on your device after the first request.
            </li>
            <li>
              Share links carry the trip after the <code>#</code>, which browsers never send to a
              server.
            </li>
            <li>
              Install it: on iPhone use Share → Add to Home Screen; on Android or desktop use the
              Install button in the header.
            </li>
          </ul>
          <div className="row row--between">
            {confirmErase ? (
              <span className="confirm">
                Erase everything?
                <button className="link-btn danger" onClick={onEraseAll}>
                  Yes, erase
                </button>
                <button className="link-btn" onClick={() => setConfirmErase(false)}>
                  Cancel
                </button>
              </span>
            ) : (
              <button className="link-btn danger" onClick={() => setConfirmErase(true)}>
                Erase all local data
              </button>
            )}
            <span className="muted small">Chasing the Sun v1.0</span>
          </div>
        </div>
      </details>
    </Modal>
  )
}
