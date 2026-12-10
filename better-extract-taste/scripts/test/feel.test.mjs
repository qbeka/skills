// Captures a fixture page (our own, CC0) that carries every kind of feel the motion probes look for, and checks each measured
// value against the numbers written into its CSS and script.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { captureUrl } from '../lib/capture.js'

const fixture = pathToFileURL(join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures/feel.html')).href
let m, dir

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'taste-feel-'))
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
  m = (await captureUrl(browser, fixture, dir, () => {})).motion
  await browser.close()
}, { timeout: 120000 })
after(() => dir && rmSync(dir, { recursive: true, force: true }))

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: measured ${a}, truth ${b} ± ${tol}`)

test('intro: a black curtain, its mark scales in 600ms after 100ms, text scrambles 7 times 50ms apart, it fades over 500ms', () => {
  const it = m.intro
  assert.ok(it, 'intro found')
  assert.equal(it.fill, 'rgb(0, 0, 0)')
  assert.equal(it.leave.how, 'fades')
  assert.equal(it.leave.duration, 500)
  assert.equal(it.leave.easing.css, 'cubic-bezier(0.4, 0, 0.2, 1)')
  assert.ok(it.leave.exact)
  near(it.leave.start, 1300, 120, 'curtain leaves')
  const a = it.inner.find((x) => x.name === 'appear')
  assert.equal(a.duration, 600); assert.equal(a.delay, 100); assert.deepEqual(a.props.s, [0.9, 1])
  assert.equal(it.text.kind, 'scramble')
  assert.equal(it.text.steps, 7)
  near(it.text.interval, 50, 8, 'scramble step')
})

test('smooth scroll: a lerp of 0.08 against one wheel turn', () => {
  assert.equal(m.smooth.kind, 'lerp')
  near(m.smooth.lerp, 0.08, 0.006, 'lerp')
  assert.equal(m.smooth.lib, 'custom')
})

test('hover: nav letters shuffle, 6 changes 50ms apart, and return', () => {
  const nav = m.hoverFx.find((x) => x.kinds.includes('nav'))
  assert.equal(nav.text.kind, 'shuffle')
  assert.equal(nav.text.steps, 6)
  near(nav.text.interval, 50, 6, 'shuffle step')
  assert.ok(nav.text.restored)
})

test('hover: rows part their words for a 1.2em slot, 400ms in, 150ms out, cubic-bezier(0.22, 1, 0.36, 1)', () => {
  const row = m.hoverFx.find((x) => x.slot)
  assert.ok(row.kinds.includes('row'))
  assert.equal(row.slot.em, 1.2)
  assert.deepEqual([row.in.duration, row.out.duration], [400, 150])
  assert.equal(row.in.easing, 'cubic-bezier(0.22, 1, 0.36, 1)')
  assert.ok(row.in.exact && row.out.exact)
  assert.ok(row.pushed.left >= 1 && row.pushed.right >= 1)
})

test('cursor: a 16px follower with lerp 0.15 a frame, blending by difference', () => {
  assert.ok(m.cursor && !m.cursor.lagless)
  near(m.cursor.lerp, 0.15, 0.02, 'cursor lerp')
  assert.deepEqual([m.cursor.w, m.cursor.h], [16, 16])
  assert.equal(m.cursor.blend, 'difference')
})

test('blend: difference on the header and the hero title', () => {
  const b = m.blend.find((x) => x.mode === 'difference')
  assert.ok(b.roles.includes('header') && b.roles.includes('title'))
})

test('marquee: a 4000px track moves 2000px left every 12s', () => {
  const q = m.marquee[0]
  assert.equal(q.dir, 'left'); assert.equal(q.loop, 12000); near(q.speed, 167, 2, 'speed')
  assert.ok(!m.loops.some((l) => l.duration === 12000), 'the marquee is not also a loop')
})

test('the header that slides away on scroll is a scroll bar, not a loop', () => {
  assert.equal(m.header.dom, 'ty')
  assert.equal(m.header.show.duration, 250)
  assert.equal(m.header.show.easing, 'ease')
  assert.ok(!m.cycles.some((c) => c.els.some((e) => e.y === 0 && e.w > 1000)))
})

test('split reveal: masked words rise 30px, 60ms apart, 700ms', () => {
  const p = m.load.find((x) => x.split === 'words')
  assert.ok(p, 'split words found')
  assert.ok(p.masked)
  assert.equal(p.duration, 700); assert.equal(p.stagger, 60); near(p.props.ty[0], 30, 1, 'rise')
})
