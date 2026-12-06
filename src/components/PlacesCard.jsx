import { useState } from 'react'
import { formatDistance, haversine } from '../lib/geo'
import { KIND_META } from './MapView'
import Icon from './Icons'

export default function PlacesCard({
  places,
  location,
  selectedPlaceId,
  onSelectPlace,
  onUpdatePlace,
  onRemovePlace,
  onAddToTrip,
  onFit,
  onAddPlace,
  units
}) {
  const [confirmClear, setConfirmClear] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editKind, setEditKind] = useState('viewpoint')
  const [editNote, setEditNote] = useState('')

  const startEdit = (place) => {
    setEditingId(place.id)
    setEditName(place.name)
    setEditKind(place.kind || 'viewpoint')
    setEditNote(place.note || '')
  }

  const saveEdit = (place) => {
    onUpdatePlace(place.id, { name: editName.trim(), kind: editKind, note: editNote.trim() })
    setEditingId(null)
  }

  const cancelEdit = () => {
    setEditingId(null)
  }

  const distanceToPlace = location ? formatDistance(haversine(location, place), units) : null

  if (places.length === 0) {
    return (
      <section className="card">
        <div className="card-head">
          <h2>
            <Icon name="bookmark" size={18} /> Saved Places
          </h2>
        </div>
        <div className="empty-block empty-block--stops">
          <div className="empty-glyph">
            <Icon name="bookmark" size={26} />
          </div>
          <p>
            Long-press the map (or right-click on desktop) to save a spot you like — a viewpoint,
            a trailhead, parking, a campsite, or a café. They stay here across trips.
          </p>
          <button className="btn btn--accent" onClick={onAddPlace}>
            <Icon name="plus" size={16} /> Add a place manually
          </button>
          <p className="hint">Tap a place to center the map · drag to edit · add to trip when planning.</p>
        </div>
      </section>
    )
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>
          <Icon name="bookmark" size={18} /> Saved Places
          <span className="count-pill">{places.length}</span>
        </h2>
        <button className="btn btn--small btn--soft" onClick={onAddPlace}>
          <Icon name="plus" size={15} /> Add
        </button>
      </div>

      <ol className="stop-list">
        {places.map((place, index) => {
          const meta = KIND_META[place.kind] || KIND_META.other
          const distance = distanceToPlace
          const isSelected = place.id === selectedPlaceId
          const isEditing = place.id === editingId

          if (isEditing) {
            return (
              <li key={place.id} className="stop-row is-editing">
                <span className="stop-num" style={{ '--pin-color': meta.color }}>
                  {index + 1}
                </span>
                <div className="stop-body">
                  <input
                    className="stop-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && saveEdit(place)}
                    autoFocus
                    maxLength={80}
                    placeholder={`Place ${index + 1}`}
                  />
                  <div className="stop-meta">
                    <select
                      className="kind-select"
                      value={editKind}
                      onChange={(e) => setEditKind(e.target.value)}
                      style={{ color: meta.color }}
                    >
                      {Object.entries(KIND_META).map(([value, m]) => (
                        <option key={value} value={value}>{m.label}</option>
                      ))}
                    </select>
                    {distance && <span className="stop-distance">{distance} from start</span>}
                  </div>
                  <textarea
                    className="stop-note"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Add a note..."
                    rows={2}
                    maxLength={300}
                  />
                  <div className="stop-tools">
                    <button className="mini-btn is-active" onClick={() => saveEdit(place)} title="Save">
                      <Icon name="check" size={15} />
                    </button>
                    <button className="mini-btn" onClick={cancelEdit} title="Cancel">
                      <Icon name="x" size={15} />
                    </button>
                  </div>
                </div>
              </li>
            )
          }

          return (
            <li key={place.id} className={`stop-row${isSelected ? ' is-target' : ''}`}>
              <span className="stop-num" style={{ '--pin-color': meta.color }}>
                {index + 1}
              </span>
              <div className="stop-body">
                <input
                  className="stop-name"
                  value={place.name}
                  readOnly
                  placeholder={`Place ${index + 1}`}
                  aria-label={`Name of place ${index + 1}`}
                />
                <div className="stop-meta">
                  <select
                    className="kind-select"
                    value={place.kind || 'viewpoint'}
                    onChange={(e) => onUpdatePlace(place.id, { kind: e.target.value })}
                    aria-label={`Type of place ${index + 1}`}
                    style={{ color: meta.color }}
                  >
                    {Object.entries(KIND_META).map(([value, m]) => (
                      <option key={value} value={value}>{m.label}</option>
                    ))}
                  </select>
                  {distance && <span className="stop-distance">{distance} from start</span>}
                </div>
                {place.note && <p className="stop-note-view">{place.note}</p>}
              </div>
              <div className="stop-tools">
                <button
                  className={`mini-btn${isSelected ? ' is-active' : ''}`}
                  onClick={() => onSelectPlace(place.id)}
                  aria-label="Center map on this place"
                  title="Center map"
                >
                  <Icon name="target" size={15} />
                </button>
                <button
                  className="mini-btn"
                  onClick={() => onAddToTrip(place)}
                  aria-label="Add this place to current trip"
                  title="Add to trip"
                >
                  <Icon name="plus" size={15} />
                </button>
                <button
                  className="mini-btn"
                  onClick={() => startEdit(place)}
                  aria-label="Edit this place"
                  title="Edit"
                >
                  <Icon name="edit" size={15} />
                </button>
                <button
                  className="mini-btn"
                  onClick={() => onRemovePlace(place.id)}
                  aria-label={`Remove place ${index + 1}`}
                  title="Remove"
                >
                  <Icon name="trash" size={15} />
                </button>
              </div>
            </li>
          )
        })}
      </ol>

      <div className="stops-foot">
        <div>
          {location && (
            <span className="muted">
              {places.length} place{places.length !== 1 ? 's' : ''} saved
            </span>
          )}
        </div>
        <div className="row row--gap">
          <button className="link-btn" onClick={onFit}>
            Fit map
          </button>
          {confirmClear ? (
            <span className="confirm">
              Clear all?
              <button className="link-btn danger" onClick={() => { onRemovePlace('__ALL__'); setConfirmClear(false) }}>
                Yes
              </button>
              <button className="link-btn" onClick={() => setConfirmClear(false)}>
                No
              </button>
            </span>
          ) : (
            <button className="link-btn muted" onClick={() => setConfirmClear(true)}>
              Clear
            </button>
          )}
        </div>
      </div>
    </section>
  )
}