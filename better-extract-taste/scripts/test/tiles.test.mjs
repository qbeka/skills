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
  for (const h of ['#b3633d', '#caa37b', '#899977', '#9b9b9b']) assert.ok((b.html + b.css).includes(h), h)
  assert.match(b.what, /a deck of picture cards under it in the sampled photo colours/)
})
