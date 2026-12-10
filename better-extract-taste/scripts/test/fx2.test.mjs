// Captures our own fixture page (CC0) with a curtain in two panels and pictures that trail the pointer, and checks the
// measured values against its CSS and script.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { captureUrl } from '../lib/capture.js'

const fixture = pathToFileURL(join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures/fx2.html')).href
let m, dir

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'taste-fx2-'))
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
  m = (await captureUrl(browser, fixture, dir, () => {})).motion
  await browser.close()
}, { timeout: 120000 })
after(() => dir && rmSync(dir, { recursive: true, force: true }))

test('a curtain in two halves parts sideways over 700ms cubic-bezier(0.7, 0, 0.3, 1), exact', () => {
  assert.ok(m.intro, 'intro found')
  assert.deepEqual(m.intro.split, { n: 2, side: 'side by side' })
  assert.match(m.intro.leave.how, /2 panels that part sideways/)
  assert.equal(m.intro.leave.duration, 700)
  assert.equal(m.intro.leave.easing.css, 'cubic-bezier(0.7, 0, 0.3, 1)')
  assert.equal(m.intro.leave.px, 720)
})

test('pictures 120×90 trail the pointer and each fades after about 900ms', () => {
  assert.ok(m.trail, 'trail found')
  assert.ok(m.trail.n >= 6, `${m.trail.n} pictures`)
  assert.equal(m.trail.w, 120)
  assert.equal(m.trail.h, 90)
  assert.ok(Math.abs(m.trail.life - 900) <= 120, `life ${m.trail.life}`)
})

test('a page with no small pictures under the pointer has no trail', async () => {
  const { trailOf } = await import('../lib/motionx.js')
  assert.equal(trailOf([{ w: 200, h: 100, life: 300 }]), null)
  assert.equal(trailOf(null), null)
})
