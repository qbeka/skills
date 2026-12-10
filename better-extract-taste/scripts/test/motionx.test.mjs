// The motion probes' analysis, on synthetic records whose truth is known: no browser, so each runs in milliseconds.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decay, smoothOf, cursorOf, textFxOf, introOf, hoverFxOf, marqueeOf } from '../lib/motionx.js'
import { splitOf, analyse } from '../lib/motion.js'
import { motionLines } from '../lib/render.js'
import { toJson, toTailwind } from '../lib/export.js'

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: measured ${a}, truth ${b} ± ${tol}`)
const frames = (ms, f) => Array.from({ length: Math.round(ms / 16.67) }, (_, i) => f(i * 16.67, i))

test('decay reads the rate of a gap that closes by a share each frame', () => {
  const d = decay(frames(600, (t) => [t, 300 * Math.exp(-0.006 * t)]))
  near(d.lambda, 0.006, 1e-6, 'lambda'); assert.ok(d.r2 > 0.999)
})

test('smooth scroll: Lenis lerp 0.1, a native jump, and a duration scroller', () => {
  // Lenis: gap·e^(−lerp·60·t)
  const lenis = { wheel: 50, s: frames(1300, (t) => { const y = t < 66 ? 0 : 360 * (1 - Math.exp(-0.1 * 60 * (t - 66) / 1000)); return [t, Math.round(y), Math.round(y)] }) }
  const a = smoothOf({ lib: 'Lenis 1.3.0' }, lenis)
  assert.equal(a.kind, 'lerp'); near(a.lerp, 0.1, 0.005, 'lerp'); assert.equal(a.lib, 'Lenis 1.3.0')
  const native = { wheel: 50, s: frames(500, (t) => [t, t > 60 ? 360 : 0, t > 60 ? 360 : 0]) }
  assert.equal(smoothOf({ lib: '' }, native), null)
  // 1000ms of an ease-in-out: not a lerp, so a duration and a curve
  const io = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
  const dur = { wheel: 50, s: frames(1400, (t) => { const y = 360 * io(Math.min(1, Math.max(0, (t - 66) / 1000))); return [t, y, y] }) }
  const c = smoothOf({ lib: '' }, dur)
  assert.equal(c.kind, 'duration'); near(c.duration, 1000, 60, 'duration')
})

test('cursor: a follower at lerp 0.2 a frame, and a custom cursor drawn on the pointer', () => {
  let p = [300, 400]
  const rows = []
  const ptr = (i) => (i < 5 ? [300, 400] : i < 45 ? [1000, 500] : [500, 300])
  for (let i = 0; i < 80; i++) { const m = ptr(i); rows.push([i * 16.67, m[0], m[1], p[0], p[1], m[0], m[1]]); p = [p[0] + (m[0] - p[0]) * 0.2, p[1] + (m[1] - p[1]) * 0.2] }
  const c = cursorOf({ els: [{ tag: 'div', w: 20, h: 20, blend: 'exclusion', pe: 'none' }, { tag: 'div', w: 8, h: 8, blend: 'normal', pe: 'none' }], s: rows })
  near(c.lerp, 0.2, 0.01, 'lerp'); assert.equal(c.blend, 'exclusion'); assert.equal(c.w, 20)
  const only = cursorOf({ els: [{ tag: 'div', w: 8, h: 8, blend: 'normal', pe: 'none' }], s: rows.map((r) => [r[0], r[1], r[2], r[5], r[6]]) })
  assert.ok(only.lagless)
})

test('text: a shuffle whose last scramble and restore share a frame still counts its four steps over 250ms', () => {
  // locomotive.ca: 4 scrambles 62.5ms apart, the 4th overwritten by the restore in the same frame
  const h = { s: [[0, 0, 0, 100, 20]], ids: [1], tags: ['a'], fs: [16], rest: [{}], over: [{}], target: 0, t0: 0, tm: 500, t1: 800, texts: [{ el: 1, n: 4, len: 4, restored: true, prefix: false, sameLen: true, scrambled: true, symbols: false, times: [0, 62, 125, 187], dur: 187, afterLeave: false }] }
  const fx = hoverFxOf(h, 'nav', [])
  assert.equal(fx.text.kind, 'shuffle'); assert.equal(fx.text.steps, 4); near(fx.text.duration, 250, 2, 'duration')
  // on load, outside any hover: a scramble
  const t = textFxOf([{ el: 2, t0: 100, n: 8, len: 6, dur: 350, times: [0, 50, 100, 150, 200, 250, 300, 350], sameLen: true, scrambled: true, symbols: true, restored: false, prefix: false }], { scroll1: 3000, hover: [] })
  assert.deepEqual([t[0].kind, t[0].trigger, t[0].steps, t[0].interval], ['scramble', 'load', 8, 50])
})

test('intro: a curtain that slides up 900px over a fitted 600ms, and a cover that never leaves is no intro', () => {
  const s = [[20, '1|none|none|0|0|visible|block']]
  for (let t = 1000; t <= 1600; t += 16) { const x = (t - 1000) / 600, e = 1 - (1 - x) ** 3; s.push([t, `1|matrix(1, 0, 0, 1, 0, ${-900 * e})|none|${Math.round(-900 * e)}|0|visible|block`]) }
  const it = introOf({ el: 1, fill: 'rgb(10, 10, 10)', t0: 20, gone: 1500, s, text: 0 }, [], [], 900)
  assert.equal(it.leave.how, 'slides up'); near(it.leave.px, 900, 20, 'travel'); near(it.leave.duration, 600, 60, 'duration')
  assert.equal(introOf({ el: 1, fill: '#000', t0: 20, gone: null, s, text: 0 }, [], []), null)
})

test('marquee: translateX(-50%) on a 3000px track over 20s is 75px/s', () => {
  const raw = { anims: [{ el: 1, iterations: Infinity, duration: 20000, keyframes: [{ offset: 0, transform: 'none' }, { offset: 1, transform: 'matrix(1, 0, 0, 1, -50, 0)', traw: 'translateX(-50%)' }] }], tracks: [] }
  const q = marqueeOf(raw, { 1: { w: 3000, y: 500 } }, 1440)
  assert.deepEqual([q[0].px, q[0].speed, q[0].dir], [1500, 75, 'left'])
})

test('split: letters, words and masked lines tell themselves apart', () => {
  const box = (text, w, extra = {}) => ({ tag: 'span', text, w, h: 40, fs: 32, inl: true, ...extra })
  assert.equal(splitOf('abcdef'.split('').map((c) => box(c, 20))).split, 'letters')
  assert.deepEqual(splitOf(['one', 'two', 'three', 'four'].map((w) => box(w, 80, { ov: true }))), { split: 'words', masked: true })
  assert.equal(splitOf(['a line of words', 'another line here', 'and a third one', 'the last line'].map((w) => box(w, 600, { inl: false }))).split, 'lines')
  assert.deepEqual(splitOf([box('x', 20)]), {})
})

test('a fixed bar that fades in and out while scrolling is a scroll answer, not a loop', () => {
  const kf = (a, b) => [{ offset: 0, easing: 'ease', opacity: String(a) }, { offset: 1, easing: 'ease', opacity: String(b) }]
  const anims = [1, 2, 3, 4].map((k) => ({ el: 7, t: 3000 + k * 900, st: 3000 + k * 900, delay: 0, duration: 200, easing: 'ease', iterations: 1, timeline: 'DocumentTimeline', type: 'CSSTransition', phase: 'scroll1', sy: k * 750, keyframes: k % 2 ? kf(0, 1) : kf(1, 0) }))
  const m = analyse({ anims, tracks: [], desc: { 7: { tag: 'div', y: 0, w: 1440, h: 60, fx: true } } }, { scroll1: 2900, scroll2: [9000, 9500], hover: [], stops: [], vw: 1440 })
  assert.equal(m.cycles.length, 0)
  assert.equal(m.header.dom, 'o'); assert.equal(m.header.show.duration, 200)
})

test('lines: video is footage, an intro reads in order, and a header bar is no loop', () => {
  const t = { refs: [{ ref: 'https://a.test', i: 0 }], motion: { moments: [], loops: [], media: [{ tag: 'video', video: true, y: 0 }], ambient: { moved: 0.2 }, header: { dom: 'ty', show: { props: { ty: [-80, 0] }, duration: 250, easing: 'ease', exact: true }, hide: { props: { ty: [0, -80] } }, h: 80 }, intro: { fill: 'rgb(0, 0, 0)', total: 3700, inner: [], text: null, leave: { how: 'fades', duration: 900, easing: { css: 'cubic-bezier(0.215, 0.61, 0.355, 1)' }, exact: true, start: 3100 } } } }
  const lines = motionLines(t)
  assert.ok(lines.some((l) => /^Video: a <video> plays/.test(l)))
  assert.ok(!lines.some((l) => /^(Ambient|Moment from frames|Unmeasured)/.test(l)), 'the video is not ambient motion or a moment')
  assert.ok(lines.some((l) => /^Intro: a #000000 curtain .* fades over 900ms cubic-bezier\(0\.215, 0\.61, 0\.355, 1\) \(exact\)/.test(l)))
  assert.ok(lines.some((l) => /^Scroll: the fixed 80px header slides 80px away scrolling down/.test(l)))
  assert.ok(!lines.some((l) => /runs on its own/.test(l)))
})

test('tokens.json: a spring is an object, a lerp a number, a curve with its duration; Tailwind gets the durations', () => {
  const md = `# Taste · t
site · captured 2026-12-10

## Tokens
\`\`\`css
:root {
  --taste-ease:        var(--taste-spring); /* entrances, fitted */
  --taste-spring:      linear(0, 0.4, 0.9, 1.05, 1); /* spring 170/26/1 (stiffness/damping/mass) as linear() */
  --taste-scroll-lerp: 0.1; /* smooth scroll, half the gap every 116ms */
  --taste-slot-in:     450ms cubic-bezier(0.23, 1, 0.32, 1); /* slot opening, exact */
  --taste-shuffle:     250ms; /* letters shuffle on hover */
  --taste-slot:        1.5em; /* hover opens a slot */
}
\`\`\`
`
  const j = JSON.parse(toJson(md, 'a.test'))
  assert.deepEqual(j.spring.spring.$value, { stiffness: 170, damping: 26, mass: 1 })
  assert.deepEqual(j.number['scroll-lerp'], { $type: 'number', $value: 0.1, $description: 'smooth scroll, half the gap every 116ms' })
  assert.deepEqual(j.easing['slot-in'].$value, [0.23, 1, 0.32, 1])
  assert.equal(j.duration['slot-in'].$value, '450ms')
  assert.equal(j.duration.shuffle.$value, '250ms')
  assert.equal(j.size.slot.$value, '1.5em')
  const tw = toTailwind(md, 'a.test')
  assert.match(tw, /"slot-in": "450ms"/)
  assert.match(tw, /"spring": "linear\(0, 0.4, 0.9, 1.05, 1\)"/)
})
