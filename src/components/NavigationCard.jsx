import { formatDistance, formatDuration } from '../lib/geo'
import Icon from './Icons'

export const MANEUVER_ICON = {
  left: 'turn-left',
  right: 'turn-right',
  straight: 'straight',
  uturn: 'uturn',
  roundabout: 'roundabout',
  arrive: 'arrive',
  depart: 'depart'
}

export function maneuverIconName(step) {
  return MANEUVER_ICON[step?.icon] || 'straight'
}

export default function NavigationCard({
  nav,
  units,
  speakOn,
  error,
  onToggleSpeak,
  onStop,
  onReroute
}) {
  if (!nav?.active) return null

  const step = nav.step || {}
  const following = nav.route?.steps?.[nav.stepIndex + 1]
  const total = nav.route?.distance || 0
  const remaining = Math.max(0, nav.remaining ?? total)
  const progress = total > 0 ? Math.min(1, Math.max(0, (total - remaining) / total)) : 0
  const arrived = nav.arrived
  const heading =
    arrived
      ? 'You have reached your stop'
      : step.type === 'arrive'
        ? 'Continue to your stop'
        : step.instruction || 'Continue'
  const thenText =
    following && !arrived
      ? following.type === 'arrive'
        ? 'Then arrive at your stop'
        : following.instruction
          ? `Then ${following.instruction.charAt(0).toLowerCase()}${following.instruction.slice(1)}`
          : null
      : null

  return (
    <section className="card nav-card">
      <div className="card-head">
        <h2>
          <Icon name="compass" size={18} /> Turn-by-turn
        </h2>
        <span className="rec-pill nav-pill">
          <span className="rec-dot" /> {error ? 'GPS OFF' : 'LIVE'}
        </span>
      </div>

      <div className="nav-now">
        <span className={`nav-arrow${arrived ? ' is-arrived' : ''}`}>
          <Icon name={arrived ? 'arrive' : maneuverIconName(step)} size={30} />
        </span>
        <div className="nav-now__body">
          <span className="nav-now__distance">
            {arrived ? 'Arrived' : formatDistance(nav.distanceToStep ?? 0, units)}
          </span>
          <strong>{heading}</strong>
          {thenText && (
            <span className="nav-now__then">{thenText}</span>
          )}
        </div>
      </div>

      <div className="nav-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
        <span style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>

      <div className="nav-stats">
        <div className="nav-stat">
          <span className="nav-stat__value">{formatDistance(remaining, units)}</span>
          <span className="nav-stat__label">Remaining</span>
        </div>
        <div className="nav-stat">
          <span className="nav-stat__value">{formatDuration(nav.remainingMin || 0)}</span>
          <span className="nav-stat__label">To go</span>
        </div>
        <div className="nav-stat">
          <span className="nav-stat__value">{Math.round(progress * 100)}%</span>
          <span className="nav-stat__label">Done</span>
        </div>
      </div>

      {error ? (
        <div className="notice notice--error">
          <Icon name="info" size={16} />
          <p>{error}</p>
        </div>
      ) : arrived ? (
        <div className="notice notice--warm">
          <Icon name="info" size={16} />
          <p>You have reached the stop. End travel when you are ready.</p>
        </div>
      ) : nav.offRoute ? (
        <div className="notice notice--error">
          <Icon name="info" size={16} />
          <p>You are off the planned route. Recalculate from where you are.</p>
        </div>
      ) : null}

      <div className="row row--gap row--end nav-actions">
        <button
          className="btn btn--small btn--soft"
          onClick={onToggleSpeak}
          aria-pressed={speakOn}
          title={speakOn ? 'Turn voice guidance off' : 'Turn voice guidance on'}
        >
          <Icon name={speakOn ? 'speaker' : 'speaker-off'} size={16} />
          {speakOn ? 'Voice on' : 'Voice off'}
        </button>
        <button className="btn btn--small btn--soft" onClick={onReroute} disabled={nav.rerouting}>
          <Icon name="refresh" size={16} />
          {nav.rerouting ? 'Recalculating…' : 'Recalculate'}
        </button>
        <button className="btn btn--small btn--danger" onClick={onStop}>
          <Icon name="stop" size={16} /> End travel
        </button>
      </div>

      <p className="hint">
        Keep this screen open for live guidance. Distances are updated from your GPS;
        voice uses your device's speech engine.
      </p>
    </section>
  )
}
