import { useEffect, useRef, useState } from 'react'
import { formatDistance, haversine, pathLength } from '../lib/geo'
import { geocode } from '../lib/geocoding'
import Icon from './Icons'
import { KIND_META, PLACE_KIND_META } from './MapView'

export default function WaypointsCard({
  /* Trip stops */
  pins,
  location,
  selectedPinId,
  units,
  mode,
  route,
  onSelectPin,
  onUpdatePin,
  onRemovePin,
  onReorder,
  onClearPins,
  onAddStop,
  onAddStopAt,
  onFit,
  /* Saved places */
  places,
  selectedPlaceId,
  onSelectPlace,
  onUpdatePlace,
  onRemovePlace,
  onAddToTrip,
  onAddPlace
}) {
  const [confirmClearStops, setConfirmClearStops] = useState(false)
  const [confirmClearPlaces, setConfirmClearPlaces] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const searchRef = useRef({ id: 0, timer: null, controller: null })
  const [stopsOpen, setStopsOpen] = useState(true)
  const [placesOpen, setPlacesOpen] = useState(true)

  const targetId = selectedPinId || pins[pins.length - 1]?.id || null
  const straightTotal = location ? pathLength([location, ...pins]) : null
  const routed = route?.data && route.data.mode === mode ? route.data : null
  const total = routed ? routed.distance : straightTotal

  useEffect(
    () => () => {
      clearTimeout(searchRef.current.timer)
      searchRef.current.controller?.abort()
    },
    []
  )

  const routedDistanceTo = (index) => {
    if (!routed?.legs?.length) return null
    let sum = 0
    for (let i = 0; i <= index && i < routed.legs.length; i += 1) {
      sum += routed.legs[i].distance
    }
    return sum
  }

  const requestSearch = async (text) => {
    searchRef.current.controller?.abort()
    const controller = new AbortController()
    const id = searchRef.current.id + 1
    searchRef.current = { ...searchRef.current, id, controller }

    setIsSearching(true)
    setSearchError('')
    try {
      const results = await geocode(text, controller.signal)
      if (searchRef.current.id !== id) return
      setSearchResults(results)
    } catch (err) {
      if (err?.name === 'AbortError' || searchRef.current.id !== id) return
      setSearchResults([])
      setSearchError(err?.message || 'Search failed.')
    } finally {
      if (searchRef.current.id === id) setIsSearching(false)
    }
  }

  const runSearch = (query, immediate = false) => {
    const text = query.trim()
    if (text.length < 3) {
      clearTimeout(searchRef.current.timer)
      searchRef.current.controller?.abort()
      setSearchResults([])
      setSearchError('')
      setIsSearching(false)
      return
    }

    clearTimeout(searchRef.current.timer)
    if (immediate) {
      requestSearch(text)
      return
    }
    const timer = setTimeout(() => requestSearch(text), 350)
    searchRef.current = { ...searchRef.current, timer }
  }

  const handleSearch = (e) => {
    const query = e.target.value
    setSearchQuery(query)
    runSearch(query)
  }

  const handleSearchKeyDown = (e) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    runSearch(searchQuery, true)
  }

  const selectSearchResult = (res) => {
    onAddStopAt?.({ lat: res.lat, lng: res.lng, name: res.name })
    searchRef.current.controller?.abort()
    setSearchQuery('')
    setSearchResults([])
    setSearchError('')
  }

  /* ---------- Stops section ---------- */
  const renderStops = () => (
    <div className="waypoints-section">
      <div className="waypoints-section__head" onClick={() => setStopsOpen(!stopsOpen)}>
        <h3 className="waypoints-section__title">
          <Icon name="pin" size={16} /> Trip Stops
          {pins.length > 0 && <span className="count-pill">{pins.length}</span>}
        </h3>
        <Icon name={stopsOpen ? 'up' : 'down'} size={16} className="waypoints-section__chevron" />
      </div>

      {stopsOpen && (
        <div className="waypoints-section__body">
          {pins.length === 0 ? (
            <div className="empty-block empty-block--stops">
              <div className="empty-glyph">
                <Icon name="pin" size={26} />
              </div>
              <p>
                Pin the places that matter: a viewpoint, a trailhead, parking, or the café at the
                end. The plan will use the last one as your sun-viewing stop.
              </p>
              <button className="btn btn--accent" onClick={onAddStop}>
                <Icon name="plus" size={16} /> Add your first stop
              </button>
              <p className="hint">Tap the map to drop it · drag the pin to fine-tune.</p>
            </div>
          ) : (
            <>
              <ol className="stop-list">
                {pins.map((pin, index) => {
                  const meta = KIND_META[pin.kind] || KIND_META.other
                  const legDistance = routed
                    ? routedDistanceTo(index)
                    : location
                      ? pathLength([location, ...pins.slice(0, index + 1)])
                      : null
                  const isTarget = pin.id === targetId
                  return (
                    <li key={pin.id} className={`stop-row${isTarget ? ' is-target' : ''}`}>
                      <span className="stop-num" style={{ '--pin-color': meta.color }}>
                        {index + 1}
                      </span>
                      <div className="stop-body">
                        <input
                          className="stop-name"
                          value={pin.name}
                          placeholder={`Stop ${index + 1}`}
                          maxLength={80}
                          onChange={(e) => onUpdatePin(pin.id, { name: e.target.value })}
                          aria-label={`Name of stop ${index + 1}`}
                        />
                        <div className="stop-meta">
                          <select
                            className="kind-select"
                            value={pin.kind}
                            onChange={(e) => onUpdatePin(pin.id, { kind: e.target.value })}
                            aria-label={`Type of stop ${index + 1}`}
                            style={{ color: meta.color }}
                          >
                            {Object.entries(KIND_META).map(([value, m]) => (
                              <option key={value} value={value}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                          {legDistance != null && (
                            <span className="stop-distance">
                              {formatDistance(legDistance, units)} from start
                            </span>
                          )}
                        </div>
                        {isTarget && (
                          <span className="stop-target-note">
                            <Icon name="sun" size={12} /> planning around this stop
                          </span>
                        )}
                      </div>
                      <div className="stop-tools">
                        <button
                          className={`mini-btn${isTarget ? ' is-active' : ''}`}
                          onClick={() => onSelectPin(pin.id)}
                          aria-label="Plan around this stop"
                          title="Plan around this stop"
                        >
                          <Icon name="target" size={15} />
                        </button>
                        <button
                          className="mini-btn"
                          onClick={() => onRemovePin(pin.id)}
                          aria-label={`Remove stop ${index + 1}`}
                          title="Remove"
                        >
                          <Icon name="trash" size={15} />
                        </button>
                        <button
                          className="mini-btn"
                          onClick={() => onReorder(pin.id, -1)}
                          disabled={index === 0}
                          aria-label={`Move stop ${index + 1} up`}
                          title="Move up"
                        >
                          <Icon name="up" size={15} />
                        </button>
                        <button
                          className="mini-btn"
                          onClick={() => onReorder(pin.id, 1)}
                          disabled={index === pins.length - 1}
                          aria-label={`Move stop ${index + 1} down`}
                          title="Move down"
                        >
                          <Icon name="down" size={15} />
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ol>

              <div className="stops-foot">
                <div>
                  {total != null && (
                    <span>
                      Route <strong>{formatDistance(total, units)}</strong>{' '}
                      <span className="muted">{routed ? '· roads & trails' : '· map estimate'}</span>
                    </span>
                  )}
                </div>
                <div className="row row--gap">
                  <button className="link-btn" onClick={onFit}>
                    Fit map
                  </button>
                  {confirmClearStops ? (
                    <span className="confirm">
                      Clear all?
                      <button className="link-btn danger" onClick={() => { onClearPins(); setConfirmClearStops(false) }}>
                        Yes
                      </button>
                      <button className="link-btn" onClick={() => setConfirmClearStops(false)}>
                        No
                      </button>
                    </span>
                  ) : (
                    <button className="link-btn muted" onClick={() => setConfirmClearStops(true)}>
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          <div className="waypoints-divider" />

          <div className="card-head">
            <div className="card-head__search">
              <div className="search-input-group">
                <Icon name="search" size={16} />
                <input
                  className="search-input"
                  placeholder="Search location..."
                  value={searchQuery}
                  onChange={handleSearch}
                  onKeyDown={handleSearchKeyDown}
                />
              </div>
              {isSearching && <span className="loading-spinner" />}
            </div>
            <button className="btn btn--small btn--accent" onClick={onAddStop}>
              <Icon name="plus" size={15} /> Add
            </button>
          </div>

          {searchError && <p className="hint" style={{ color: 'var(--danger)' }}>{searchError}</p>}
          {searchResults.length > 0 && (
            <div className="search-results">
              {searchResults.map((res, i) => (
                <button
                  key={i}
                  className="search-result-item"
                  onClick={() => selectSearchResult(res)}
                >
                  {res.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )

  /* ---------- Places section ---------- */
  const renderPlaces = () => (
    <div className="waypoints-section">
      <div className="waypoints-section__head" onClick={() => setPlacesOpen(!placesOpen)}>
        <h3 className="waypoints-section__title">
          <Icon name="bookmark" size={16} /> Saved Places
          {places.length > 0 && <span className="count-pill">{places.length}</span>}
        </h3>
        <Icon name={placesOpen ? 'up' : 'down'} size={16} className="waypoints-section__chevron" />
      </div>

      {placesOpen && (
        <div className="waypoints-section__body">
          {places.length === 0 ? (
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
          ) : (
            <>
              <ol className="stop-list">
                {places.map((place, index) => {
                  const meta = PLACE_KIND_META[place.kind] || PLACE_KIND_META.other
                  const distance = location ? formatDistance(haversine(location, place), units) : null
                  const isSelected = place.id === selectedPlaceId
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
                            {Object.entries(PLACE_KIND_META).map(([value, m]) => (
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
                          onClick={() => onUpdatePlace(place.id, { name: place.name })} // trigger edit mode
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
                  {confirmClearPlaces ? (
                    <span className="confirm">
                      Clear all?
                      <button className="link-btn danger" onClick={() => { onRemovePlace('__ALL__'); setConfirmClearPlaces(false) }}>
                        Yes
                      </button>
                      <button className="link-btn" onClick={() => setConfirmClearPlaces(false)}>
                        No
                      </button>
                    </span>
                  ) : (
                    <button className="link-btn muted" onClick={() => setConfirmClearPlaces(true)}>
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          <button className="btn btn--small btn--soft" onClick={onAddPlace}>
            <Icon name="plus" size={15} /> Add place manually
          </button>
        </div>
      )}
    </div>
  )

  return (
    <section className="card waypoints-card">
      <div className="waypoints-header">
        <h2>
          <Icon name="pin" size={18} /> Waypoints
        </h2>
        <div className="waypoints-header__actions">
          <button className="btn btn--small btn--accent" onClick={onAddStop}>
            <Icon name="plus" size={15} /> Add Stop
          </button>
        </div>
      </div>

      {renderStops()}
      <div className="waypoints-divider--major" />
      {renderPlaces()}
    </section>
  )
}