import { compass } from '../lib/geo'

export default function CompassRose({ sunAzimuth, targetBearing, color = '#ffb44d', size = 150 }) {
  const c = 60
  const hasSun = Number.isFinite(sunAzimuth)
  const hasTarget = Number.isFinite(targetBearing)
  return (
    <svg
      className="compass"
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={
        hasSun
          ? `Sun direction ${Math.round(sunAzimuth)} degrees, ${compass(sunAzimuth)}${
              hasTarget ? `, target direction ${Math.round(targetBearing)} degrees` : ''
            }`
          : 'Compass'
      }
    >
      <circle cx={c} cy={c} r="52" className="compass__face" />
      <circle cx={c} cy={c} r="44" className="compass__ring" />
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
        <line
          key={deg}
          x1={c}
          y1="9"
          x2={c}
          y2={deg % 90 === 0 ? 15 : 12}
          className="compass__tick"
          transform={`rotate(${deg} ${c} ${c})`}
        />
      ))}
      {[
        ['N', 0],
        ['E', 90],
        ['S', 180],
        ['W', 270]
      ].map(([label, deg]) => {
        const rad = ((deg - 90) * Math.PI) / 180
        return (
          <text
            key={label}
            x={c + Math.cos(rad) * 34}
            y={c + Math.sin(rad) * 34 + 3.5}
            className="compass__label"
            textAnchor="middle"
          >
            {label}
          </text>
        )
      })}

      {hasSun && (
        <g transform={`rotate(${sunAzimuth} ${c} ${c})`} className="compass__sun">
          <line x1={c} y1={c} x2={c} y2="22" stroke={color} strokeWidth="3" strokeLinecap="round" />
          <circle cx={c} cy="18" r="6" fill={color} />
          <circle cx={c} cy="18" r="10" fill={color} opacity="0.18" />
        </g>
      )}

      {hasTarget && (
        <g transform={`rotate(${targetBearing} ${c} ${c})`} className="compass__target">
          <path d="M60 27 L65 39 L60 37 L55 39 Z" fill="#8fb4ff" />
        </g>
      )}

      <circle cx={c} cy={c} r="3.5" className="compass__center" />
    </svg>
  )
}
