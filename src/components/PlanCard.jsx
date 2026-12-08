import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MODES } from '../lib/storage'
import { getEvent } from '../lib/sun'
import { geocode } from '../lib/geocoding'
import {
  angleDiff,
  bearing,
  compass,
  formatClock,
  formatDistance,
  formatDuration,
  formatSpeed,
  haversine,
  localDateISO
} from '../lib/geo'
import { distanceToPin } from '../lib/routing'
import Icon from './Icons'
import CompassRose from './CompassRose'
import NavigationCard, { maneuverIconName } from './NavigationCard'
import ElevationSparkline from './ElevationSparkline'
import { formatWeatherSummary, getWeatherIcon } from '../lib/weather'

function useNow(interval = 30000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), interval)
    return () => clearInterval(id)
  }, [interval])
  return now
}

export default function PlanCard({
  sun,
  event,
  location,
  pins,
  places,
  selectedPinId,
  onSelectPin,
  prefs,
  onPrefsChange,
  onAddStop,
  onAddStopAt,
  onUseLocation,
  locating,
  route,
  nav,
  navError,
  onStartNavigation,
  onStopNavigation,
  onReroute,
  onToggleDirections,
  onToggleSpeak,
  onRetryRoute,
  weather
}) {
  const now = useNow()
  const data = sun.data
  const tz = data?.tzid
  const info = getEvent(data, event)

  const pin =
    pins.find((p) => p.id === selectedPinId) || pins[pins.length - 1] || null
  const mode = MODES[prefs.mode] || MODES.walk
  const straight = location && pin ? haversine(location, pin) : null
  const straightDistance = straight != null ? straight * mode.routeFactor : null
  const targetIndex = pin ? pins.findIndex((p) => p.id === pin.id) : -1
  const routed =
    route?.data && route.data.mode === prefs.mode && targetIndex >= 0
      ? distanceToPin(route.data, targetIndex)
      : null
  const distance = routed ? routed.distance : straightDistance
  // The router already applies posted speed limits, path surfaces and legal
  // access, so use its duration. Without directions, fall back to a typical
  // pace for the chosen travel mode.
  const travelMin = routed
    ? routed.duration / 60
    : distance != null && mode.speedMph > 0
      ? ((distance / 1609.344) / mode.speedMph) * 60
      : null
  const routeData = route?.data
  const routeAvgSpeed =
    routeData?.distance > 0 && routeData?.duration > 0
      ? routeData.distance / 1000 / (routeData.duration / 3600)
      : null

  const eventMs = info.time ? new Date(info.time).getTime() : null
  const leaveMs =
    eventMs != null && travelMin != null
      ? eventMs - (travelMin + Number(prefs.bufferMin || 0)) * 60000
      : null
  const targetBearing = location && pin ? bearing(location, pin) : null
  const diff =
    targetBearing != null && info.azimuth != null
      ? angleDiff(info.azimuth, targetBearing)
      : null
  const isToday = data ? data.date === localDateISO(new Date(), tz) : false

  let countdown = null
  if (eventMs != null) {
    if (now > eventMs) {
      countdown = `${info.label} has passed for this date`
    } else if (leaveMs != null && now < leaveMs) {
      countdown = `Leave in ${formatDuration((leaveMs - now) / 60000)}`
    } else if (leaveMs != null) {
      countdown = `Leave now · ${formatDuration((eventMs - now) / 60000)} until ${info.verb}`
    } else {
      countdown = `${formatDuration((eventMs - now) / 60000)} until ${info.verb}`
    }
  }

  let advice = null
  if (diff != null) {
    const deg = Math.round(Math.abs(diff))
    if (deg <= 12) {
      advice = `The sun will ${info.verb} almost straight ahead — only ${deg}° off your direction of travel.`
    } else if (deg <= 90) {
      advice = `The sun will ${info.verb} ${deg}° to your ${diff < 0 ? 'left' : 'right'}.`
    } else {
      advice = `The sun will ${info.verb} behind you from this stop (${deg}° off your direction of travel). Pick a stop facing ${Math.round(info.azimuth)}° ${compass(info.azimuth)} for a full view.`
    }
  }

  /* ---------- destination picker (combobox with search + tap-map) ---------- */
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [showPicker, setShowPicker] = useState(false)
  const [tapMapMode, setTapMapMode] = useState(false)
  const [pickerPosition, setPickerPosition] = useState({ top: 0, left: 0, width: 0 })
  const searchRef = useRef({ id: 0, timer: null, controller: null })
  const pickerRef = useRef(null)
  const closeTimerRef = useRef(null)
  const targetComboboxRef = useRef(null)

  const openPicker = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    if (typeof window !== 'undefined' && import.meta.env.PROD) {
      console.log('[PlanCard] openPicker called, showPicker will be true')
    }
    // Calculate picker position from combobox
    if (targetComboboxRef.current) {
      const rect = targetComboboxRef.current.getBoundingClientRect()
      setPickerPosition({ top: rect.bottom + 6, left: rect.left, width: rect.width })
    }
    setShowPicker(true)
  }

  const closePicker = (delay = 300) => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    closeTimerRef.current = setTimeout(() => setShowPicker(false), delay)
  }

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  // Force Vercel rebuild marker: v1.3.5
  if (typeof window !== 'undefined' && import.meta.env.PROD) {
    console.log('[PlanCard] v1.3.5 loaded')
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
    if (text.length < 2) {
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
    const timer = setTimeout(() => requestSearch(text), 300)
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
    closePicker(0)
  }

  const handleTapMapPick = () => {
    setTapMapMode(true)
    closePicker(0)
    onAddStop()
  }

  return (
    <section className="card plan-card">
      <div className="card-head">
        <h2>
          <Icon name="clock" size={18} /> Leave-by plan
        </h2>
        <button
          className="chip-btn"
          onClick={() =>
            onPrefsChange({ units: prefs.units === 'metric' ? 'imperial' : 'metric' })
          }
          title="Switch units"
        >
          {prefs.units === 'metric' ? 'km' : 'mi'}
        </button>
      </div>

      {!location ? (
        <div className="empty-block">
          <p>Set a start point first, then pick a stop to see when to leave.</p>
          <button className="btn btn--soft" onClick={onUseLocation} disabled={locating}>
            <Icon name="locate" size={16} />
            {locating ? 'Finding you…' : 'Use my location'}
          </button>
        </div>
      ) : !data ? (
        <p className="muted small">Waiting for sun times…</p>
      ) : !info.time ? (
        <p className="muted small">There is no {info.label.toLowerCase()} on this date at this place.</p>
      ) : (
        <>
          <div className="target-row">
            <label className="target-row__label" htmlFor="target-stop">
              <Icon name="pin" size={14} /> Viewing stop
            </label>
            <div className="target-combobox" role="combobox" aria-expanded={showPicker} ref={targetComboboxRef}>
              <input
                id="target-stop"
                type="text"
                className="target-combobox__input"
                value={searchQuery || (pin ? pin.name : '')}
                placeholder={pins.length ? 'Search or pick a stop…' : 'Search places or tap map to pick…'}
                onChange={handleSearch}
                onKeyDown={handleSearchKeyDown}
                onFocus={openPicker}
                onClick={openPicker}
                onMouseDown={openPicker}
                onBlur={(e) => closePicker(300)}
                readOnly={tapMapMode}
                autoComplete="off"
                spellCheck="false"
              />
              {tapMapMode && (
                <span className="target-combobox__badge" onClick={(e) => { e.stopPropagation(); setTapMapMode(false); cancelClose(); }}>
                  <Icon name="x" size={12} /> Tap map to pick
                </span>
              )}
              <button
                type="button"
                className="target-combobox__toggle"
                onClick={(e) => { e.stopPropagation(); showPicker ? closePicker(0) : openPicker(); }}
                aria-label={showPicker ? 'Close destination picker' : 'Open destination picker'}
                aria-expanded={showPicker}
              >
                <Icon name={showPicker ? 'up' : 'down'} size={16} />
              </button>
            </div>
          </div>

          {showPicker && createPortal(
            <div
              className="target-picker"
              ref={pickerRef}
              onMouseDown={cancelClose}
              onTouchStart={cancelClose}
              onMouseEnter={cancelClose}
              onMouseLeave={() => closePicker(150)}
              style={{
                position: 'fixed',
                top: pickerPosition.top,
                left: pickerPosition.left,
                width: pickerPosition.width,
                zIndex: 9999
              }}
            >
              {pins.length > 0 && (
                <div className="target-picker__section">
                  <span className="target-picker__heading">Trip stops</span>
                  {pins.map((p, i) => (
                    <button
                      key={p.id}
                      className={`target-picker__item${p.id === pin?.id ? ' is-selected' : ''}`}
                      onClick={() => {
                        onSelectPin(p.id)
                        closePicker(0)
                        setSearchQuery(p.name)
                      }}
                    >
                      {p.name || `Stop ${i + 1}`}
                    </button>
                  ))}
                </div>
              )}

              {places.length > 0 && (
                <div className="target-picker__section">
                  <span className="target-picker__heading">Saved places</span>
                  {places.map((place, i) => (
                    <button
                      key={place.id}
                      className="target-picker__item"
                      onClick={() => {
                        onAddStopAt?.({ lat: place.lat, lng: place.lng, name: place.name, kind: place.kind, note: place.note })
                        closePicker(0)
                        setSearchQuery(place.name)
                      }}
                    >
                      {place.name}
                    </button>
                  ))}
                </div>
              )}

              <div className="target-picker__section">
                <span className="target-picker__heading">Search places</span>
                {isSearching && <span className="loading-spinner" style={{ marginLeft: 'auto' }} />}
                {searchError && <div className="target-picker__error">{searchError}</div>}
                {searchResults.map((res, i) => (
                  <button
                    key={i}
                    className="target-picker__item"
                    onClick={() => selectSearchResult(res)}
                  >
                    {res.name}
                  </button>
                ))}
                {!searchResults.length && !isSearching && searchQuery.length >= 2 && (
                  <div className="target-picker__empty">No places found for "{searchQuery}"</div>
                )}
              </div>

              <div className="target-picker__section">
                <button
                  className={`target-picker__action${tapMapMode ? ' is-active' : ''}`}
                  onClick={handleTapMapPick}
                >
                  <Icon name={tapMapMode ? 'check' : 'map-pin'} size={14} />
                  {tapMapMode ? 'Tap map to pick location…' : 'Tap map to pick a spot'}
                </button>
                {tapMapMode && (
                  <p className="target-picker__hint">
                    Tap anywhere on the map to drop a viewing stop. Tap the badge above to cancel.
                  </p>
                )}
              </div>
            </div>,
            document.body
          )}

          {nav?.active && (
            <NavigationCard
              nav={nav}
              units={prefs.units}
              speakOn={prefs.speak !== false}
              error={navError}
              onToggleSpeak={onToggleSpeak}
              onStop={onStopNavigation}
              onReroute={onReroute}
            />
          )}

          <div className="leave-card" style={{ '--event-color': info.color }}>
            <div className="leave-card__top">
              <span className="leave-card__eyebrow">
                {info.label} {formatClock(info.time, tz)}
              </span>
              {countdown && <span className="leave-card__count">{countdown}</span>}
            </div>
            {leaveMs != null ? (
              <>
                <div className="leave-card__time">
                  Leave by <strong>{formatClock(new Date(leaveMs).toISOString(), tz, true)}</strong>
                </div>
                <div className="leave-card__meta">
                  {formatDuration(travelMin)} {mode.label.toLowerCase()} ·{' '}
                  {formatDistance(distance, prefs.units)} · {prefs.bufferMin} min buffer
                </div>
                <div className="leave-card__meta muted">
                  {routed ? 'Routed roads & trails' : 'Straight-line estimate'}
                  {routed ? ` · ${route.data.provider}` : ` × ${mode.routeFactor} factor`}
                </div>
              </>
            ) : (
              <div className="leave-card__meta">
                Add a viewing stop to calculate your leave time.
              </div>
            )}
            {!isToday && (
              <div className="leave-card__meta muted">Planning for {data.date}</div>
            )}
          </div>

          {/* Weather at event time */}
          {weather?.data && (
            <div className="weather-card">
              <div className="weather-card__header">
                <span className="weather-card__title">Weather at {event}</span>
                {weather.loading && <span className="weather-card__loading">Loading…</span>}
              </div>
              {weather.error ? (
                <div className="weather-card__error">{weather.error}</div>
              ) : (
                <div className="weather-card__details">
                  <div className="weather-card__main">
                    <Icon name={getWeatherIcon(weather.data.weatherCode)} size={32} className="weather-card__icon" />
                    <div className="weather-card__temp">
                      {formatWeatherSummary(weather.data, prefs.units)?.temp || '—'}
                    </div>
                    <div className="weather-card__condition">
                      {formatWeatherSummary(weather.data, prefs.units)?.condition || '—'}
                    </div>
                  </div>
                  <div className="weather-card__stats">
                    <div className="weather-card__stat">
                      <Icon name="droplet" size={14} />
                      <span>{formatWeatherSummary(weather.data, prefs.units)?.precip || '—'} rain</span>
                    </div>
                    <div className="weather-card__stat">
                      <Icon name="wind" size={14} />
                      <span>{formatWeatherSummary(weather.data, prefs.units)?.wind || '—'}</span>
                    </div>
                    <div className="weather-card__stat">
                      <Icon name="cloud" size={14} />
                      <span>{weather.data.cloudCover != null ? `${weather.data.cloudCover}%` : '—'} clouds</span>
                    </div>
                    {weather.data.visibility != null && (
                      <div className="weather-card__stat">
                        <Icon name="eye" size={14} />
                        <span>{(weather.data.visibility / 1000).toFixed(1)} km vis</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {pin && (
            <div className="route-block">
              <div className="route-block__head">
                <span>
                  <Icon name="route" size={15} /> Directions
                </span>
                <button
                  className={`chip-btn${prefs.routing === false ? '' : ' is-on'}`}
                  onClick={onToggleDirections}
                  aria-pressed={prefs.routing !== false}
                  title={
                    prefs.routing === false
                      ? 'Use real roads and trails'
                      : 'Use straight-line estimates'
                  }
                >
                  {prefs.routing === false ? 'Off' : 'On'}
                </button>
              </div>

              {prefs.routing === false ? (
                <p className="hint">
                  Using straight-line estimates. Turn directions on to follow real roads and
                  trails between your points.
                </p>
              ) : route?.status === 'error' ? (
                <div className="notice notice--error">
                  <Icon name="info" size={15} />
                  <p>{route.error}</p>
                  <button className="btn btn--small btn--soft" onClick={onRetryRoute}>
                    <Icon name="refresh" size={14} /> Try again
                  </button>
                </div>
              ) : route?.data ? (
                <>
                  <p className="hint">
                    {formatDistance(route.data.distance, prefs.units)} ·{' '}
                    {formatDuration(route.data.duration / 60)}
                    {routeAvgSpeed != null
                      ? ` · ${formatSpeed(routeAvgSpeed, prefs.units)} avg`
                      : ''}{' '}
                    via {route.data.provider}
                    {route.status === 'loading' ? ' · updating…' : ''}
                  </p>
                  {route.data.summary && (
                    <p className="hint route-summary">Route: {route.data.summary}</p>
                  )}
                  {route.data.elevation && route.data.elevation.length >= 2 && route.data.cumulative && (
                    <div className="elevation-block">
                      <ElevationSparkline
                        elevation={route.data.elevation}
                        cumulative={route.data.cumulative}
                        width={320}
                        height={60}
                      />
                    </div>
                  )}
                </>
              ) : (
                <p className="hint">
                  {route?.status === 'loading'
                    ? 'Finding the best route…'
                    : 'Preparing directions…'}
                </p>
              )}

              <p className="hint route-privacy">
                Directions send your waypoints to open routing services (Valhalla, with FOSSGIS as fallback). Turn them
                off to keep everything on this device.
              </p>

              {/* Time-aware routing: arrival time */}
          {prefs.routing !== false && (
            <div className="time-aware-row">
              <label className="time-aware-label">
                <Icon name="clock" size={14} /> Arrive by
              </label>
              <input
                type="datetime-local"
                className="time-aware-input"
                value={prefs.arriveBy ? prefs.arriveBy.slice(0, 16) : ''}
                onChange={(e) => onPrefsChange({ arriveBy: e.target.value || null })}
                title="Set arrival time for time-aware routing (uses real-time traffic if available)"
              />
            </div>
          )}

          {prefs.routing !== false && route?.data && route.data.mode === prefs.mode && (
                <details className="directions">
                  <summary>
                    {route.data.steps.length} turn-by-turn{' '}
                    {route.data.steps.length === 1 ? 'step' : 'steps'}
                  </summary>
                  <ol className="directions-list">
                    {route.data.steps.map((step, index) => (
                      <li key={index} className={step.type === 'arrive' ? 'is-arrive' : ''}>
                        <span className="directions-list__icon">
                          <Icon name={maneuverIconName(step)} size={14} />
                        </span>
                        <span className="directions-list__text">{step.instruction}</span>
                        {step.distance > 1 && (
                          <span className="directions-list__dist">
                            {formatDistance(step.distance, prefs.units)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                </details>
              )}

              {prefs.routing !== false && route?.data && route.data.mode === prefs.mode && !nav?.active && (
                <button className="btn btn--block btn--accent" onClick={onStartNavigation}>
                  <Icon name="play" size={17} />
                  Start Trip
                </button>
              )}
            </div>
          )}

          <div className="travel-grid">
            <div className="field">
              <span className="field__label">Travel by</span>
              <div className="segmented" role="group" aria-label="Travel mode">
                {Object.entries(MODES).map(([key, m]) => (
                  <button
                    key={key}
                    className={prefs.mode === key ? 'is-active' : ''}
                    onClick={() => onPrefsChange({ mode: key })}
                    aria-pressed={prefs.mode === key}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="field">
              <span className="field__label">Buffer</span>
              <span className="input-with-unit">
                <select
                  value={prefs.bufferMin}
                  onChange={(e) => onPrefsChange({ bufferMin: Number(e.target.value) })}
                >
                  {[0, 5, 10, 15, 20, 30, 45, 60].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <span>min</span>
              </span>
            </label>
            <p className="hint travel-note">
              {routed
                ? 'Travel time follows the roads, trails and typical speeds along the route.'
                : `Travel time assumes a typical ${mode.label.toLowerCase()} pace. Turn directions on for road speeds.`}
            </p>
          </div>

          {info.azimuth != null && targetBearing != null && (
            <div className="alignment">
              <CompassRose
                sunAzimuth={info.azimuth}
                targetBearing={targetBearing}
                color={info.color}
                size={132}
              />
              <div className="alignment__body">
                <div className="legend">
                  <span>
                    <i className="dot" style={{ background: info.color }} /> Sun {Math.round(info.azimuth)}°{' '}
                    {compass(info.azimuth)}
                  </span>
                  <span>
                    <i className="triangle" /> Route {Math.round(targetBearing)}°{' '}
                    {compass(targetBearing)}
                  </span>
                </div>
                <p>{advice}</p>
                {distance != null && (
                  <p className="hint">
                    {routed
                      ? `Routed distance: ${formatDistance(routed.distance, prefs.units)} along roads and trails.`
                      : `Map estimate: ${formatDistance(straight, prefs.units)} straight line × ${mode.routeFactor} route factor. Trails and roads will differ.`}
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}