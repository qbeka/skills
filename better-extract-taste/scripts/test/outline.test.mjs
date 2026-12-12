// The page outline: the top bar and each section's composition, read from fixtures/outline.html.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { OUTLINE, navLine, sectionLines } from '../lib/outline.js'

const fixture = pathToFileURL(join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures/outline.html')).href
const palette = [
  { role: 'ground', hex: '#ffffff', rgb: [255, 255, 255], a: 1 },
  { role: 'surface', hex: '#f4f2f0', rgb: [244, 242, 240], a: 1 },
  { role: 'accent', hex: '#e4f222', rgb: [228, 242, 34], a: 1 },
  { role: 'band', hex: '#1a1919', rgb: [26, 25, 25], a: 1 },
]
let o, nav, secs

before(async () => {
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(fixture)
  o = await page.evaluate(OUTLINE)
  await browser.close()
  nav = navLine(o, palette)
  secs = sectionLines(o, palette, '#ffffff', [{ role: 'display', size: 64 }, { role: 'title', size: 40 }, { role: 'card-title', size: 24 }, { role: 'lead', size: 18 }, { role: 'body', size: 16 }, { role: 'mono', size: 14 }, { role: 'label', size: 10 }])
}, { timeout: 60000 })

test('top bar: logo, menu links beside it, the actions at the right end', () => {
  assert.match(nav, /^64px fixed bar, ground #ffffff, 1px #e5e5e5 line below/)
  assert.match(nav, /logo left, then 3 text links \(2 opening a menu\) beside it/)
  assert.match(nav, /on the right 1 text link, a button filled accent #e4f222, a button filled band #1a1919/)
})

test('hero: centred on the surface band, caps label, headline, a field with its button inside one box', () => {
  assert.match(secs[0], /on surface #f4f2f0, edge to edge; centred: 11px caps label → 64px display headline \(400, 4 words\)/)
  assert.match(secs[0], /an email field with the button inside one 54px box \(12px corners, 1px #000000 at 12% line\)/)
})

test('a left-aligned section: mono caps label, cards side by side, logos in hairline cells', () => {
  assert.match(secs[1], /left-aligned: 14px mono mono caps label → 40px title headline \(400, 7 words\) → 16px body line/)
  assert.match(secs[1], /3 boxes in a row, \d+×320, 24px apart, 0px corners, #f9f8f5/)
  assert.match(secs[1], /6 logo cells in a row, \d+×120, touching, 0px corners, 1px #e5e5e5 line/)
})

test('a dark band edge to edge with one accent button', () => {
  assert.match(secs[2], /on band #1a1919, edge to edge; left-aligned: 40px title headline/)
  assert.match(secs[2], /one button: accent #e4f222/)
})

// Measured against ramp.com at 1440: content edges, a dotted ground, a picture in an inset panel, the stats strip, 2-up cards
test('content edges are the measured container, 64 to 1376', () => {
  assert.deepEqual(o.content, { l: 64, r: 1376, w: 1312 })
})

test('a fine dotted grid behind the hero is named as a pattern, not a picture', () => {
  assert.match(secs[3], /on the ground, a fine dotted grid \(16px tile, #cfcfcf\) behind it; left-aligned/)
})

test('the hero picture sits inside a surface panel inset to the content width, under the words', () => {
  assert.match(secs[3], /one picture inside a surface #f4f2f0 panel with 16px corners, inset to the content width, the picture 40px in from its edge, under the words/)
  assert.doesNotMatch(secs.join('\n'), /% of it\)/)
})

test('the stats strip under the hero: caps labels with numbers in grey chips', () => {
  assert.match(secs[3], /under it, a 40px strip: 10px caps labels, each with a number in a #000000 at 5% chip \(4px corners\), 4 of them/)
})

test('2-up cards: their own box, a two-tone title, an arrow button and product UI inside', () => {
  assert.match(secs[4], /2 boxes in a row, 644×520, 24px apart, 16px corners, surface #f4f2f0; each holds a 24px card-title two-tone title, an arrow button and product UI inside/)
})

test('every size the outline names is a step in the type table', () => {
  const all = secs.join('\n')
  assert.doesNotMatch(all, /\d+px (headline|line) /)
  for (const m of all.matchAll(/(\d+)px ([a-z-]+) (headline|line)/g)) assert.ok(['display', 'title', 'card-title', 'lead', 'body', 'mono'].includes(m[2]), m[0])
})

test('customer cards: a photo behind the words, a logo and a big stat numeral on each', () => {
  assert.match(secs[5], /3 photo cards in a row, \d+×337, 0px corners, divided by 1px ground #ffffff rules;/)
  assert.match(secs[5], /each holds a logo, a 64px display stat numeral and a photo behind the words/)
})

test('logo cells: white cells divided by 1px rules, each holding one grey logo', () => {
  assert.match(secs[5], /6 logo cells in a row, \d+×163, 0px corners, ground #ffffff, divided by 1px #d4d1cd rules; each holds one grey logo at 40% opacity/)
})

test('pictures are read for colour and material: a warm photo, a grey pattern, a flat block', async () => {
  const { PICTURE_PIXELS, looksOf } = await import('../lib/outline.js')
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
  const page = await browser.newPage()
  // drawn stand-ins: a noisy warm photo (terracotta, tan, sage bands), a grey grid pattern, one flat colour
  const shots = await page.evaluate(() => {
    const make = (draw) => { const c = document.createElement('canvas'); c.width = 240; c.height = 160; const g = c.getContext('2d'); draw(g); return c.toDataURL('image/png').split(',')[1] }
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const photo = make((g) => { const bands = [[181, 101, 63], [201, 162, 122], [138, 154, 120]]; for (let y = 0; y < 160; y++) for (let x = 0; x < 240; x++) { const b = bands[Math.min(2, Math.floor((x + y * 0.3) / 95))]; const n = (rnd() - 0.5) * 36; g.fillStyle = `rgb(${b[0] + n},${b[1] + n},${b[2] + n})`; g.fillRect(x, y, 1, 1) } })
    const pattern = make((g) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 240, 160); g.fillStyle = '#c8c8c8'; for (let y = 0; y < 160; y += 12) for (let x = 0; x < 240; x += 12) g.fillRect(x, y, 6, 6) })
    const flat = make((g) => { g.fillStyle = '#1a1919'; g.fillRect(0, 0, 240, 160) })
    return { photo, pattern, flat }
  })
  const look = async (b64) => page.evaluate(PICTURE_PIXELS, b64)
  const photo = await look(shots.photo), pattern = await look(shots.pattern), flat = await look(shots.flat)
  await browser.close()
  assert.equal(photo.material, 'a photo')
  assert.ok(photo.names.some((n) => /terracotta|brick|brown/.test(n)) && photo.names.some((n) => /tan|ochre|peach/.test(n)) && photo.names.some((n) => /sage|olive|green/.test(n)), photo.names.join())
  assert.ok(pattern.names.every((n) => /grey/.test(n)), pattern.names.join())
  assert.equal(flat.material, 'flat colour')
  assert.equal(looksOf([{ ...photo }, { ...pattern, pattern: true }]), `photos in ${photo.names.slice(0, -1).join(', ')} and ${photo.names.at(-1)}; patterned panels in ${pattern.names.length > 1 ? pattern.names.slice(0, -1).join(', ') + ' and ' + pattern.names.at(-1) : pattern.names[0]}`)
})
