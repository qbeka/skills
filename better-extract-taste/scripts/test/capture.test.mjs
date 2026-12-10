// Captures a fixture page whose motion is known, and checks every measured value against the truth.
import { test, before, after } from 'node:test'
import os from 'node:os'
const load0 = os.loadavg()[0]
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { captureUrl } from '../lib/capture.js'
import { bezier } from '../lib/fit.js'

const fixture = pathToFileURL(join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures/motion.html')).href
let cap, dir

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'taste-test-'))
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
  cap = await captureUrl(browser, fixture, dir, () => {})
  await browser.close()
}, { timeout: 90000 })
after(() => dir && rmSync(dir, { recursive: true, force: true }))

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: measured ${a}, truth ${b} ± ${tol}`)

test('exact CSS animation: 600ms cubic-bezier(.16,1,.3,1)', () => {
  const h1 = cap.motion.load.find((m) => m.easing.exact && m.duration === 600)
  assert.ok(h1, 'h1 rise found')
  assert.equal(h1.easing.css, 'cubic-bezier(0.16, 1, 0.3, 1)')
})

test('sampled rAF motion: 4 items, 80ms stagger, 500ms easeOutCubic, 16px rise', () => {
  const g = cap.motion.load.find((m) => m.members === 4)
  near(g.stagger, 80, 8, 'stagger')
  near(g.duration, 500, 50, 'duration')
  near(g.props.ty[0], 16, 1, 'rise')
  const f = bezier(...g.easing.bezier), truth = (u) => 1 - (1 - u) ** 3
  // samples land on 16ms frames and the first one marks the start, so the curve may lead by up to a frame
  let worst = 0
  for (let u = 0; u <= 1; u += 0.05) worst = Math.max(worst, Math.abs(f(u) - truth(u)))
  near(+worst.toFixed(3), 0, 0.1, 'largest gap to easeOutCubic')
})

test('scroll reveal: 400ms ease-out, 100ms stagger, 32px rise', () => {
  const r = cap.motion.reveal[0]
  assert.equal(r.members, 4)
  assert.equal(r.duration, 400)
  assert.equal(r.easing.css, 'ease-out')
  near(r.stagger, 100, 5, 'stagger')
  near(r.props.ty[0], 32, 1, 'rise')
})

test('scroll scrub: parallax at rate -0.3', () => near(cap.motion.scrub[0].rate, -0.3, 0.02, 'rate'))

test('pin: sticky scene held for 1100px of scroll', () => {
  const p = cap.motion.pins[0]
  assert.equal(p.sticky, true)
  near(p.span, 1100, 80, 'span')
})

test('hover and press: background 150ms ease, press scale .97 at 120ms', () => {
  const h = cap.motion.hover[0]
  const press = h.moves.find((m) => m.props.s && m.props.s[1] < 1)
  near(press.props.s[1], 0.97, 0.005, 'press scale')
  assert.equal(press.duration, 120)
  assert.ok(h.colour.some((c) => c.duration === 150 && c.easing === 'ease'))
})

test('loop: 20s linear marquee', () => {
  const l = cap.motion.loops[0]
  assert.equal(l.duration, 20000)
  assert.equal(l.easing, 'linear')
})

// 20s on an idle machine; a loaded one (other builds, other browsers) gets its share of extra time per busy core
test('one capture stays under 20s, scaled by machine load', () => {
  // the 1-minute average lags, so the busier of the start and the end counts, from half the cores up
  const busy = Math.max(0, Math.max(load0, os.loadavg()[0]) / os.cpus().length - 0.5)
  const limit = 20000 * (1 + Math.min(2, busy))
  assert.ok(cap.timing.total < limit, `${cap.timing.total}ms against ${Math.round(limit)}ms at load ${Math.max(load0, os.loadavg()[0]).toFixed(1)}`)
})

// Round 5 review: a page that scrolls inside <main> (body overflow hidden) was scanned one screen deep
test('a page that scrolls inside a container is scanned to its end', { timeout: 90000 }, async () => {
  const d = mkdtempSync(join(tmpdir(), 'taste-test-'))
  try {
    const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
    const c = await captureUrl(browser, pathToFileURL(join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures/container.html')).href, d, () => {})
    await browser.close()
    assert.ok(c.timing.scanned > 2000, `scanned ${c.timing.scanned}px`)
    assert.equal(c.timing.container, 'main')
    const r = c.motion.reveal[0]
    assert.ok(r, 'the reveal below the fold is found')
    assert.equal(r.members, 3)
    assert.equal(r.duration, 400)
  } finally { rmSync(d, { recursive: true, force: true }) }
})
