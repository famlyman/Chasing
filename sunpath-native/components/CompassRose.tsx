/** CompassRose component - SVG compass with sun ray and travel bearing */

import React from 'react'
import { View, StyleSheet, Dimensions } from 'react-native'
import Svg, { Circle, Line, Path, Text as SvgText, G, Defs, RadialGradient, Stop } from 'react-native-svg'
import { Colors } from '@/components/ui/Colors'

const { width: SCREEN_WIDTH } = Dimensions.get('window')
const SIZE = Math.min(SCREEN_WIDTH - 48, 280)
const RADIUS = SIZE / 2

interface CompassRoseProps {
  heading: number | null           // Device heading (0-360, North = 0)
  bearing: number | null           // Travel bearing to next waypoint
  sunAzimuth: number | null        // Sun azimuth for current event
  event: 'sunrise' | 'sunset'
  animated?: boolean
}

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']

export function CompassRose({
  heading = 0,
  bearing = null,
  sunAzimuth = null,
  event = 'sunrise',
  animated = true,
}: CompassRoseProps) {
  const eventColor = event === 'sunrise' ? Colors.sunrise : Colors.sunset

  // Calculate rotations - heading defaults to 0 if null
  const safeHeading = heading ?? 0
  const headingRad = (safeHeading * Math.PI) / 180
  const bearingRad = bearing != null ? (bearing * Math.PI) / 180 : null
  const sunRad = sunAzimuth != null ? (sunAzimuth * Math.PI) / 180 : null

  return (
    <View style={styles.container}>
      <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <Defs>
          <RadialGradient id="compassBg" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
            <Stop offset="0%" stopColor={Colors.card} />
            <Stop offset="100%" stopColor={Colors.bg} />
          </RadialGradient>
          <RadialGradient id="compassRing" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
            <Stop offset="0%" stopColor={Colors.border} />
            <Stop offset="100%" stopColor={Colors.muted} />
          </RadialGradient>
        </Defs>

        {/* Background */}
        <Circle cx={RADIUS} cy={RADIUS} r={RADIUS - 2} fill="url(#compassBg)" stroke="url(#compassRing)" strokeWidth={2} />

        {/* Cardinal directions - outer ring */}
        <G rotation={-headingRad} origin={RADIUS} originY={RADIUS}>
          {CARDINALS.map((dir, i) => {
            const angle = (i * 45 * Math.PI) / 180
            const isCardinal = i % 2 === 0
            const r = RADIUS - (isCardinal ? 28 : 36)
            const labelR = RADIUS - (isCardinal ? 14 : 22)
            const x = RADIUS + r * Math.sin(angle)
            const y = RADIUS - r * Math.cos(angle)
            const lx = RADIUS + labelR * Math.sin(angle)
            const ly = RADIUS - labelR * Math.cos(angle)

            return (
              <G key={dir}>
                <Line
                  x1={RADIUS}
                  y1={RADIUS}
                  x2={x}
                  y2={y}
                  stroke={isCardinal ? Colors.text : Colors.muted}
                  strokeWidth={isCardinal ? 1.5 : 1}
                  opacity={isCardinal ? 0.6 : 0.3}
                />
                <SvgText
                  x={lx}
                  y={ly + 4}
                  textAnchor="middle"
                  alignmentBaseline="middle"
                  fontSize={isCardinal ? 14 : 10}
                  fontWeight={isCardinal ? '700' : '500'}
                  fill={isCardinal ? Colors.text : Colors.muted}
                  opacity={isCardinal ? 0.9 : 0.5}
                >
                  {dir}
                </SvgText>
              </G>
            )
          })}

          {/* Degree markers every 10° */}
          {...Array.from({ length: 36 }).map((_, i) => {
            if (i % 4.5 === 0) return null // Skip cardinals
            const angle = (i * 10 * Math.PI) / 180
            const r1 = RADIUS - 20
            const r2 = RADIUS - 12
            const x1 = RADIUS + r1 * Math.sin(angle)
            const y1 = RADIUS - r1 * Math.cos(angle)
            const x2 = RADIUS + r2 * Math.sin(angle)
            const y2 = RADIUS - r2 * Math.cos(angle)
            return (
              <Line
                key={`deg-${i}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={Colors.muted}
                strokeWidth={0.5}
                opacity={0.3}
              />
            )
          })}
        </G>

        {/* Sun ray */}
        {sunRad != null && (
          <G rotation={-headingRad} origin={RADIUS} originY={RADIUS}>
            <Line
              x1={RADIUS}
              y1={RADIUS}
              x2={RADIUS + (RADIUS - 30) * Math.sin(sunRad)}
              y2={RADIUS - (RADIUS - 30) * Math.cos(sunRad)}
              stroke={eventColor}
              strokeWidth={3}
              strokeOpacity={0.8}
              strokeDasharray="8,4"
            />
            {/* Sun icon at end of ray */}
            <Circle
              cx={RADIUS + (RADIUS - 35) * Math.sin(sunRad)}
              cy={RADIUS - (RADIUS - 35) * Math.cos(sunRad)}
              r={10}
              fill={eventColor}
              opacity={0.9}
            />
          </G>
        )}

        {/* Travel bearing arrow */}
        {bearingRad != null && (
          <G rotation={-headingRad} origin={RADIUS} originY={RADIUS}>
            {/* Arrow shaft */}
            <Line
              x1={RADIUS}
              y1={RADIUS}
              x2={RADIUS + (RADIUS - 50) * Math.sin(bearingRad)}
              y2={RADIUS - (RADIUS - 50) * Math.cos(bearingRad)}
              stroke={Colors.green}
              strokeWidth={4}
              strokeOpacity={0.9}
            />
            {/* Arrow head */}
            <Path
              d={`
                M ${RADIUS + (RADIUS - 50) * Math.sin(bearingRad)} ${RADIUS - (RADIUS - 50) * Math.cos(bearingRad)}
                L ${RADIUS + (RADIUS - 65) * Math.sin(bearingRad - 0.35)} ${RADIUS - (RADIUS - 65) * Math.cos(bearingRad - 0.35)}
                L ${RADIUS + (RADIUS - 65) * Math.sin(bearingRad + 0.35)} ${RADIUS - (RADIUS - 65) * Math.cos(bearingRad + 0.35)}
                Z
              `}
              fill={Colors.green}
              opacity={0.9}
            />
            {/* Distance label would go here if we had it */}
          </G>
        )}

        {/* Center dot */}
        <Circle cx={RADIUS} cy={RADIUS} r={6} fill={Colors.text} opacity={0.8} />
        <Circle cx={RADIUS} cy={RADIUS} r={3} fill={Colors.accent} />

        {/* Heading numeric */}
        <SvgText
          x={RADIUS}
          y={RADIUS + 45}
          textAnchor="middle"
          alignmentBaseline="middle"
          fontSize={20}
          fontWeight="700"
          fill={Colors.text}
          fontFamily="monospace"
        >
          {Math.round(safeHeading).toString().padStart(3, '0')}°
        </SvgText>

        {/* Bearing indicator */}
        {bearingRad != null && (
          <SvgText
            x={RADIUS}
            y={RADIUS + 70}
            textAnchor="middle"
            alignmentBaseline="middle"
            fontSize={12}
            fontWeight="600"
            fill={Colors.green}
          >
            → {Math.round(bearing!)}°
          </SvgText>
        )}

        {/* Sun indicator */}
        {sunRad != null && (
          <SvgText
            x={RADIUS}
            y={RADIUS + 95}
            textAnchor="middle"
            alignmentBaseline="middle"
            fontSize={12}
            fontWeight="600"
            fill={eventColor}
          >
            ☀ {Math.round(sunAzimuth!)}°
          </SvgText>
        )}
      </Svg>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
})