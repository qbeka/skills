// Round 10: six things a ramp.com reading got wrong, each a trap in fixtures/accuracy.html or a table of known values.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { captureUrl } from '../lib/capture.js'
import { derive, blend, pressScale } from '../lib/model.js'
import { tasteMd, readKeep, motionLines } from '../lib/render.js'

const fixture = pathToFileURL(join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures/accuracy.html')).href
let t, md, lines, dir

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'taste-acc-'))
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
  const cap = await captureUrl(browser, fixture, dir, () => {})
  await browser.close()
  t = blend([{ ...(await derive(cap)), slug: 'acc', shots: cap.shots }], [1])
  md = tasteMd(t, 'acc', readKeep(''))
  lines = motionLines(t)
}, { timeout: 150000 })
after(() => dir && rmSync(dir, { recursive: true, force: true }))

/* 1. press */
test('press is read against rest: a mockup resting at 0.5 is no press, the :active scale(.95) is', () => {
  assert.equal(t.motion.press, 0.95)
  assert.ok(!lines.some((l) => /press scales to 0\.5/.test(l)), lines.join('\n'))
})

test('pressScale: relative to rest, only from a real press', () => {
  const st = (transform = 'none', scale = 'none', active = false) => ({ transform, scale, active })
  // rests at 0.5 and stays there
  assert.equal(pressScale({ rest: st('matrix(0.5, 0, 0, 0.5, 0, 0)'), over: st('matrix(0.5, 0, 0, 0.5, 0, 0)'), press: st('matrix(0.5, 0, 0, 0.5, 0, 0)') }), null)
  // an :active rule, Tailwind's scale property
  assert.equal(pressScale({ rest: st(), over: st(), press: st('none', '0.95', true) }), 0.95)
  // a script's press (no :active rule) that springs back once released
  assert.equal(pressScale({ rest: st(), over: st(), press: st('matrix(0.97, 0, 0, 0.97, 0, 0)'), release: st() }), 0.97)
  // a carousel moving under the pointer: no rule, and it does not come back
  assert.equal(pressScale({ rest: st('matrix(0.5, 0, 0, 0.5, 0, 0)'), over: st('matrix(0.5, 0, 0, 0.5, 0, 0)'), press: st('matrix(0.4, 0, 0, 0.4, 0, 0)'), release: st('matrix(0.35, 0, 0, 0.35, 0, 0)') }), null)
  // a control that rests scaled presses relative to its rest
  assert.equal(pressScale({ rest: st('matrix(0.5, 0, 0, 0.5, 0, 0)'), over: st('matrix(0.5, 0, 0, 0.5, 0, 0)'), press: st('matrix(0.475, 0, 0, 0.475, 0, 0)', 'none', true) }), 0.95)
})
