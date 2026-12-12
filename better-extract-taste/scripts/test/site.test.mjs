// Captures examples/site (our own page, known motion) end to end and checks what Round 1 lost:
// the bold moves survive as moments, the pinned sideways track is read as horizontal scroll, and the canvas draws them from data.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { spawnSync } from 'node:child_process'
import { captureUrl, cutClips } from '../lib/capture.js'
import { derive, blend, shadowNote } from '../lib/model.js'
import { tasteMd, renderCanvas } from '../lib/render.js'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const site = pathToFileURL(join(HERE, '../../examples/site/index.html')).href
let cap, t, dir

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'taste-site-'))
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
  cap = await captureUrl(browser, site, dir, () => {})
  await browser.close()
  const d = { ...(await derive(cap)), slug: 'site', shots: cap.shots }
  t = blend([d], [1])
}, { timeout: 120000 })
after(() => dir && rmSync(dir, { recursive: true, force: true }))

test('the 900ms scale-in from 0.06 survives as a moment with its exact overshooting curve', () => {
  const m = t.motion.moments.find((x) => x.props.s)
  assert.ok(m, 'scale-in kept')
  assert.equal(m.duration, 900)
  assert.equal(m.easing.css, 'cubic-bezier(0.2, 1.25, 0.4, 1)')
  assert.ok(Math.abs(m.props.s[0] - 0.06) < 0.01)
  assert.match(m.what, /overshooting/)
})

test('the card snap keeps its transform curve, not the opacity curve it travels with', () => {
  assert.equal(t.motion.enter.easing, 'cubic-bezier(0.3, 1.35, 0.6, 1)')
  assert.equal(t.motion.enter.duration, 260)
  // the four cards start 70ms apart (grouping can split under load, so read every card's own start)
  const starts = [...cap.motion.load, ...(cap.motion.reveal || [])].filter((p) => p.props.tx && p.duration === 260).flatMap((p) => p.els.map((e) => p.start + e.t)).sort((a, b) => a - b)
  assert.equal(starts.length, 4, `cards seen: ${starts.length}`)
  const gaps = starts.slice(1).map((x, i) => x - starts[i]).sort((a, b) => a - b)
  assert.ok(Math.abs(gaps[1] - 70) <= 15, `median gap ${gaps[1]}ms`)
})

test('a pinned sideways track is horizontal scroll, not parallax', () => {
  const h = t.motion.scrub.find((s) => s.horizontal)
  assert.ok(h, 'horizontal scrub found')
  assert.ok(h.track > 1000, `track ${h.track}px`)
  assert.ok(h.samples.length > 8)
  // the samples are monotonic: vertical scroll drives the track one way
  for (let i = 1; i < h.samples.length; i++) assert.ok(h.samples[i][1] >= h.samples[i - 1][1] - 0.02)
})

test('the ground is the paper, not the tall navy band further down', () => {
  assert.equal(t.palette.find((p) => p.role === 'ground').hex, '#ffffff')
  assert.equal(t.palette.find((p) => p.role === 'band').hex, '#22324a')
})

test('the video lines up with the moments: clipAt falls inside the recording', () => {
  assert.equal(cap.shots.video, 'source.webm')
  const m = t.motion.moments[0]
  assert.ok(m.clipAt >= 0 && m.clipAt < 20, `clipAt ${m.clipAt}`)
})

test('the canvas draws moments beside their own clip, and the scroll piece on the source page from samples', () => {
  cutClips(t, () => dir)
  writeFileSync(join(dir, 'taste.md'), tasteMd(t, 'test', {}))
  renderCanvas(dir, t, 'test')
  const html = readFileSync(join(dir, 'index.html'), 'utf8')
  assert.match(html, /<template id="moment-1"[\s\S]*?data-src="capture\/site\/moment-1\.webm"[\s\S]*?data-clip=/)
  assert.match(html, /<template id="moment-2"[\s\S]*?data-src="capture\/site\/moment-2\.webm"/)
  assert.match(html, /Motion · scroll, horizontal track/)
  // the scroll piece is the source's own page in strips, the track cropped at whole cards
  assert.match(html, /<template id="scroll"[\s\S]*?class="pg" alt="" src="capture\/site\/page-\d\.jpg"/)
  assert.ok(t.motion.scrub.find((s) => s.horizontal).cx?.length >= 4)
  assert.doesNotMatch(html, /class="ln"/)
})

test('each moment clip is its own short VP8 file that Chrome decodes', async () => {
  const probe = (f) => spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name:format=duration', '-of', 'csv=p=0', join(dir, f)], { encoding: 'utf8' }).stdout.trim().split(/\s+/)
  const [codec, dur] = probe('moment-1.webm')
  assert.equal(codec, 'vp8')
  assert.ok(+dur > 2 && +dur < 6, `clip ${dur}s`)
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
  try {
    const p = await browser.newPage()
    writeFileSync(join(dir, 'play.html'), '<video muted src="moment-1.webm"></video><video muted src="moment-2.webm"></video>')
    await p.goto(pathToFileURL(join(dir, 'play.html')).href)
    const r = await p.evaluate(async () => Promise.all([...document.querySelectorAll('video')].map(async (v) => { await v.play().catch(() => {}); await new Promise((ok) => setTimeout(ok, 1200)); return { err: v.error?.message || null, t: v.currentTime } })))
    for (const x of r) { assert.equal(x.err, null); assert.ok(x.t > 0.5, `played to ${x.t}s`) }
  } finally { await browser.close() }
})

test('a shadow is summarised, never cut mid-value', () => {
  assert.equal(shadowNote('rgba(0, 0, 0, 0.08) 0px 0px 0px 1px, rgba(0, 0, 0, 0.04) 0px 2px 2px 0px'), '1px ring 8% + 2px soft 4%')
})

test('the film keeps the page clock: its first scroll cut lands where the frames say the page moved', () => {
  const film = cap.shots.film
  const moved = film.find((r) => r[2] > 0)[0]
  const out = spawnSync('ffmpeg', ['-hide_banner', '-i', join(dir, 'source.webm'), '-vf', "select='gt(scene,0.1)',showinfo", '-f', 'null', '-'], { encoding: 'utf8' }).stderr
  const cut = +out.match(/pts_time:([\d.]+)/)[1]
  assert.ok(Math.abs(cut - moved) < 0.15, `cut ${cut}s, page moved at ${moved}s`)
  // and the scale-in clip never leaves the first screen
  const seg = film.find((r) => r[0] <= t.motion.moments[0].clipAt && t.motion.moments[0].clipAt <= r[1])
  assert.equal(seg[2], 0)
})
