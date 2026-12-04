import { useEffect, useRef, useState } from 'react'
import { formatDistance, pathLength } from '../lib/geo'
import { geocode } from '../lib/geocoding'
import Icon from './Icons'
import { KIND_META } from './MapView'

export default function StopsCard({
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
  onFit
}) {
  const [confirmClear, setConfirmClear] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const searchRef = useRef({ id: 0, timer: null, controller: null })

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

  return (
    <section className="card">
      <div className="card-head">
        <div className="card-head__title">
          <h2>
            <Icon name="route" size={18} /> Stops
            {pins.length > 0 && <span className="count-pill">{pins.length}</span>}
          </h2>
        </div>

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
              {confirmClear ? (
                <span className="confirm">
                  Clear all?
                  <button className="link-btn danger" onClick={() => { onClearPins(); setConfirmClear(false) }}>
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
        </>
      )}
    </section>
  )
}
