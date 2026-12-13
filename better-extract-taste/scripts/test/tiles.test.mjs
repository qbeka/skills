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

import { readFileSync } from 'node:fs'
import { swatch, hero, builtHero } from '../lib/tiles.js'
const taste = () => JSON.parse(readFileSync(new URL('../../examples/linear/taste.json', import.meta.url), 'utf8'))

test('the swatch is a phone picker only for a site that sells devices', () => {
  const t = taste()
  t.profile = { ...(t.profile || {}), outline: { ...(t.profile?.outline || {}), devices: false } }
  const plain = swatch(t)
  assert.doesNotMatch(plain, /9:41/)
  assert.match(plain, /class="seg"/)
  t.profile.outline.devices = true
  assert.match(swatch(t), /9:41/)
})

test('the hero is built from the measured outline: dotted ground, the field holding its button, an inset panel, the strip', () => {
  const t = taste()
  const S = { H: { align: 'left' }, paint: { kind: 'colour', c: '#ffffff' }, pattern: { kind: 'dots', tile: 12, c: '#e1e1e4' }, form: { inside: true, r: 12, border: '1px rgba(0,0,0,.1)' }, acts: [{ k: 'field' }, { k: 'filled' }],
    place: { n: 1, rel: 'under the words', r: 12, panel: { bg: '#f4f2f0', r: 16 }, looks: [{ names: ['white'], material: 'an interface or drawing', hex: ['#faf9f8'] }] }, strips: [{ at: 'under', pairs: 8, chip: { r: 4 }, label: { upper: true } }] }
  t.profile = { ...(t.profile || {}), outline: { sections: [S] } }
  const h = hero(t)
  assert.match(h, /left-set headline, on a dotted ground, the product in an inset panel under it, the number strip below/)
  assert.match(h, /radial-gradient\(circle, #e1e1e4/)
  assert.match(h, /class="fbox"/)
  assert.match(h, /class="tk"/)
  assert.doesNotMatch(h, /9:41/)
})

test('a deck of hero pictures is painted in the colours sampled from the real ones', () => {
  const S = { items: { deck: true, n: 7, w: 546, h: 364, r: 0, inner: { ui: true }, looks: [{ names: ['terracotta', 'tan'], material: 'a photo', hex: ['#b3633d', '#caa37b'] }, { names: ['sage'], material: 'a photo', hex: ['#899977'] }, { names: ['grey'], material: 'a texture', pattern: true, hex: ['#9b9b9b'] }] } }
  const b = builtHero(taste(), S)
  for (const h of ['rgb(179, 99, 61)', 'rgb(202, 163, 123)', 'rgb(137, 153, 119)', 'rgb(155, 155, 155)']) assert.ok((b.html + b.css).includes(h), h)
  assert.match(b.what, /a deck of picture cards under it in the sampled photo colours/)
})

import { mark, assetTiles, iconSvg, finishSet, cardPhotos } from '../lib/tiles.js'

const withFiles = () => {
  const t = taste()
  const fin = (c, i) => ({ file: `product-render-${i}.png`, role: 'product render', shown: [372, 395], at: [90 + i * 392, 1670], section: 3, comp: 'card', colours: ['#f5f5f7', c], desc: 'product render, a cutout on clear ground' })
  t.files = { icons: { text: '6 line icons, 1.5px stroke at 24px, rounded caps' }, assets: [
    ...['#4b2b33', '#6b8fb3', '#c5b6d7'].map(fin),
    { file: 'logo-brand.svg', role: 'logo', comp: 'logo', w: 96, h: 24, markup: '<svg viewBox="0 0 96 24" width="96" height="24"><rect width="96" height="24" fill="#111"/></svg>' },
    ...Array.from({ length: 6 }, (_, i) => ({ file: `icon-${i}.svg`, role: 'icon', w: 24, h: 24, markup: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#111" stroke-width="1.5"><path d="M4 12h${i + 10}"/></svg>` })),
    { file: 'photo-a.jpg', role: 'photo', comp: 'card', shown: [400, 300], section: 2 }, { file: 'photo-b.jpg', role: 'photo', comp: 'card', shown: [400, 300], section: 2 },
  ] }
  return t
}

test('the swatch shows the site\'s own renders when one product comes in several finishes', () => {
  const t = withFiles()
  assert.equal(finishSet(t).length, 3)
  const s = swatch(t)
  assert.match(s, /the site's own renders in 3 finishes/)
  assert.equal((s.match(/<img src="assets\/product-render-/g) || []).length, 3)
  assert.doesNotMatch(s, /9:41/)
})

test('the mark shows the source\'s own logo beside the invented one, the cards the real card pictures', () => {
  const t = withFiles()
  assert.match(mark(t), /class="c own"><svg class="lg"[\s\S]*reference only/)
  assert.match(cardPhotos(t), /<img src="assets\/product-render-0\.png"/)
})

test('the Assets group: an icon sheet captioned with its style, renders and photos; one-colour icons take the tile colour', () => {
  const t = withFiles()
  const tiles = assetTiles(t).join('\n')
  assert.match(tiles, /Icons · 6 line icons, 1\.5px stroke at 24px, rounded caps/)
  assert.match(tiles, /id="asset-renders"/)
  assert.match(tiles, /id="asset-photos"/)
  assert.match(iconSvg(t.files.assets.find((a) => a.role === 'icon')), /stroke="currentColor"/)
  assert.deepEqual(assetTiles(taste()), [])
})

test('a left-set headline over a product screenshot: the picture lies behind the words where it was measured', () => {
  const t = taste()
  t.profile = { ...(t.profile || {}), outline: { ...(t.profile?.outline || {}), sections: [{ y: 102, h: 1048, place: { rel: 'behind the words', share: 1, w: 1440, h: 1048, x: 0 }, H: { fs: 64, align: 'left' }, pics: 1, picArea: 1, split: '' }] } }
  t.files = { assets: [{ file: 'illustration-screen.jpg', role: 'illustration', comp: 'hero', section: 1, at: [0, 102], shown: [1440, 1048], w: 2880, h: 2096 }] }
  const h = hero(t)
  assert.match(h, /Hero · left-set headline, the site's own picture behind it, placed as measured/)
  assert.match(h, /<img class="rh" src="assets\/illustration-screen\.jpg"/)
  assert.match(h, /\.rh \{ position: absolute; left: 0px; top: 0px; width: 880px;/)
  assert.match(h, /\.copy \{ position: relative; z-index: 1; \}/)
})
