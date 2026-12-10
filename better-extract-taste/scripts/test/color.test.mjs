import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse, hex, oklab, fromOklab, contrast, dist, kmeans } from '../lib/color.js'

test('parses hex, rgb and rgba', () => {
  assert.deepEqual(parse('#08090a').slice(0, 3), [8, 9, 10])
  assert.deepEqual(parse('rgb(12, 10, 8)').slice(0, 3), [12, 10, 8])
  assert.equal(parse('rgba(255, 255, 255, 0.08)')[3], 0.08)
})

test('oklab round trip is lossless to the byte', () => {
  for (const h of ['#e4f222', '#274462', '#f8f0da', '#000000', '#ffffff']) assert.equal(hex(fromOklab(oklab(parse(h)))), h)
})

test('WCAG contrast matches known pairs', () => {
  assert.ok(Math.abs(contrast(parse('#000'), parse('#fff')) - 21) < 0.01)
  assert.ok(Math.abs(contrast(parse('#767676'), parse('#fff')) - 4.54) < 0.02)
})

test('kmeans finds the shares of a two-colour image', () => {
  const px = [...Array(700).fill([248, 240, 218]), ...Array(300).fill([39, 68, 98])]
  const cl = kmeans(px, 4).sort((a, b) => b.share - a.share)
  assert.ok(dist(cl[0].rgb, [248, 240, 218]) < 0.01 && Math.abs(cl[0].share - 0.7) < 0.01)
  assert.ok(dist(cl[1].rgb, [39, 68, 98]) < 0.01 && Math.abs(cl[1].share - 0.3) < 0.01)
})
