// Round 3 review: motion from a closed menu became the Enter, a <canvas> hero went unseen, and a phone mockup set the card radius.
// A fixture with all three, and the truth for each.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { captureUrl } from '../lib/capture.js'
import { derive } from '../lib/model.js'
import { easingFn } from '../lib/fit.js'

const fixture = pathToFileURL(join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures/scene.html')).href
let cap, d, dir

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'taste-scene-'))
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
  cap = await captureUrl(browser, fixture, dir, () => {})
  await browser.close()
  d = await derive(cap)
}, { timeout: 120000 })
after(() => dir && rmSync(dir, { recursive: true, force: true }))

test('the hidden menu never becomes the entrance; the visible headline does', () => {
  assert.ok(d.motion.enter, 'an entrance')
  assert.equal(d.motion.enter.duration, 400, JSON.stringify(d.motion.enter))
  for (const m of [...(d.motion.moments || []), d.motion.enter]) assert.notEqual(m.duration, 320)
})

test('the canvas hero is timed from the frames: its visible span, easing out; the looping canvas is named as unmeasured', () => {
  const media = cap.motion.media || []
  const hero = media.find((v) => v.y < 100)
  assert.ok(hero?.measured, JSON.stringify(media))
  // pixels see the visible span: the last 0.5% of a 900ms ease-out cubic on a 1440px bar is under 7px, about 750ms in
  assert.ok(hero.duration >= 650 && hero.duration <= 950, `measured ${hero.duration}ms, visible span of a 900ms ease-out`)
  assert.ok(hero.easing && easingFn(hero.easing.css)(0.5) > 0.6, JSON.stringify(hero.easing))
  const lp = media.find((v) => v.y > 500)
  assert.ok(lp && !lp.measured && lp.keeps, JSON.stringify(media))
})

test('corners come from controls and cards: pill buttons, 14px cards, never the 50px phone or the 40px picture', () => {
  assert.equal(d.shape.control, 999)
  assert.equal(d.shape.card, 14)
})
