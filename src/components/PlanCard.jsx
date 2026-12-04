import { useEffect, useState } from 'react'
import { MODES } from '../lib/storage'
import { getEvent } from '../lib/sun'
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
  selectedPinId,
  onSelectPin,
  prefs,
  onPrefsChange,
  onAddStop,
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
  onRetryRoute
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
            {pins.length ? (
              <>
                <label className="target-row__label" htmlFor="target-stop">
                  <Icon name="pin" size={14} /> Viewing stop
                </label>
                <select
                  id="target-stop"
                  value={pin?.id || ''}
                  onChange={(e) => onSelectPin(e.target.value)}
                >
                  {pins.map((p, i) => (
                    <option key={p.id} value={p.id}>
                      {p.name || `Stop ${i + 1}`}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <span className="field__label">
                  <Icon name="pin" size={14} /> Viewing stop
                </span>
                <button className="link-btn" onClick={onAddStop}>
                  + Add a stop on the map
                </button>
              </>
            )}
          </div>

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
                  Start travel to {pin.name || 'this stop'}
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
