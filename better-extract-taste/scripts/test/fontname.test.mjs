// Aliased faces: the real family name is read from the font file (woff2 via brotli, woff via zlib, raw sfnt).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fontName, remoteFontName } from '../lib/fontname.js'
import { cleanFamily } from '../lib/model.js'

const online = await fetch('https://fonts.googleapis.com/css2?family=Inter', { signal: AbortSignal.timeout(4000) }).then((r) => r.ok).catch(() => false)

test('reads the family out of a woff2 served under another name', { skip: !online && 'offline' }, async () => {
  const css = await (await fetch('https://fonts.googleapis.com/css2?family=Fira+Code', { headers: { 'user-agent': 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/142.0.0.0 Safari/537.36' } })).text()
  const url = css.match(/url\((https:[^)]+\.woff2)\)/)[1]
  assert.equal(cleanFamily(await remoteFontName(url)), 'Fira Code')
})

test('cleans build-tool names', () => {
  assert.equal(cleanFamily('__Inter_d65c78'), 'Inter')
  assert.equal(cleanFamily('Inter Variable'), 'Inter')
  assert.equal(cleanFamily('__Geist_Fallback_a1b2c3'), 'Geist')
})

test('returns null for something that is not a font', () => assert.equal(fontName(Buffer.from('not a font at all, just text')), null))

// a bare sfnt with one name table: [nameID, string] records on the Mac platform (latin1)
function sfnt(names) {
  const strs = names.map(([, s]) => Buffer.from(s, 'latin1'))
  const head = Buffer.alloc(6 + names.length * 12)
  head.writeUInt16BE(0, 0); head.writeUInt16BE(names.length, 2); head.writeUInt16BE(head.length, 4)
  let off = 0
  names.forEach(([id], i) => { const r = 6 + i * 12; head.writeUInt16BE(1, r); head.writeUInt16BE(id, r + 6); head.writeUInt16BE(strs[i].length, r + 8); head.writeUInt16BE(off, r + 10); off += strs[i].length })
  const table = Buffer.concat([head, ...strs])
  const dir = Buffer.alloc(28)
  dir.writeUInt32BE(0x00010000, 0); dir.writeUInt16BE(1, 4); dir.write('name', 12, 'latin1'); dir.writeUInt32BE(28, 20); dir.writeUInt32BE(table.length, 24)
  return Buffer.concat([dir, table])
}

test('a copyright line in the family slot is not a family name', () => {
  assert.equal(fontName(sfnt([[1, 'Copyright Klim Type Foundry']])), null)
  assert.equal(fontName(sfnt([[1, 'All rights reserved']])), null)
  assert.equal(fontName(sfnt([[16, 'Copyright 2020 Foundry'], [1, 'Sohne']])), 'Sohne')
  assert.equal(fontName(sfnt([[1, 'Newsreader']])), 'Newsreader')
  // an obfuscated web font scrambles its name table; the CSS family is the better name
  assert.equal(fontName(sfnt([[1, 'Stouawxlkxpxuzlkldekjtmjnzc']])), null)
  assert.equal(fontName(sfnt([[1, 'Knightsbridge Grotesk']])), 'Knightsbridge Grotesk')
})

// Round 5 review: a canvas cannot draw -apple-system, so the probe measured the default serif and the token read "Inter", Georgia, serif
test('a system stack takes its kind from the swap, never the probe', async () => {
  const { resolveFonts, tokens } = await import('../lib/model.js')
  const stack = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Ubuntu, sans-serif'
  const t = { fam: '-apple-system', stack, weight: 400, role: 'body' }
  const fonts = await resolveFonts({ metrics: { '-apple-system': { x: 0.45, cap: 0.66, w: 0.5, serif: true } } }, [t])
  assert.equal(fonts['-apple-system'].kind, 'sans')
  assert.equal(fonts['-apple-system'].swap, 'Inter')
  const sans = tokens({ palette: [], type: [t], fonts, refs: [] }).find(([k]) => k === '--taste-sans')
  assert.equal(sans[1], '"Inter", system-ui, sans-serif')
  const mono = await resolveFonts({ metrics: { 'SFMono-Regular': { x: 0.5, serif: true } } }, [{ fam: 'SFMono-Regular', stack: 'SFMono-Regular, Menlo, monospace', weight: 400 }])
  assert.equal(mono['SFMono-Regular'].kind, 'mono')
})
