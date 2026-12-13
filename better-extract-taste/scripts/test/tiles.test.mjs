// Board tiles built from measurements: no text a tile cuts, and tiles that follow the site
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shapesOf } from '../lib/render.js'

test('a moment text row is one whole line tall at its drawn size, so descenders are never cut', () => {
  // a 16px label in a 1400px-wide moment scales to a few px and hits the 9px floor; its box must grow with it
  const els = [{ x: 0, y: 0, w: 1400, h: 600, tag: 'div' }, { x: 40, y: 500, w: 300, h: 18, tag: 'span', text: true, fs: 16 }]
  const out = shapesOf(els, 400, 250)
  const row = out.find((b) => b.text)
  assert.ok(row.h >= Math.ceil(row.fs * 1.4), `row ${row.h}px for ${row.fs}px text`)
})

import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { breakdownTiles, philosophy, imageryLines } from '../lib/breakdown.js'
const taste = () => JSON.parse(readFileSync(new URL('../../examples/linear/taste.json', import.meta.url), 'utf8'))

// a run with one url ref and a crops.json: what the breakdown draws from
function run(crops, words) {
  const d = mkdtempSync(join(tmpdir(), 'taste-bd-'))
  const t = taste()
  t.refs = [{ ...t.refs[0], kind: 'url', slug: 'site', ref: 'https://harbor.example' }]
  t.words = words
  mkdirSync(join(d, 'capture', 'site', 'crops'), { recursive: true })
  writeFileSync(join(d, 'capture', 'site', 'crops', 'crops.json'), JSON.stringify({ crops, words }))
  return { d, t }
}
const box = (x, y, w, h) => ({ x, y, w, h })
const CROPS = [
  { id: 'nav', kind: 'nav', file: 'nav.png', css: [1440, 64], el: box(0, 0, 1440, 64), at: box(0, 0, 1440, 64), labels: ['Product', 'Pricing', 'Docs'] },
  { id: 'logo', kind: 'logo', file: 'logo.png', css: [136, 70], el: box(24, 24, 88, 22), at: box(64, 21, 88, 22) },
  { id: 'h1', kind: 'type', role: 'headline', file: 'h1.png', css: [900, 140], el: box(24, 24, 852, 92), at: box(64, 200, 852, 92), style: { font: { size: 64, weight: 600, lh: '67px', family: 'Inter' } }, two: { second: 'Without the overhead.', tone2: 'rgba(17, 17, 17, 0.5)' }, text: 'Ship faster. Without the overhead.' },
  { id: 'button-0', kind: 'button', file: 'button-0.png', css: [160, 88], el: box(24, 24, 112, 40), at: box(400, 400, 112, 40), text: 'Get started', look: 'filled', style: { bg: 'rgb(43, 89, 255)', radius: 8, pad: [0, 18, 0, 18], font: { size: 15, weight: 500 } }, states: { hover: 'button-0-hover.png', press: 'button-0-press.png', focus: 'button-0-focus.png' } },
  { id: 'logowall', kind: 'logowall', file: 'logowall.jpg', css: [900, 170], el: box(24, 24, 852, 120), at: box(64, 2000, 852, 120), cells: 6, opacity: 0.5, cell: box(64, 2000, 142, 120) },
  { id: 'section-1', kind: 'section', file: 'section-1.jpg', css: [1440, 900], el: box(0, 0, 1440, 900), at: box(0, 64, 1440, 900) },
]
const WORDS = { headline: 'Ship faster. Without the overhead.', sub: 'Harbor runs your builds, previews and releases in one place.', nav: ['Product', 'Pricing', 'Docs'], buttons: ['Get started', 'Talk to sales'], heads: [{ text: 'Everything a release needs, in one calm place.', size: 40, two: null }], stats: [], labels: [] }

test('the breakdown shows the real site: its crops, its own words, redlines, and no invented brand', () => {
  const { d, t } = run(CROPS, WORDS)
  try {
    const tiles = breakdownTiles(t, d, '# Taste · harbor.example\n')
    const ids = tiles.map((x) => x.match(/id="([^"]+)"/)[1])
    for (const id of ['palette-real', 'type-real', 'comp-nav', 'comp-buttons', 'img-logo', 'img-logowall', 'voice-real']) assert.ok(ids.includes(id), id)
    assert.ok(ids.filter((x) => x.startsWith('philosophy-')).length >= 4, 'a philosophy drafted from the numbers')
    const all = tiles.join('\n')
    assert.match(all, /src="capture\/site\/crops\/button-0-hover\.png"/)
    assert.match(all, /Ship faster\. <em>Without the overhead\.<\/em>/, 'the two-part headline in its own words')
    assert.match(all, /class="rl-v"/, 'a height redline')
    assert.match(all, /r 8/, 'the corner radius named')
    // every caption is Kind · insight
    for (const n of tiles.map((x) => x.match(/data-name="([^"]+)"/)[1])) assert.match(n, /^[A-Z][\w ]+ · \S/, n)
    assert.doesNotMatch(all, /Tally|Halden|invented/i)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('philosophy and imagery are drafted from the measurements', () => {
  const t = taste()
  t.crops = { logo: { w: 88, h: 22, x: 64, y: 21 }, nav: { h: 64 }, logowall: { cells: 6, opacity: 0.4, filter: 'grayscale(1)', border: '1px rgb(229, 229, 229)', r: 0 }, icons: { n: 3, stroke: 1.5, cap: 'round' }, motif: { device: true, w: 600, h: 800, r: 24 } }
  const p = philosophy(t)
  assert.ok(p.length >= 5 && p.length <= 8, p.join('\n'))
  assert.ok(p.every((l) => /\d/.test(l)), 'each principle carries a number')
  assert.ok(p.some((l) => /product is the picture/.test(l)), 'a device motif is named')
  const im = imageryLines(t)
  assert.ok(im.some((l) => /^Logo walls: 6 marks a row, greyed at 40% opacity/.test(l)), im.join('\n'))
  assert.ok(im.some((l) => /^Icons: line glyphs at 1\.5px stroke, round caps/.test(l)))
  assert.ok(!im.some((l) => /assets\//.test(l)), 'no file list')
})

test('a run with no crops (an image) gets no breakdown tiles', () => {
  const t = taste()
  assert.equal(breakdownTiles({ ...t, refs: [{ ...t.refs[0], kind: 'image' }] }, tmpdir(), ''), null)
})

test('a tile whose crop is missing leaves the board instead of showing a placeholder', () => {
  const { d, t } = run(CROPS, WORDS)
  try {
    const all = breakdownTiles(t, d, '# Taste · harbor.example\n').join('\n')
    // no placeholder, no per-image fallback: the canvas hides the tile and re-packs the rest
    assert.doesNotMatch(all, /capturing machine|\.rl\.gone|onerror=/)
    // crops load at once (a lazy image outside the view would never report that it is missing)
    assert.doesNotMatch(all, /loading="lazy"/)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('the canvas drops a breakdown tile on a crop error, and every shipped board and canvas matches the source', () => {
  const canvas = readFileSync(new URL('../canvas/canvas.js', import.meta.url), 'utf8')
  assert.match(canvas, /m\.closest\('\.rl, \.pg'\)\) return gone\(\)/)
  for (const dir of ['linear', 'emilkowal-ski', 'teenage-engineering', 'tidepool', 'emil-wave']) {
    const at = (f) => new URL(`../../examples/${dir}/${f}`, import.meta.url)
    assert.equal(readFileSync(at('canvas.js'), 'utf8'), canvas, `${dir}/canvas.js is the source's`)
    assert.doesNotMatch(readFileSync(at('index.html'), 'utf8'), /capturing machine|\.rl\.gone|this\.parentNode\.classList/, dir)
  }
})
