// Generates the app icon set from one vector mark (docs/DESIGN.md §8):
// a white basket with a fresh check above it, on a flat green field.
// Run: npm run icons   ->  public/favicon.svg + public/icons/*.png + Android launcher icons
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'

const out = (p) => new URL(`../public/${p}`, import.meta.url)

const BG = '#237A4B'
const GLYPH = '#FFFFFF'

// The mark, drawn on a 1024 canvas around the centre.
const MARK = `
    <g fill="none" stroke="${GLYPH}" stroke-linecap="round" stroke-linejoin="round">
      <path d="M262 452h500l-46 236a56 56 0 0 1-55 45H363a56 56 0 0 1-55-45L262 452Z" stroke-width="56"/>
      <path d="M422 552v86M512 552v86M602 552v86" stroke-width="44" opacity="0.9"/>
      <path d="M392 338l84 70 160-150" stroke-width="64"/>
    </g>`

// shape: 'square' | 'rounded' | 'circle' | 'none' (glyph only on transparent, for Android adaptive/monochrome layers).
function svg({ shape, scale }) {
  const bg = {
    rounded: `<rect width="1024" height="1024" rx="228" fill="${BG}"/>`,
    square: `<rect width="1024" height="1024" fill="${BG}"/>`,
    circle: `<circle cx="512" cy="512" r="512" fill="${BG}"/>`,
    none: '',
  }[shape]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  ${bg}
  <g transform="translate(512 512) scale(${scale}) translate(-512 -512) translate(0 -20)">${MARK}
  </g>
</svg>
`
}

const render = (source, size) => new Resvg(source, { fitTo: { mode: 'width', value: size } }).render().asPng()

writeFileSync(out('favicon.svg'), svg({ shape: 'rounded', scale: 1.15 }))

mkdirSync(out('icons/'), { recursive: true })
const full = svg({ shape: 'square', scale: 1.05 })
writeFileSync(out('icons/icon-192.png'), render(full, 192))
writeFileSync(out('icons/icon-512.png'), render(full, 512))
// Maskable: the OS crops to a circle/squircle; keep the mark inside the 80% safe zone.
writeFileSync(out('icons/icon-maskable-512.png'), render(svg({ shape: 'square', scale: 0.9 }), 512))
writeFileSync(out('icons/apple-touch-icon.png'), render(full, 180))
console.log('icons written to public/')

// ---- Android (Capacitor) launcher icons ----
// Legacy square + round icons and the adaptive layers (transparent foreground + monochrome for themed icons) on the
// 108dp canvas; the mark stays inside the 66dp safe circle. Background = @color/ic_launcher_background.
const res = new URL('../android/app/src/main/res/', import.meta.url)
if (existsSync(res)) {
  const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }
  const legacy = svg({ shape: 'rounded', scale: 1.05 })
  const round = svg({ shape: 'circle', scale: 1.0 })
  const layer = svg({ shape: 'none', scale: 0.78 })
  for (const [d, f] of Object.entries(DENSITIES)) {
    const dir = new URL(`mipmap-${d}/`, res)
    mkdirSync(dir, { recursive: true })
    writeFileSync(new URL('ic_launcher.png', dir), render(legacy, 48 * f))
    writeFileSync(new URL('ic_launcher_round.png', dir), render(round, 48 * f))
    writeFileSync(new URL('ic_launcher_foreground.png', dir), render(layer, 108 * f))
    writeFileSync(new URL('ic_launcher_monochrome.png', dir), render(layer, 108 * f))
  }
  console.log('android launcher icons written to android/app/src/main/res/')
}
