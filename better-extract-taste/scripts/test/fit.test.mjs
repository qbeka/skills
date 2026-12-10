// Curve fitting recovers known easings from sampled points.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bezier, spring, fitCurve, easingFn } from '../lib/fit.js'

const sample = (f, start, duration, n = 40, jitter = 0) => {
  let s = 7
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * jitter
  return Array.from({ length: n }, (_, i) => { const t = start + (i / (n - 1)) * duration * 1.15; const u = Math.min(1, Math.max(0, (t - start) / duration)); return { t, p: f(u) + rnd() } })
}

// flat tails (expo out) and flat starts (ease-in) make duration and start trade off against each other,
// so the test that matters is the motion in time: the fitted move must sit on the true one at every sample
for (const [name, cp, dur, tol] of [['expo out', [0.16, 1, 0.3, 1], 600, 0.25], ['ease-out', [0, 0, 0.58, 1], 400, 0.06], ['ease-in-out', [0.42, 0, 0.58, 1], 900, 0.06]]) {
  test(`fits ${name} at ${dur}ms`, () => {
    const pts = sample(bezier(...cp), 120, dur, 40, 0.004)
    const r = fitCurve(pts)
    assert.equal(r.kind, 'bezier')
    assert.ok(Math.abs(r.duration - dur) / dur < tol, `duration ${r.duration} vs ${dur}`)
    const f = bezier(...r.bezier), g = bezier(...cp)
    for (let t = 120; t <= 120 + dur * 1.1; t += dur / 40) {
      const a = f(Math.min(1, Math.max(0, (t - r.start) / r.duration))), b = g(Math.min(1, Math.max(0, (t - 120) / dur)))
      assert.ok(Math.abs(a - b) < 0.03, `at ${Math.round(t)}ms: ${a.toFixed(3)} vs ${b.toFixed(3)}`)
    }
  })
}

test('an overshooting move fits as a spring and exports linear()', () => {
  const f = spring(260, 14)
  const pts = Array.from({ length: 60 }, (_, i) => ({ t: 50 + i * 16, p: f((i * 16) / 1000) }))
  const r = fitCurve(pts)
  assert.equal(r.kind, 'spring')
  assert.ok(Math.abs(r.stiffness - 260) / 260 < 0.1, `stiffness ${r.stiffness}`)
  assert.ok(Math.abs(r.damping - 14) / 14 < 0.1, `damping ${r.damping}`)
  assert.match(r.css, /^linear\(/)
  const e = easingFn(r.css)
  for (let x = 0.05; x <= 1; x += 0.05) assert.ok(Math.abs(e(x) - f((x * r.duration) / 1000)) < 0.03, `at ${x.toFixed(2)}`)
})

test('easingFn reads named, cubic-bezier and linear() easings', () => {
  assert.ok(Math.abs(easingFn('linear')(0.3) - 0.3) < 1e-9)
  assert.ok(Math.abs(easingFn('ease-out')(0.5) - bezier(0, 0, 0.58, 1)(0.5)) < 1e-6)
  assert.ok(Math.abs(easingFn('cubic-bezier(.16,1,.3,1)')(0.5) - bezier(0.16, 1, 0.3, 1)(0.5)) < 1e-6)
  assert.ok(Math.abs(easingFn('linear(0, 0.8 50%, 1)')(0.25) - 0.4) < 1e-6)
})
