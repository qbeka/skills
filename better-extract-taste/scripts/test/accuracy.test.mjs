// Round 10: six things a ramp.com reading got wrong, each a trap in fixtures/accuracy.html or a table of known values.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { captureUrl } from '../lib/capture.js'
import { derive, blend, pressScale, roundShadow } from '../lib/model.js'
import { animName } from '../lib/motion.js'
import { hueName, parse } from '../lib/color.js'
import { tasteMd, readKeep, motionLines, drafts } from '../lib/render.js'
import { signatureMoves } from '../lib/profile.js'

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

/* 2. gradient text */
test('gradient text on small labels is not gradient-filled headlines', () => {
  assert.equal(t.profile.colour.gradText, true)
  assert.equal(t.profile.colour.gradHead, false)
  assert.doesNotMatch(md, /Gradient-filled headline text/)
  assert.doesNotMatch(md, /one fills headline text/)
})

test('gradient headlines are claimed when headlines carry them', () => {
  const base = { palette: [], type: [], fonts: {}, profile: { colour: { gradText: true, gradHead: true, gradients: [] } } }
  assert.ok(signatureMoves(base).includes('Gradient-filled headline text'))
  const small = { ...base, profile: { colour: { gradText: true, gradHead: false, gradSize: 12, gradients: [] } } }
  assert.ok(!signatureMoves(small).some((m) => /headline text/.test(m) && !/never/.test(m)))
})

/* 3. colour names */
test('colour names follow the hue a designer sees', () => {
  const table = {
    '#e4f222': 'lime', '#c0ff00': 'lime', '#9acd32': 'lime', '#84cc16': 'lime', '#7fff00': 'lime',
    '#ffff00': 'yellow', '#ffd700': 'yellow', '#eab308': 'yellow', '#808000': 'olive', '#556b2f': 'olive',
    '#32cd32': 'green', '#22c55e': 'green', '#10b981': 'green', '#14b8a6': 'teal', '#06b6d4': 'cyan',
    '#0ea5e9': 'blue', '#3b82f6': 'blue', '#0066ff': 'blue', '#5e6ad2': 'blue', '#635bff': 'indigo',
    '#8b5cf6': 'violet', '#a855f7': 'violet', '#d946ef': 'magenta', '#800080': 'purple', '#ec4899': 'pink',
    '#f43f5e': 'red', '#ef4444': 'red', '#ff6363': 'red', '#ff4500': 'orange', '#f97316': 'orange', '#f59e0b': 'orange',
    '#8b4513': 'brown', '#777777': 'grey', '#f9f8f5': 'white', '#0c0a08': 'black',
  }
  for (const [h, name] of Object.entries(table)) assert.equal(hueName(parse(h)), name, h)
})

test('the lime accent is called lime in the Feels line', () => {
  assert.equal(t.palette.find((c) => c.role === 'accent')?.hex, '#e4f222')
  assert.match(drafts(t).feels, /one lime accent/)
  assert.doesNotMatch(md, /green accent/)
})

/* 4. light means under 400 */
test('weight 400 is regular, never light', () => {
  const disp = t.type.find((x) => x.role === 'display')
  assert.equal(disp.weight, 400)
  assert.doesNotMatch(md, /set light: weight 400/)
  assert.match(drafts(t).feels, /regular-weight/)
  const light = { palette: [], fonts: {}, profile: {}, type: [{ role: 'display', size: 64, weight: 300, ls: 0 }] }
  assert.ok(signatureMoves(light).some((m) => /Big type set light: weight 300/.test(m)))
  const reg = { ...light, type: [{ role: 'display', size: 64, weight: 400, ls: 0 }] }
  assert.ok(!signatureMoves(reg).some((m) => /light/.test(m)))
})

/* 5. hashed names */
test('loop names lose their CSS-module hash', () => {
  const loop = lines.find((l) => /^Loop:/.test(l))
  assert.ok(loop, lines.join('\n'))
  assert.match(loop, /^Loop: shimmer 1400ms/)
  assert.ok(!lines.some((l) => /kVRdyW/.test(l)))
})

test('animName keeps the readable part of a hashed keyframe name', () => {
  const table = { kVRdyW_shimmer: 'shimmer', Hero_shimmer__x7Yz2: 'shimmer', 'page-module__E0kJGG__shimmer': 'shimmer', _shimmer_1a2b3_45: 'shimmer', Marquee_scroll__3fKq9: 'scroll', fade_in_up: 'fade_in_up', fadeIn: 'fadeIn', 'pulse-glow': 'pulse-glow', spin: 'spin', bcCCNc: '', 'sc-AxjAm': '' }
  for (const [n, want] of Object.entries(table)) assert.equal(animName(n), want, n)
})

/* 6. shadow numbers */
test('the shadow token is the computed shadow in sensible numbers', () => {
  assert.equal(t.shape.shadow, 'rgba(0, 0, 0, 0.11) 0px 6px 6px 0px')
  assert.match(md, /--taste-shadow: +rgba\(0, 0, 0, 0\.11\) 0px 6px 6px 0px;/)
  assert.equal(roundShadow('rgba(0, 0, 0, 0.15) 0px 1.853px 5.559px 0px'), 'rgba(0, 0, 0, 0.15) 0px 2px 6px 0px')
  assert.equal(roundShadow('rgba(86, 131, 210, 0.047) 0px 0px 0px 0.379679px'), 'rgba(86, 131, 210, 0.05) 0px 0px 0px 0.5px')
})

/* found on the re-run: a treatment on a few pictures is not the site's picture style */
test('three blended textures among 23 pictures are not "duotone pictures"', () => {
  const base = { palette: [], type: [], fonts: {} }
  const few = signatureMoves({ ...base, profile: { comp: { images: { n: 23, fx: ['duotone or blend (3)'] } } } })
  assert.ok(!few.some((m) => /Duotone/.test(m)), few.join('\n'))
  const most = signatureMoves({ ...base, profile: { comp: { images: { n: 6, fx: ['duotone or blend (4)', 'greyscale (5)'] } } } })
  assert.ok(most.includes('Duotone or blended pictures') && most.includes('Greyscale pictures'), most.join('\n'))
})

test('big gradient numerals outside the headlines are display text, not headlines', () => {
  const base = { palette: [], type: [], fonts: {} }
  const stats = signatureMoves({ ...base, profile: { colour: { gradText: true, gradHead: true, gradHeadline: false, gradSize: 48, gradients: [] } } })
  assert.ok(stats.includes('Gradient-filled display text at 48px, not on headlines'), stats.join('\n'))
})

test('stacked copies of one card count once: the card corner is 12px, not the deck\'s 16px', () => {
  assert.equal(t.shape.card, 12)
})

test('videos, canvases and text effects that run by themselves are motion: no "nothing else moves"', () => {
  const c = (hex, rgb, a = 1, role) => ({ hex, rgb, a, css: hex, role, share: 0.1 })
  const t0 = { dark: false, palette: [c('#ffffff', [255, 255, 255], 1, 'ground'), c('#0c0a08', [12, 10, 8], 1, 'ink')], type: [{ role: 'display', fam: 'X', size: 64, weight: 400, lh: 1, ls: 0 }, { role: 'body', fam: 'X', size: 16, weight: 400, lh: 1.4, ls: 0 }], fonts: {}, shape: null, space: {} }
  const still = drafts({ ...t0, motion: { hover: { ms: 300, ease: 'ease' } } }).rules
  assert.match(still, /nothing else moves on its own/)
  for (const extra of [{ media: [{ tag: 'video', video: true, y: 500 }] }, { text: [{ kind: 'count', trigger: 'load' }] }, { ambient: { moved: 0.2 } }]) {
    assert.doesNotMatch(drafts({ ...t0, motion: { hover: { ms: 300, ease: 'ease' }, ...extra } }).rules, /nothing else moves/, JSON.stringify(extra))
  }
})

test('a see-through secondary ink is named with its alpha, not as the ink twice', () => {
  const c = (hex, rgb, a = 1, role) => ({ hex, rgb, a, css: a < 1 ? `rgba(${rgb.join(', ')}, ${a})` : hex, role, share: 0.1 })
  const t0 = { dark: false, palette: [c('#ffffff', [255, 255, 255], 1, 'ground'), c('#0c0a08', [12, 10, 8], 1, 'ink'), c('#0c0a08', [12, 10, 8], 0.6, 'ink-soft'), c('#e4f222', [228, 242, 34], 1, 'accent')], type: [{ role: 'display', fam: 'X', size: 64, weight: 400, lh: 1, ls: 0 }, { role: 'body', fam: 'X', size: 16, weight: 400, lh: 1.4, ls: 0 }], fonts: {}, shape: null, space: {}, motion: {} }
  const r = drafts(t0).rules
  assert.match(r, /the rest is #ffffff, #0c0a08 and #0c0a08 at 60%/)
})

test('consent-manager variables are not the site\'s danger colour; the page-wide ::selection wins', () => {
  assert.doesNotMatch(md, /--fides-/)
  assert.match(md, /Selection: #111111 on #e4f222/)
})
