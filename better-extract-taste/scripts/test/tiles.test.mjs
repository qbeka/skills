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
