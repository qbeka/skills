// The site's own assets: found in the page, fetched at their largest, read for role, cutout and colour, ranked and saved.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync, copyFileSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { ASSETS, saveAssets, manifestOf, assetLines } from '../lib/assets.js'

const HERE = fileURLToPath(new URL('.', import.meta.url))
let dir, res, found

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'taste-assets-'))
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
  const page = await browser.newPage()
  // pictures drawn here: a phone cutout on clear ground, a photo-like noise field at two sizes, a texture tile
  const png = await page.evaluate(() => {
    const make = (w, h, draw, type = 'image/png') => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c.toDataURL(type, 0.9).split(',')[1] }
    let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const noise = (g, w, h) => { for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const v = (rnd() - 0.5) * 60; g.fillStyle = `rgb(${180 + v},${110 + v},${70 + v})`; g.fillRect(x, y, 2, 2) } }
    return {
      cutout: make(400, 800, (g) => { g.fillStyle = '#1d1d1f'; g.beginPath(); g.roundRect(60, 40, 280, 720, 48); g.fill(); g.fillStyle = '#6b8fb3'; g.fillRect(80, 60, 240, 680) }),
      small: make(400, 260, noise, 'image/jpeg'), big: make(800, 520, noise, 'image/jpeg'),
    }
  })
  for (const [k, v] of Object.entries(png)) writeFileSync(join(dir, k + (k === 'cutout' ? '.png' : '.jpg')), Buffer.from(v, 'base64'))
  copyFileSync(join(HERE, '../../examples/linear/fonts/inter-400-600-latin-283806.woff2'), join(dir, 'face.woff2'))
  writeFileSync(join(dir, 'sprite.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><symbol id="bag" viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6z" fill="none" stroke="#111" stroke-width="1.5" stroke-linecap="round"/></symbol></svg>')
  writeFileSync(join(dir, 'mark.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 32"><rect width="120" height="32" rx="6"/></svg>')
  const icon = (d) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`
  writeFileSync(join(dir, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="mark.svg">
<style>@font-face { font-family: Face; src: url(face.woff2) format("woff2"); font-weight: 400; } body { font-family: Face; margin: 0 } header { height: 64px; display: flex; gap: 12px; align-items: center; padding: 0 24px }
.tex { height: 200px; background: url(small.jpg) repeat; background-size: 40px 40px } .cells { display: grid; grid-template-columns: repeat(4, 160px); gap: 1px }
.cells div { height: 100px; display: grid; place-items: center } .cells i { width: 120px; height: 32px; background: #888; -webkit-mask: url(mark.svg) center / contain no-repeat; mask: url(mark.svg) center / contain no-repeat; opacity: .5 }</style></head><body>
<header><a href="/"><svg width="96" height="24" viewBox="0 0 96 24" aria-label="Brand"><circle cx="12" cy="12" r="10" fill="#0a84ff"/><rect x="28" y="6" width="60" height="12" fill="#111"/></svg></a>
<a href="#">${icon('M4 12h16M14 6l6 6-6 6')}</a><a href="#">${icon('M5 12l5 5 9-10')}</a><a href="#">${icon('M12 5v14M5 12h14')}</a><button><svg width="24" height="24"><use href="sprite.svg#bag"/></svg></button></header>
<main><h1>Hello</h1><img src="cutout.png" alt="the phone in blue" width="200" height="400">
<img src="small.jpg" srcset="small.jpg 400w, big.jpg 800w" sizes="400px" width="400" height="260" alt="">
<img src="https://www.google-analytics.com/collect?v=1" width="1" height="1" alt="">
<div class="tex"></div><div class="cells"><div><i></i></div><div><i></i></div><div><i></i></div><div><i></i></div></div></main></body></html>`)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const p = await ctx.newPage()
  await p.goto(pathToFileURL(join(dir, 'index.html')).href)
  await p.evaluate(() => document.fonts.ready)
  found = await p.evaluate(ASSETS)
  res = await saveAssets(browser, ctx, found, null, join(dir, 'assets'))
  await browser.close()
}, { timeout: 90000 })
after(() => dir && rmSync(dir, { recursive: true, force: true }))

const by = (role) => res.assets.filter((a) => a.role === role)

test('the logo in the top bar, linking home, is saved as the logo', () => {
  const logo = by('logo').find((a) => a.comp === 'logo')
  assert.ok(logo && /\.svg$/.test(logo.file), JSON.stringify(by('logo')))
  assert.match(readFileSync(join(dir, 'assets', logo.file), 'utf8'), /#0a84ff|rgb\(10, 132, 255\)/)
})

test('a transparent cutout of a product is a product render, with its colours', () => {
  const r = by('product render')[0]
  assert.ok(r, JSON.stringify(res.assets.map((a) => [a.role, a.file])))
  assert.equal(r.alpha, true)
  assert.match(r.desc, /cutout/)
})

test('a srcset gives its largest file', () => {
  const p = res.assets.find((a) => /big\.jpg$/.test(a.src || ''))
  assert.ok(p, 'the 800w file was fetched')
  assert.equal(p.w, 800)
  assert.ok(!res.assets.some((a) => /small\.jpg$/.test(a.src || '') && a.role === 'photo'), 'not the small one as well')
})

test('line icons, a sprite icon among them, and their style: 1.5px stroke, rounded caps', () => {
  assert.ok(by('icon').length >= 4, by('icon').map((a) => a.file).join())
  assert.equal(res.icons.kind, 'line')
  assert.equal(res.icons.stroke, 1.5)
  assert.match(res.icons.text, /line icons, 1\.5px stroke at 24px, rounded caps/)
})

test('logos painted through a CSS mask, the self-hosted face and the favicon are saved; trackers are not', () => {
  assert.ok(by('logo').some((a) => a.mask), 'mask logo')
  const f = by('font')[0]
  assert.ok(f && f.family === 'Face' && /\.woff2$/.test(f.file))
  assert.ok(by('favicon').length === 1)
  assert.ok(!res.assets.some((a) => /google-analytics/.test(a.src || '')))
  for (const a of res.assets) assert.ok(existsSync(join(dir, 'assets', a.file)), a.file)
})

test('the manifest and the lines taste.md shows', () => {
  const m = manifestOf([{ slug: 'x', ref: 'x', assets: res }])
  assert.match(m.note, /swap them for your own/)
  const lines = assetLines(m)
  assert.ok(lines.some((l) => /^- `assets\/logo-/.test(l)))
  assert.ok(lines.some((l) => /^- Icons: \d+ line icons/.test(l)))
  assert.ok(lines.some((l) => /^- Faces: Face/.test(l)))
})
