import { useEffect, useRef, useState } from 'react'
import { searchPlaces } from '../lib/search'
import { formatCoords } from '../lib/geo'
import Icon from './Icons'

export default function LocationCard({
  location,
  tz,
  onSetLocation,
  onLocate,
  locating,
  geoError
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      setSearching(false)
      setSearchError('')
      return undefined
    }
    const controller = new AbortController()
    setSearching(true)
    setSearchError('')
    const timer = setTimeout(async () => {
      try {
        const places = await searchPlaces(q, { signal: controller.signal })
        setResults(places)
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setSearchError('Place search is unavailable right now. You can tap the map instead.')
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false)
      }
    }, 1050)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const choose = (place) => {
    onSetLocation({ lat: place.lat, lng: place.lng, label: place.name })
    setQuery('')
    setResults([])
    inputRef.current?.blur()
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>
          <Icon name="target" size={18} /> Start point
        </h2>
        {location && <span className="tag">{formatCoords(location.lat, location.lng)}</span>}
      </div>

      {location ? (
        <p className="location-label">{location.label || 'Dropped pin'}</p>
      ) : (
        <p className="muted small">
          Choose where the trip begins. Your location is only used on this device.
        </p>
      )}

      <div className="search-field">
        <Icon name="search" size={17} />
        <input
          ref={inputRef}
          type="search"
          value={query}
          placeholder="Search a town, park or address"
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search for a start point"
          enterKeyHint="search"
        />
        {searching && <span className="spinner" aria-label="Searching" />}
      </div>

      {searchError && <p className="field-error">{searchError}</p>}

      {results.length > 0 && (
        <ul className="search-results">
          {results.map((place, i) => (
            <li key={`${place.lat}-${place.lng}-${i}`}>
              <button onClick={() => choose(place)}>
                <Icon name="pin" size={15} />
                <span>
                  <strong>{place.name}</strong>
                  <small>{place.detail}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="row row--gap">
        <button className="btn btn--soft grow" onClick={onLocate} disabled={locating}>
          <Icon name="locate" size={17} />
          {locating ? 'Finding you…' : 'Use my location'}
        </button>
        {location && (
          <button className="icon-btn" onClick={() => onSetLocation(null)} aria-label="Clear start point">
            <Icon name="close" size={17} />
          </button>
        )}
      </div>

      {geoError && (
        <div className="notice notice--error">
          <Icon name="info" size={16} />
          <p>{geoError}</p>
        </div>
      )}

      <p className="hint">
        Tip: tap anywhere on the map to drop your start point, then tap “Add stop” to pin
        viewpoints. {tz ? `Times shown in ${tz.replace(/_/g, ' ')}.` : ''}
      </p>
      <a
        className="attribution"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        Place search © OpenStreetMap contributors
      </a>
    </section>
  )
}
