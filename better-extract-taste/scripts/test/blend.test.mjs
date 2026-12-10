// Blending by assignment: each facet comes whole from one ref, dealt out by weight, so every value is one a real source uses
// and every ref owns a share that matches its weight.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blend, strengths, tokens, lightsOf } from '../lib/model.js'
import { assign, FACETS } from '../lib/assign.js'
import { parse } from '../lib/color.js'

const c = (hex, role, share) => ({ hex, css: hex, a: 1, rgb: parse(hex).slice(0, 3), role, where: role, share })
const ref = (ref, kind, palette, extra = {}) => ({ ref, kind, title: ref, palette, type: [], fonts: {}, shape: { control: 6, card: 12 }, space: { section: 96, width: 1200 }, motion: null, controls: [], dark: false, ...extra })
const move = (ms, css, props = { o: [0, 1] }, score = 20) => ({ duration: ms, easing: { css, kind: 'css' }, props, score, exact: true })
// a facet counts as owned only where the refs differ on it
const held = (t, h) => Object.entries(t.blendMap).filter(([f, x]) => x === h && !t.shared.includes(f)).length

const A = ref('https://a.test', 'url', [c('#ffffff', 'ground', 0.8), c('#111111', 'ink', 0.1), c('#8a8a8a', 'accent', 0.1)], {
  type: [{ role: 'body', fam: 'Inter', size: 16, weight: 400, lh: 1.4 }], fonts: { Inter: { swap: 'Inter', kept: true } },
  shape: { control: 4, card: 8 }, motion: { enter: move(800, 'cubic-bezier(0.2, 0, 0, 1)'), hover: { ms: 100, ease: 'ease' }, moments: [] },
})
const B = ref('https://b.test', 'url', [c('#000000', 'ground', 0.7), c('#f0f0f0', 'ink', 0.2), c('#2d5bff', 'accent', 0.1)], {
  type: [{ role: 'body', fam: 'Geist', size: 15, weight: 400, lh: 1.4 }], fonts: { Geist: { swap: 'Geist', kept: true } },
  shape: { control: 12, card: 24 },
  motion: { enter: move(200, 'cubic-bezier(0.6, 0, 0.4, 1)'), hover: { ms: 400, ease: 'ease' }, moments: [move(1060, 'cubic-bezier(0.19, 1.06, 0.47, 0.96)', { s: [0.04, 1] }, 400), move(260, 'cubic-bezier(0.25, 1.25, 0.9, 0.87)', { tx: [600, 0] }, 300)], scrub: [{ ch: 'tx', horizontal: true, track: 5056, samples: [[0, 0], [1, 1]] }] },
})

// the reviewer's pair, reduced: a wide product page with a big light headline, and a narrow reading page with a serif italic voice
const WIDE = ref('https://wide.test', 'url', [c('#ffffff', 'ground', 0.78), c('#e5edf5', 'surface', 0.1), c('#061b31', 'ink', 0.08), c('#533afd', 'accent', 0.01)], {
  type: [{ role: 'display', fam: 'Grotesk', size: 48, weight: 300, lh: 1.15 }, { role: 'heading', fam: 'Grotesk', size: 22, weight: 300, lh: 1.1 }, { role: 'body', fam: 'Grotesk', size: 16, weight: 300, lh: 1.4 }],
  fonts: { Grotesk: { source: 'Grotesk', swap: 'IBM Plex Sans', kept: false } }, space: { section: 96, gap: 8, width: 1266 },
  motion: { enter: move(450, 'cubic-bezier(0.33, 1, 0.68, 1)'), hover: { ms: 300, ease: 'ease' }, moments: [move(800, 'ease', { tx: [50, 0] }, 60)], scrub: [{ ch: 'ty', samples: [[0, 0], [1, 1]] }] },
})
const NARROW = ref('https://narrow.test', 'url', [c('#ffffff', 'ground', 0.98), c('#3a3a3a', 'ink', 0.02)], {
  type: [{ role: 'body', fam: 'Grotesk', size: 16, weight: 400, lh: 1.75 }, { role: 'accent-face', fam: 'Newsreader', size: 17, weight: 400, lh: 1.2, italic: true, stack: 'Newsreader, serif' }],
  fonts: { Grotesk: { source: 'Grotesk', swap: 'IBM Plex Sans', kept: false }, Newsreader: { source: 'Newsreader', swap: 'Newsreader', kind: 'serif', kept: true } },
  shape: { control: 50, card: 50 }, space: { section: 128, gap: 24, width: 640 },
  motion: { enter: move(300, 'ease'), hover: null, moments: [] },
})

test('no colour is a mix, and ink is never handed to a ground it cannot be read on', () => {
  for (const w of [[60, 40], [50, 50], [40, 60]]) {
    const t = blend([A, B], w)
    const all = [...A.palette, ...B.palette].map((p) => p.hex)
    for (const p of t.palette) assert.ok(all.includes(p.hex), `${p.hex} is in a source`)
    const g = t.palette.find((p) => p.role === 'ground').hex, k = t.palette.find((p) => p.role === 'ink').hex
    assert.ok((g === '#ffffff') === (k === '#111111'), `${k} on ${g}`)
  }
})

test('durations are kept as measured, never averaged', () => {
  const t = blend([A, B], [60, 40])
  assert.ok([800, 200].includes(t.motion.enter.duration))
  assert.ok([100, 400].includes(t.motion.hover.ms))
  assert.notEqual(blend([A, B], [50, 50]).motion.enter.duration, 400)
})

test('at 50/50 each ref owns half of the facets; at 70/30 the split is 7 to 3', () => {
  // counted over the facets that differ (Sainte-Laguë seats: 9 differing facets split 5 to 4, and 6 to 3 at 70/30)
  const half = blend([WIDE, NARROW], [50, 50])
  const open = FACETS.filter((f) => half.blendMap[f] && !half.shared.includes(f)).length
  assert.equal(held(half, 'wide.test') + held(half, 'narrow.test'), open)
  assert.ok(Math.abs(held(half, 'wide.test') - held(half, 'narrow.test')) <= 1)
  const lean = blend([WIDE, NARROW], [70, 30])
  assert.equal(held(lean, 'wide.test'), Math.round(open * 0.7))
  assert.equal(held(blend([WIDE, NARROW], [97, 3]), 'narrow.test'), 0)
})

test('the 50% reading page keeps its ink, its italic serif voice and its narrow column; the product page keeps its headline', () => {
  const t = blend([WIDE, NARROW], [50, 50])
  assert.equal(t.blendMap.ink, 'narrow.test')
  assert.equal(t.blendMap.body, 'narrow.test')
  assert.equal(t.blendMap.measure, 'narrow.test')
  assert.equal(t.blendMap.display, 'wide.test')
  const v = Object.fromEntries(tokens(t).map(([k, val, note]) => [k, { val, note }]))
  assert.equal(v['--taste-ink'].val, '#3a3a3a')
  assert.match(v['--taste-accent-face'].val, /^"Newsreader", Georgia, serif/)
  assert.match(v['--taste-accent-face'].note, /italic/)
  assert.equal(v['--taste-measure'].val, '640px')
  const disp = t.type.find((x) => x.role === 'display')
  assert.deepEqual([disp.size, disp.weight], [48, 300])
  assert.equal(t.type.find((x) => x.role === 'body').lh, 1.75)
})

test('a facet one ref lacks comes from the ref that has it, whatever the weights', () => {
  for (const w of [[30, 70], [10, 90]]) assert.equal(blend([WIDE, NARROW], w).blendMap.display, 'wide.test')
  assert.equal(blend([WIDE, NARROW], [90, 10]).blendMap.scroll, 'wide.test')
})

test('shape is taken whole: both radii from the same ref', () => {
  const t = blend([A, B], [75, 25])
  assert.deepEqual([t.shape.control, t.shape.card], t.blendMap.shape === 'a.test' ? [4, 8] : [12, 24])
})

test('tokens say where each value came from, and moments become tokens', () => {
  const t = blend([A, B], [60, 40])
  const v = Object.fromEntries(tokens(t).map(([k, val, note]) => [k, { val, note }]))
  const by = (f) => t.blendMap[f]
  assert.ok(v['--taste-ground'].note.endsWith(by('structure')))
  if (v['--taste-accent']) assert.ok(v['--taste-accent'].note.endsWith(by('accent')))
  if (by('motion') === 'b.test') assert.equal(v['--taste-moment-1'].val, '1060ms cubic-bezier(0.19, 1.06, 0.47, 0.96)')
})

test('assign is the same function the canvas slider runs', () => {
  const list = [WIDE, NARROW].map((r, i) => ({ i, w: [0.5, 0.5][i], s: strengths(r), L: lightsOf(r) }))
  const owner = assign(list)
  assert.deepEqual(Object.keys(owner), FACETS)
  const live = new Function('return ' + assign.toString())()(list)
  assert.deepEqual(live, owner)
  const flipped = assign(list.map((r) => ({ ...r, w: r.i ? 0.9 : 0.1 })))
  assert.equal(Object.values(flipped).filter((x) => x === 1).length, 7)
})

test('an ink that cannot read on the other ground stays with the structure, and its ref is paid back with another facet', () => {
  const dark = { i: 0, w: 60, L: { ground: 0, ink: 0.72 }, s: { structure: 1.4, ink: 0.92, accent: 0, display: 1, body: 0.8, measure: 0.6, motion: 0.57, scroll: 0, shape: 1, density: 1 } }
  const paper = { i: 1, w: 40, L: { ground: 1, ink: 0.32 }, s: { structure: 1, ink: 0.97, accent: 0.93, display: 0, body: 0.7, measure: 0.6, motion: 0, scroll: 0.6, shape: 1, density: 1 } }
  const o = assign([dark, paper])
  assert.equal(o.ink, 0)
  assert.equal(Object.values(o).filter((x) => x === 1).length, 4, JSON.stringify(o))
})

// Round 3 review: at 50/50 a product page lost its blue accent, its pill buttons and its 28px cards to a page with a navy link
// colour and square corners, and kept only facets where the two were alike
const PRODUCT = ref('https://product.test', 'url', [c('#ffffff', 'ground', 0.8), c('#f5f5f7', 'surface', 0.1), c('#1d1d1f', 'ink', 0.05), c('#0066cc', 'accent', 0.004)], {
  type: [{ role: 'display', fam: 'SF Pro Display', size: 56, weight: 600, lh: 1.07 }, { role: 'body', fam: 'SF Pro Text', size: 17, weight: 400, lh: 1.47 }],
  fonts: { 'SF Pro Display': { source: 'SF Pro Display', system: true, swap: 'Inter' }, 'SF Pro Text': { source: 'SF Pro Text', system: true, swap: 'Inter' } },
  shape: { control: 999, card: 28, pill: true }, space: { section: 160, gap: 20, width: 1260 }, motion: null,
})
const BOARD = ref('https://board.test', 'url', [c('#ffffff', 'ground', 0.8), c('#f7f7f7', 'surface', 0.01), c('#ededed', 'surface-2', 0.06), c('#000000', 'ink', 0.02), c('#00075f', 'accent', 0.09)], {
  type: [{ role: 'body', fam: 'Areal', size: 19.2, weight: 400, lh: 1.3 }], fonts: { Areal: { source: 'Areal', swap: 'IBM Plex Sans' } },
  shape: { control: 3, card: 0 }, space: { section: 120, gap: 16 }, motion: { enter: move(240, 'ease'), hover: { ms: 180, ease: 'ease' }, moments: [] },
})

test('at 50/50 the product page keeps its blue accent, pill buttons and card radius, and each ref owns a signature facet', () => {
  for (const w of [[50, 50], [30, 70], [70, 30]]) {
    const t = blend([PRODUCT, BOARD], w)
    if (w[0] >= 50) {
      assert.equal(t.blendMap.accent, 'product.test', JSON.stringify(t.blendMap))
      assert.equal(t.blendMap.shape, 'product.test')
      assert.deepEqual([t.shape.control, t.shape.card], [999, 28])
      assert.equal(t.palette.find((p) => p.role === 'accent').hex, '#0066cc')
    }
    for (const [h, k] of [['product.test', 0], ['board.test', 1]]) {
      if (w[k] < 30) continue
      const sig = Object.entries(t.blendMap).filter(([f, x]) => x === h && ['accent', 'display', 'shape', ...(k ? ['body'] : [])].includes(f))
      assert.ok(sig.length, `${h} at ${w[k]}% owns a signature facet: ${JSON.stringify(t.blendMap)}`)
    }
  }
})

test('a facet where the refs are alike is shared and counts for nobody', () => {
  const t = blend([PRODUCT, BOARD], [50, 50])
  assert.ok(t.diff.structure < 0.15, JSON.stringify(t.diff))
  assert.ok(t.shared.includes('structure'))
  assert.ok(t.diff.accent > 0.5 && t.diff.shape > 0.5)
  const a = held(t, 'product.test'), b = held(t, 'board.test')
  assert.ok(Math.abs(a - b) <= 1, `${a} vs ${b}`)
})

test('at 50/50 a ref that loses an accent tie keeps its colour as the second accent', () => {
  const P = ref('https://p.test', 'url', [c('#ffffff', 'ground', 0.8), c('#111111', 'ink', 0.1), c('#ff2d55', 'accent', 0.05)], { shape: { control: 4, card: 8 } })
  const Q = ref('https://q.test', 'url', [c('#ededed', 'ground', 0.8), c('#111111', 'ink', 0.1), c('#2d5bff', 'accent', 0.05)], { shape: { control: 999, card: 0, pill: true } })
  assert.ok(Math.abs(strengths(P).accent - strengths(Q).accent) < 0.1)
  const t = blend([P, Q], [50, 50])
  const acc = t.palette.filter((x) => /^accent/.test(x.role)).map((x) => x.hex).sort()
  assert.deepEqual(acc, ['#2d5bff', '#ff2d55'])
  // at 70/30 the light ref does not get a second voice by this route
  const u = blend([P, Q], [70, 30])
  assert.equal(u.palette.filter((x) => /^accent/.test(x.role)).length, 1)
})
