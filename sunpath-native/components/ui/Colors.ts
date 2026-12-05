/** Color palette for Sunpath - Dark theme with warm accents */

export const Colors = {
  // Backgrounds
  bg: '#0a0f18',           // Primary background
  bgElevated: '#101826',   // Cards, modals
  card: '#141d2e',         // Card background
  cardHover: '#1a263a',    // Card pressed/hover

  // Text
  text: '#eef2fb',         // Primary text
  text2: '#b8c5db',        // Secondary text
  muted: '#6a7a94',        // Muted/disabled text
  placeholder: '#4a5a74',  // Placeholder text

  // Brand
  accent: '#ffb44d',       // Primary accent (warm amber)
  accentSoft: '#ffb44d20', // Accent with transparency
  accentStrong: '#ff9f1a', // Darker accent

  // Semantic
  sunrise: '#ffb44d',      // Sunrise amber
  sunset: '#ff6b3d',       // Sunset orange
  blue: '#4c8dff',         // Blue (GPS, tracks)
  green: '#55d6a0',        // Green (success, nav progress)
  red: '#ff6b7a',          // Red (danger, max speed)
  orange: '#ff9f1a',       // Orange (avg speed)
  purple: '#cbb2ff',       // Purple (elevation)
  teal: '#55d6be',         // Teal (elevation loss)
  danger: '#ff6b7a',       // Danger/destructive

  // Borders
  border: '#243046',       // Default border
  borderFocus: '#ffb44d',  // Focused border

  // Pin kind colors
  pin: {
    viewpoint: '#ffb44d',
    parking: '#7fb0ff',
    trailhead: '#55d6a0',
    water: '#a9c8ff',
    campsite: '#ff8a3d',
    food: '#ff6b7a',
    other: '#cbb2ff',
  },

  // Status
  success: '#55d6a0',
  warning: '#ffb44d',
  error: '#ff6b7a',
  info: '#4c8dff',
} as const

export type ColorKey = keyof typeof Colors