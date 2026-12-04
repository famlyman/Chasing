import { useEffect, useState } from 'react'
import { formatDistance, formatDuration, pathLength } from '../lib/geo'
import Icon from './Icons'

export default function TrackCard({
  track,
  active,
  accuracy,
  error,
  units,
  onStart,
  onStop,
  onClear,
  onExport,
  onImport
}) {
  const [now, setNow] = useState(() => Date.now())
  const [sessionStart, setSessionStart] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    if (!active) return undefined
    setSessionStart(Date.now())
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [active])

  const timed = track.filter((p) => Number.isFinite(p.t))
  const first = timed[0]
  const last = timed[timed.length - 1]
  const elapsedMs = active
    ? sessionStart
      ? now - sessionStart
      : 0
    : first && last
      ? last.t - first.t
      : 0
  const distance = pathLength(track)

  return (
    <section className="card">
      <div className="card-head">
        <h2>
          <Icon name="route" size={18} /> Live trail
        </h2>
        {active ? (
          <span className="rec-pill">
            <span className="rec-dot" /> REC
          </span>
        ) : (
          track.length > 0 && <span className="tag">{track.length} points</span>
        )}
      </div>

      {error && (
        <div className="notice notice--error">
          <Icon name="info" size={16} />
          <p>{error}</p>
        </div>
      )}

      <div className="track-stats">
        <div className="track-stat">
          <span className="track-stat__value">{formatDistance(distance, units)}</span>
          <span className="track-stat__label">Distance</span>
        </div>
        <div className="track-stat">
          <span className="track-stat__value">{formatDuration(elapsedMs / 60000)}</span>
          <span className="track-stat__label">Elapsed</span>
        </div>
        <div className="track-stat">
          <span className="track-stat__value">{track.length}</span>
          <span className="track-stat__label">Points</span>
        </div>
      </div>

      <button
        className={`btn btn--block ${active ? 'btn--danger' : 'btn--accent'}`}
        onClick={active ? onStop : onStart}
      >
        <Icon name={active ? 'stop' : 'play'} size={17} />
        {active ? 'Stop recording' : track.length ? 'Resume recording' : 'Start recording'}
      </button>

      <div className="track-status">
        <span>
          {active
            ? Number.isFinite(accuracy)
              ? `GPS accuracy ±${Math.round(accuracy)} m`
              : 'Waiting for GPS…'
            : 'Points are filtered to keep the line smooth.'}
        </span>
        {active && <span className="muted">Screen wake lock on</span>}
      </div>

      <div className="row row--gap row--end">
        <button className="btn btn--small btn--soft" onClick={onImport}>
          <Icon name="upload" size={15} /> Import waypoints
        </button>
        <button className="btn btn--small btn--soft" onClick={onExport} disabled={!track.length}>
          <Icon name="download" size={15} /> Export GPX
        </button>
        {confirmClear ? (
          <span className="confirm">
            Clear trail?
            <button
              className="link-btn danger"
              onClick={() => {
                onClear()
                setConfirmClear(false)
              }}
            >
              Yes
            </button>
            <button className="link-btn" onClick={() => setConfirmClear(false)}>
              No
            </button>
          </span>
        ) : (
          <button
            className="link-btn muted"
            onClick={() => setConfirmClear(true)}
            disabled={!track.length}
          >
            Clear trail
          </button>
        )}
      </div>

      <p className="hint">
        Keep this app open while recording — GPS pauses when the screen is off on some phones.
        Your trail stays on this device unless you choose to share it. GPX files open in most
        hiking and fitness apps.
      </p>
    </section>
  )
}
