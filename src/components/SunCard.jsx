import { EVENTS, getEvent } from '../lib/sun'
import {
  compass,
  formatClock,
  formatDateLong,
  formatDayLength,
  todayISO
} from '../lib/geo'
import Icon from './Icons'
import SunTimeline from './SunTimeline'

export default function SunCard({
  sun,
  event,
  onEventChange,
  date,
  onDateChange,
  onRetry,
  showMoon = false,
  onToggleMoon,
  showRealtime = false,
  onToggleRealtime
}) {
  const data = sun.data
  const tz = data?.tzid
  const active = getEvent(data, event)
  const other = getEvent(data, event === 'sunrise' ? 'sunset' : 'sunrise')
  const golden = data?.golden_hour?.[event === 'sunrise' ? 'morning' : 'evening']
  const isToday = date === todayISO()

  const shiftDate = (days) => {
    const d = new Date(`${date}T12:00:00`)
    d.setDate(d.getDate() + days)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    onDateChange(`${y}-${m}-${day}`)
  }

  return (
    <section className="card sun-card">
      <div className="card-head">
        <h2>
          <Icon name="sun" size={18} /> Sun
          {sun.cached && <span className="tag tag--quiet">cached</span>}
        </h2>
        <div className="date-nav">
          <button className="icon-btn" onClick={() => shiftDate(-1)} aria-label="Previous day">
            <Icon name="chevron" size={16} className="flip" />
          </button>
          <input
            className="date-input"
            type="date"
            value={date}
            onChange={(e) => e.target.value && onDateChange(e.target.value)}
            aria-label="Trip date"
          />
          <button className="icon-btn" onClick={() => shiftDate(1)} aria-label="Next day">
            <Icon name="chevron" size={16} />
          </button>
        </div>
      </div>
      <div className="card-sub">
        <span>{formatDateLong(date)}</span>
        {!isToday && (
          <button className="link-btn" onClick={() => onDateChange(todayISO())}>
            Today
          </button>
        )}
        {tz && <span className="muted">· {tz.replace(/_/g, ' ')}</span>}
      </div>

      {sun.error && (
        <div className="notice notice--error">
          <Icon name="info" size={17} />
          <div>
            <p>{sun.error}</p>
            <button className="link-btn" onClick={onRetry}>
              Try again
            </button>
          </div>
        </div>
      )}

      {!data && sun.loading && (
        <div className="skeleton-group" aria-label="Loading sun times">
          <div className="skeleton skeleton--tall" />
          <div className="skeleton" />
          <div className="skeleton skeleton--short" />
        </div>
      )}

      {!data && !sun.loading && !sun.error && (
        <div className="empty-block">
          <p>Choose a start point below to see sunrise, sunset and twilight times for that place.</p>
        </div>
      )}

      {data && (
        <>
          {data.sun_status && data.sun_status !== 'normal' && (
            <div className="notice notice--warm">
              <Icon name="info" size={17} />
              <p>
                {data.sun_status === 'polar_night'
                  ? 'The sun stays below the horizon on this date. Twilight may still be visible.'
                  : 'The sun does not set on this date — it stays light all night.'}
              </p>
            </div>
          )}

          <div className="event-switch" role="group" aria-label="Event to plan around">
            {Object.values(EVENTS).map((meta) => {
              const info = getEvent(data, meta.key)
              const selected = event === meta.key
              return (
                <button
                  key={meta.key}
                  className={`event-tile${selected ? ' is-active' : ''}`}
                  style={{ '--event-color': meta.color }}
                  onClick={() => onEventChange(meta.key)}
                  aria-pressed={selected}
                >
                  <span className="event-tile__label">
                    <Icon name={meta.key === 'sunrise' ? 'sunrise' : 'sunset'} size={15} />
                    {meta.label}
                  </span>
                  <strong className="event-tile__time">
                    {formatClock(info.time, tz) || '—'}
                  </strong>
                  <span className="event-tile__az">
                    {info.azimuth != null
                      ? `${Math.round(info.azimuth)}° ${compass(info.azimuth)}`
                      : 'No event'}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Golden hour badges */}
          {golden && golden.begin && golden.end && (
            <div className="golden-badges" style={{ '--event-color': active.color }}>
              <div className="golden-badge">
                <Icon name={event === 'sunrise' ? 'sunrise' : 'sunset'} size={14} />
                <span className="golden-badge__label">Golden hour</span>
                <span className="golden-badge__time">
                  {formatClock(golden.begin, tz)} – {formatClock(golden.end, tz)}
                </span>
              </div>
              <div className="golden-badge">
                <Icon name={event === 'sunrise' ? 'sparkle' : 'moon'} size={14} />
                <span className="golden-badge__label">
                  {event === 'sunrise' ? 'Morning' : 'Evening'} blue hour
                </span>
                <span className="golden-badge__time">
                  {event === 'sunrise'
                    ? `${formatClock(data.nautical_dawn, tz)} – ${formatClock(data.dawn, tz)}`
                    : `${formatClock(data.dusk, tz)} – ${formatClock(data.nautical_dusk, tz)}`}
                </span>
              </div>
            </div>
          )}

          <SunTimeline data={data} />

          <div className="sun-detail-grid">
            <div className="sun-detail">
              <span className="sun-detail__label">
                {event === 'sunrise' ? 'Dawn' : 'Dusk'}
              </span>
              <span className="sun-detail__value">
                {formatClock(data[active.twilightKey], tz)}
              </span>
            </div>
            <div className="sun-detail">
              <span className="sun-detail__label">
                {event === 'sunrise' ? 'First light' : 'Last light'}
              </span>
              <span className="sun-detail__value">
                {formatClock(
                  event === 'sunrise' ? data.first_light : data.last_light,
                  tz
                )}
              </span>
            </div>
            <div className="sun-detail sun-detail--wide">
              <span className="sun-detail__label">Golden hour</span>
              <span className="sun-detail__value">
                {golden ? `${formatClock(golden.begin, tz)} – ${formatClock(golden.end, tz)}` : '—'}
              </span>
            </div>
            <div className="sun-detail">
              <span className="sun-detail__label">Daylight</span>
              <span className="sun-detail__value">{formatDayLength(data.day_length)}</span>
            </div>
            <div className="sun-detail">
              <span className="sun-detail__label">Solar noon</span>
              <span className="sun-detail__value">{formatClock(data.solar_noon, tz)}</span>
            </div>
            <div className="sun-detail sun-detail--wide">
              <span className="sun-detail__label">
                <Icon name="moon" size={13} /> Moon
              </span>
              <span className="sun-detail__value">
                {data.moon_phase || '—'}
                {Number.isFinite(data.moon_illumination)
                  ? ` · ${Math.round(data.moon_illumination)}% lit`
                  : ''}
              </span>
            </div>
            <div className="sun-detail">
              <span className="sun-detail__label">Moonrise</span>
              <span className="sun-detail__value">{formatClock(data.moonrise, tz)}</span>
            </div>
            <div className="sun-detail sun-detail--wide">
              <button
                className={`chip-btn${showMoon ? ' is-on' : ''}`}
                onClick={onToggleMoon}
                aria-pressed={showMoon}
                title="Show moonrise and moonset directions on the map"
              >
                <Icon name="moon" size={13} /> Moon direction {showMoon ? 'on' : 'off'}
              </button>
            </div>
            <div className="sun-detail sun-detail--wide">
              <button
                className={`chip-btn${showRealtime ? ' is-on' : ''}`}
                onClick={onToggleRealtime}
                aria-pressed={showRealtime}
                title="Show current sun and moon position on the map (real-time)"
              >
                <Icon name="sun" size={13} /> Real-time {showRealtime ? 'on' : 'off'}
              </button>
            </div>
          </div>

          <div className="sun-foot">
            <span className="muted">
              {other.label} {formatClock(other.time, tz)} ·{' '}
              {other.azimuth != null ? `${Math.round(other.azimuth)}°` : '—'}
            </span>
            <a
              className="attribution"
              href="https://sunrise-sunset.org"
              target="_blank"
              rel="noreferrer"
            >
              Sun data by Sunrise-Sunset.org
            </a>
          </div>
        </>
      )}
    </section>
  )
}
