import { mkdirSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const svg = (maskable = false) => `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#131f34"/>
      <stop offset="1" stop-color="#070b14"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="57%" r="46%">
      <stop offset="0" stop-color="#ffb44d" stop-opacity="0.5"/>
      <stop offset="0.6" stop-color="#ff9a45" stop-opacity="0.16"/>
      <stop offset="1" stop-color="#ff9a45" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffe2ae"/>
      <stop offset="1" stop-color="#ff9a45"/>
    </linearGradient>
    <linearGradient id="horizon" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffb44d" stop-opacity="0"/>
      <stop offset="0.2" stop-color="#ffb44d" stop-opacity="0.9"/>
      <stop offset="0.8" stop-color="#ffb44d" stop-opacity="0.9"/>
      <stop offset="1" stop-color="#ffb44d" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="sunClip">
      <rect x="0" y="0" width="512" height="318"/>
    </clipPath>
  </defs>

  <rect width="512" height="512" rx="${maskable ? 0 : 112}" fill="url(#bg)"/>
  <circle cx="256" cy="292" r="178" fill="url(#glow)"/>

  <g clip-path="url(#sunClip)">
    <circle cx="256" cy="278" r="86" fill="url(#sun)"/>
  </g>

  <g clip-path="url(#sunClip)" stroke="#ffd08a" stroke-width="9" stroke-linecap="round" opacity="0.9">
    <line x1="256" y1="120" x2="256" y2="98"/>
    <line x1="366" y1="164" x2="381" y2="149"/>
    <line x1="146" y1="164" x2="131" y2="149"/>
    <line x1="404" y1="278" x2="430" y2="278"/>
    <line x1="108" y1="278" x2="82" y2="278"/>
  </g>

  <rect x="96" y="318" width="320" height="4" rx="2" fill="url(#horizon)"/>
  <path d="M128 360h256" stroke="#8fb4ff" stroke-width="8" stroke-linecap="round" opacity="0.32"/>
  <path d="M178 402h156" stroke="#8fb4ff" stroke-width="8" stroke-linecap="round" opacity="0.16"/>
</svg>`

mkdirSync('public', { recursive: true })

writeFileSync('public/favicon.svg', svg(false))

const render = (size, maskable, file) =>
  sharp(Buffer.from(svg(maskable)))
    .resize(size, size)
    .png()
    .toFile(`public/${file}`)

await render(192, false, 'pwa-192.png')
await render(512, false, 'pwa-512.png')
await render(512, true, 'pwa-maskable-512.png')
await render(180, false, 'apple-touch-icon.png')

console.log('Icons written to public/')
