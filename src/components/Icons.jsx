const PATHS = {
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  sunrise: (
    <>
      <path d="M12 3v5M5.6 8.6l1.4 1.4M18.4 8.6L17 10M3 18h4M17 18h4M2 22h20" />
      <path d="M8 18a4 4 0 0 1 8 0" />
      <path d="M9 6l3-3 3 3" />
    </>
  ),
  sunset: (
    <>
      <path d="M12 8V3M5.6 10.6L7 12M18.4 10.6L17 12M3 18h4M17 18h4M2 22h20" />
      <path d="M8 18a4 4 0 0 1 8 0" />
      <path d="M9 6l3 3 3-3" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s7-5.1 7-11a7 7 0 1 0-14 0c0 5.9 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.6" />
    </>
  ),
  route: (
    <>
      <circle cx="6" cy="19" r="2.5" />
      <circle cx="18" cy="5" r="2.5" />
      <path d="M8.5 19H14a3.5 3.5 0 0 0 0-7h-4a3.5 3.5 0 0 1 0-7h5.5" />
    </>
  ),
  share: (
    <>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.6 10.6l6.8-4M8.6 13.4l6.8 4" />
    </>
  ),
  save: (
    <>
      <path d="M5 3h11l3 3v15H5z" />
      <path d="M8 3v6h8V3M8 21v-7h8v7" />
    </>
  ),
  folder: (
    <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  ),
  install: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M12 6v7M9 10l3 3 3-3M10 18h4" />
    </>
  ),
  locate: (
    <>
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="1.5" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
      <path d="M10 11v5M14 11v5" />
    </>
  ),
  up: <path d="M6 15l6-6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </>
  ),
  play: <path d="M8 5l11 7-11 7z" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  download: <path d="M12 3v11M8 11l4 4 4-4M4 20h16" />,
  upload: <path d="M12 21V10M8 14l4-4 4 4M4 3h16" />,
  camera: (
    <>
      <path d="M4 8h4l1.5-2h5L16 8h4v11H4z" />
      <circle cx="12" cy="13" r="3.2" />
    </>
  ),
  check: <path d="M4 12l5 5L20 6" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
      <path d="M8 14h8" />
    </>
  ),
  walk: (
    <>
      <circle cx="13" cy="4" r="2" />
      <path d="M10 21l2-5 2 5M9 10l2-2 3 2 2 4M11 8l-2 6-3 1" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  chevron: <path d="M9 6l6 6-6 6" />,
  sparkle: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />,
  straight: <path d="M12 20V5M7 10l5-5 5 5" />,
  'turn-right': (
    <>
      <path d="M6 20v-7a4 4 0 0 1 4-4h8" />
      <path d="M14 5l4 4-4 4" />
    </>
  ),
  'turn-left': (
    <>
      <path d="M18 20v-7a4 4 0 0 0-4-4H6" />
      <path d="M10 5L6 9l4 4" />
    </>
  ),
  uturn: (
    <>
      <path d="M8 20V10a4 4 0 0 1 8 0v4" />
      <path d="M12 10l4 4 4-4" />
    </>
  ),
  roundabout: (
    <>
      <circle cx="10" cy="14" r="3.2" />
      <path d="M10 10.8V6a4 4 0 0 1 8 0v4" />
      <path d="M15 7l3 3 3-3" />
    </>
  ),
  arrive: (
    <>
      <path d="M6 21V4M6 4h11l-2 4 2 4H6" />
    </>
  ),
  depart: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </>
  ),
  speaker: (
    <>
      <path d="M4 9v6h4l5 4V5L8 9z" />
      <path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10" />
    </>
  ),
  'speaker-off': (
    <>
      <path d="M4 9v6h4l5 4V5L8 9z" />
      <path d="M16 9l4 6M20 9l-4 6" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 1 0-2.3 6.4" />
      <path d="M20 5v6h-6" />
    </>
  ),
  shuffle: (
    <>
      <path d="M10.5 18H7a4 4 0 0 1-4-4v-4M13.5 6H17a4 4 0 0 1 4 4v4" />
      <path d="M10 19.5L6.5 16M14 19.5L17.5 16M10 4.5L6.5 8M14 4.5L17.5 8" />
    </>
  )
}

export default function Icon({ name, size = 18, className = '', ...rest }) {
  const path = PATHS[name]
  if (!path) return null
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {path}
    </svg>
  )
}
