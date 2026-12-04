import { dayPhases } from '../lib/sun'
import { formatClock, localDateISO, localMinutes } from '../lib/geo'

const HOUR_LABELS = [0, 6, 12, 18, 24]

export default function SunTimeline({ data }) {
  if (!data) return null
  const phases = dayPhases(data)
  if (!phases.length) return null

  const tz = data.tzid
  const nowMin = localMinutes(new Date().toISOString(), tz)
  const isToday = data.date === localDateISO(new Date(), tz)

  const keyTimes = [
    { iso: data.sunrise, label: 'Rise', kind: 'rise' },
    { iso: data.sunset, label: 'Set', kind: 'set' }
  ].filter((t) => t.iso)

  return (
    <div className="timeline" aria-label="Sun and twilight phases through the day">
      <div className="timeline__bar">
        {phases.map((p, i) => (
          <span
            key={`${p.kind}-${i}`}
            className={`timeline__seg timeline__seg--${p.kind}`}
            style={{
              left: `${(p.start / 1440) * 100}%`,
              width: `${((p.end - p.start) / 1440) * 100}%`
            }}
            title={`${p.label} · ${Math.round(p.end - p.start)} min`}
          />
        ))}
        {keyTimes.map((t) => {
          const m = localMinutes(t.iso, tz)
          if (!Number.isFinite(m)) return null
          return (
            <span
              key={t.kind}
              className={`timeline__pin timeline__pin--${t.kind}`}
              style={{ left: `${(m / 1440) * 100}%` }}
              title={`${t.label} ${formatClock(t.iso, tz)}`}
            />
          )
        })}
        {isToday && Number.isFinite(nowMin) && (
          <span
            className="timeline__now"
            style={{ left: `${(nowMin / 1440) * 100}%` }}
            title="Now"
          />
        )}
      </div>
      <div className="timeline__labels" aria-hidden="true">
        {HOUR_LABELS.map((h) => (
          <span key={h} style={{ left: `${(h / 24) * 100}%` }}>
            {h === 24 ? '24' : String(h).padStart(2, '0')}
          </span>
        ))}
      </div>
    </div>
  )
}
