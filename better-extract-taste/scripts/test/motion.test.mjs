// Round 2 review: an off-screen ticker on a timer became the entrance and Moment 1. Moves nobody triggered are loops now:
// a long delay, a scripted sequence over 3s, or the same move again on one element. Moves off screen when they ran are dropped.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyse } from '../lib/motion.js'

const kf = (ty) => [{ offset: 0, easing: 'cubic-bezier(0.2, 0, 0, 1)', transform: `matrix(1, 0, 0, 1, 0, ${ty})`, opacity: '0' }, { offset: 1, easing: 'linear', transform: 'matrix(1, 0, 0, 1, 0, 0)', opacity: '1' }]
const anim = (el, t, extra = {}) => ({ el, t, st: t, delay: 0, duration: 500, easing: 'linear', iterations: 1, timeline: 'DocumentTimeline', type: 'CSSAnimation', phase: 'load', sy: 0, keyframes: kf(24), ...extra })
const desc = (y, text) => ({ tag: 'div', text, x: 100, y, w: 300, h: 80, fs: 16 })
const win = { scroll1: 3000, scroll2: [20000, 24000], hover: [], stops: [{ y: 0, t: 3000 }, { y: 750, t: 4000 }, { y: 1500, t: 5000 }, { y: 2250, t: 6000 }] }

test('an entrance on screen at load stays the entrance; a ticker on a timer, a cycle and a long sequence are loops', () => {
  const anims = [
    anim(1, 100), anim(2, 160), anim(3, 220), // a staggered load-in on the first screen
    anim(9, 900, { delay: 4000, duration: 1420 }), anim(10, 900, { delay: 4000, duration: 1420 }), // ticker rows on a 4s timer
    anim(20, 400, { duration: 800 }), anim(20, 1600, { duration: 800 }), // the same move twice on one element
    anim(30, 500, { duration: 4480 }), // a scripted 4.5s sequence
  ]
  const d = { 1: desc(200, 'one'), 2: desc(300, 'two'), 3: desc(400, 'three'), 9: desc(1200, 'Pay'), 10: desc(1220, 'Pay'), 20: desc(500, 'rotating'), 30: desc(600, 'demo') }
  const m = analyse({ anims, tracks: [], desc: d }, win)
  const load = m.load.flatMap((p) => p.els.map((e) => e.el))
  assert.deepEqual(load.sort(), [1, 2, 3])
  const cyc = new Set(m.cycles.flatMap((p) => p.els.map((e) => e.el)))
  for (const el of [9, 10, 20]) assert.ok(cyc.has(el), `${el} is a loop`)
  for (const el of cyc) assert.ok([9, 10, 20, 30].includes(el))
  assert.ok(!m.reveal.length)
  // the sequence over 3s is a loop too when it is alone
  const long = analyse({ anims: [anim(30, 500, { duration: 4480 })], tracks: [], desc: d }, win)
  assert.equal(long.load.length, 0)
  assert.equal(long.cycles[0].els[0].el, 30)
})

test('a move that ran while its element was scrolled out of view is neither an entrance nor a loop', () => {
  // the page was scrolled to 2250 when it ran; the element sits at 400
  const m = analyse({ anims: [anim(5, 6200, { phase: 'scroll1', sy: 2250 })], tracks: [], desc: { 5: desc(400, 'gone') } }, win)
  assert.equal(m.reveal.length, 0)
  assert.equal(m.cycles.length, 0)
  // the same move on an element in view at that scroll is a reveal
  const seen = analyse({ anims: [anim(6, 6200, { phase: 'scroll1', sy: 2250 })], tracks: [], desc: { 6: desc(2500, 'here') } }, win)
  assert.equal(seen.reveal.length, 1)
})
