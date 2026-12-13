// Capture one reference (URL, image or video) into capture.json + pictures. Runs in parallel per ref.
import { mkdirSync, writeFileSync, readFileSync, copyFileSync, existsSync, readdirSync, rmSync, linkSync } from 'node:fs'
import { join, extname, basename } from 'node:path'
import { execFileSync, spawnSync, spawn } from 'node:child_process'
import { captureCrops } from './crops.js'
import { cropSummary } from './breakdown.js'
import { OUTLINE, CANVAS_SPOT, PATTERN_PIXELS, pictureLooks } from './outline.js'
import { ASSETS, saveAssets } from './assets.js'
import { INIT, CONSENT, STILL, UNROLL, SCAN, TARGETS, SNAP, DIGEST, EXPORT, SMOOTHLIB, WHEEL, BLENDS, CURSOR_ON, CURSOR_OFF, TRAIL_ON, TRAIL_OFF, PT_ON, PT_GO, PT_OFF, HOVERS, HOV_ON, HOV_MARK, HOV_END, PROFILE, RESP, FOCUSED, FIELD, SCHEME, HIDE_PROMO } from './inpage.js'
import { parse, light, dist } from './color.js'
import { analyse } from './motion.js'
import { smoothOf, cursorOf, trailOf, pageTOf, textFxOf, introOf, hoverFxOf, hoverSummary, blendOf } from './motionx.js'
import { kmeans, hex } from './color.js'
import { momentTiming, host } from './render.js'
import { fitSpan } from './fit.js'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const IMG = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif' }
const VID = ['.mp4', '.mov', '.webm', '.m4v']

export const kindOf = (ref) => (/^(https?|file):\/\//i.test(ref) ? 'url' : IMG[extname(ref).toLowerCase()] ? 'image' : VID.includes(extname(ref).toLowerCase()) ? 'video' : /^[\w-]+(\.[\w-]+)+/.test(ref) ? 'url' : 'unknown')
export const slugOf = (ref) => (/^file:/.test(ref) ? ref.split('/').slice(-2, -1)[0] : kindOf(ref) === 'url' ? ref.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[/?#].*$/, '') : basename(ref, extname(ref))).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const hasFfmpeg = () => spawnSync('ffmpeg', ['-version']).status === 0

/** decode image buffers in the browser, downsampled; returns [[r,g,b],...] per buffer */
const decoders = new WeakMap()
async function pixels(ctx, bufs, maxDim = 200, crop = null) {
  // one decoding page per context, reused: a new page per call cost 100ms+ each
  let page = decoders.get(ctx)
  if (!page || page.isClosed()) { page = await ctx.newPage(); decoders.set(ctx, page) }
  {
    return await page.evaluate(async ({ urls, maxDim, crop }) => Promise.all(urls.map(async (u) => {
      const img = new Image(); img.src = u; await img.decode()
      // crop: [x0, y0, x1, y1] as fractions of the image, so only that region is decoded into cells
      const [cx0, cy0, cx1, cy1] = crop || [0, 0, 1, 1], iw = img.width * (cx1 - cx0), ih = img.height * (cy1 - cy0)
      const s = Math.min(1, maxDim / Math.max(iw, ih)), w = Math.max(1, Math.round(iw * s)), h = Math.max(1, Math.round(ih * s))
      const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.drawImage(img, img.width * cx0, img.height * cy0, iw, ih, 0, 0, w, h)
      const d = x.getImageData(0, 0, w, h).data, out = []
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) out.push([d[i], d[i + 1], d[i + 2]])
      return { w: img.width, h: img.height, px: out, sw: w, sh: h }
    })), { urls: bufs.map(([b, mime]) => `data:${mime};base64,${b.toString('base64')}`), maxDim, crop })
  }
}

/** a region of each image as packed RGB bytes (one Buffer per image): fast to move out of the page, for frame differences */
async function regionBytes(ctx, bufs, maxDim, crop) {
  let page = decoders.get(ctx)
  if (!page || page.isClosed()) { page = await ctx.newPage(); decoders.set(ctx, page) }
  const out = await page.evaluate(async ({ urls, maxDim, crop }) => Promise.all(urls.map(async (u) => {
    const img = new Image(); img.src = u; await img.decode()
    const [cx0, cy0, cx1, cy1] = crop, iw = img.width * (cx1 - cx0), ih = img.height * (cy1 - cy0)
    const s = Math.min(1, maxDim / Math.max(iw, ih)), w = Math.max(1, Math.round(iw * s)), h = Math.max(1, Math.round(ih * s))
    const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.drawImage(img, img.width * cx0, img.height * cy0, iw, ih, 0, 0, w, h)
    const d = x.getImageData(0, 0, w, h).data, rgb = new Uint8Array(w * h * 3)
    for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { rgb[j] = d[i]; rgb[j + 1] = d[i + 1]; rgb[j + 2] = d[i + 2] }
    let bin = ''; for (let i = 0; i < rgb.length; i += 8192) bin += String.fromCharCode.apply(null, rgb.subarray(i, i + 8192))
    return btoa(bin)
  })), { urls: bufs.map((b) => `data:image/jpeg;base64,${b}`), maxDim, crop })
  return out.map((b) => Buffer.from(b, 'base64'))
}

function energy(frames) {
  // mean absolute difference between consecutive downsampled frames, 0..1
  const e = []
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1].px, b = frames[i].px, n = Math.min(a.length, b.length)
    let s = 0, moved = 0
    for (let j = 0; j < n; j++) { const d = (Math.abs(a[j][0] - b[j][0]) + Math.abs(a[j][1] - b[j][1]) + Math.abs(a[j][2] - b[j][2])) / 765; s += d; if (d > 0.04) moved++ }
    e.push({ mean: s / n, moved: moved / n })
  }
  return e
}

/** canvases and videos big enough to carry a scene: a quarter of the screen or more. y in page coordinates */
function MEDIA() {
  const out = []
  for (const el of document.querySelectorAll('canvas, video')) {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden' || r.width < 1 || r.right <= 0 || r.left >= innerWidth) continue
    const area = (Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.min(r.height, innerHeight)
    if (area < innerWidth * innerHeight * 0.25) continue
    let pinned = false
    for (let a = el; a && a !== document.body; a = a.parentElement) { const p = getComputedStyle(a).position; if (p === 'sticky' || p === 'fixed') { pinned = true; break } }
    out.push({ tag: el.tagName.toLowerCase(), x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height), pinned })
  }
  return out.slice(0, 6)
}

/**
 * motion the DOM cannot report (a <canvas> or <video> scene), read from the screencast: for each still stretch of the film where
 * the element is on screen, the share of its cells that change frame to frame. Change that settles is timed and its progress
 * fitted (1 − distance to the settled frame); change that never settles, or that only happens while scrolling a pinned scene,
 * is named as unmeasured.
 */
async function mediaMotion(ctx, frames, media, vh = 900) {
  const out = []
  if (!media.length || frames.length < 6) return out
  const runs = []
  for (let i = 0; i < frames.length; i++) { const l = runs.at(-1); if (l && Math.abs(frames[l.i1].sy - frames[i].sy) <= 2) l.i1 = i; else runs.push({ i0: i, i1: i }) }
  // cells as [[r,g,b]...] or packed RGB bytes
  const d = (a, b) => {
    let s = 0, mv = 0, n
    if (a instanceof Uint8Array) { n = Math.min(a.length, b.length) / 3; for (let j = 0; j < n * 3; j += 3) { const v = (Math.abs(a[j] - b[j]) + Math.abs(a[j + 1] - b[j + 1]) + Math.abs(a[j + 2] - b[j + 2])) / 765; s += v; if (v > 0.06) mv++ } }
    else { n = Math.min(a.length, b.length); for (let j = 0; j < n; j++) { const v = (Math.abs(a[j][0] - b[j][0]) + Math.abs(a[j][1] - b[j][1]) + Math.abs(a[j][2] - b[j][2])) / 765; s += v; if (v > 0.06) mv++ } }
    return { mean: s / (n || 1), moved: mv / (n || 1) }
  }
  if (process.env.TASTE_DEBUG) console.error('media', JSON.stringify(media), JSON.stringify(runs.map((r) => [r.i0, r.i1, frames[r.i0].sy, +(frames[r.i1].ts - frames[r.i0].ts).toFixed(2)])))
  // a time budget: 3 s an element, 6 s in all
  const t0 = Date.now()
  let e0 = t0
  const late = () => Date.now() - e0 > 3000 || Date.now() - t0 > 6000
  for (const m of media) {
    e0 = Date.now()
    if (Date.now() - t0 > 6000) break
    // a <video> plays its own footage: named, never timed or fitted as a move of the page
    if (m.tag === 'video') { out.push({ y: m.y, tag: 'video', video: true, measured: false, pinned: m.pinned }); continue }
    let best = null
    for (const run of runs) {
      if (late()) break
      const sy = frames[run.i0].sy, dur = frames[run.i1].ts - frames[run.i0].ts
      const top = Math.max(0, m.y - sy), bot = Math.min(vh, m.y + m.h - sy)
      if (dur < 0.06 || run.i1 - run.i0 < 2 || bot - top < vh * 0.25) continue
      const N = Math.min(40, run.i1 - run.i0 + 1)
      const idx = Array.from(new Set(Array.from({ length: N }, (_, k) => run.i0 + Math.round((k * (run.i1 - run.i0)) / Math.max(1, N - 1)))))
      const box = [Math.max(0, m.x) / 1440, top / vh, Math.min(1440, m.x + m.w) / 1440, bot / vh]
      const cells = await regionBytes(ctx, idx.map((i) => frames[i].data), 96, box)
      const steps = cells.slice(1).map((c, k) => d(cells[k], c).moved)
      const moving = steps.map((v) => v > 0.02)
      if (!moving.some(Boolean)) continue
      const ts = idx.map((i) => frames[i].ts)
      const lastMove = moving.lastIndexOf(true), firstMove = moving.indexOf(true)
      const settled = ts.at(-1) - ts[lastMove + 1] >= 0.25
      const found = { y: m.y, tag: m.tag, sy, run: [+(ts[0] - frames[0].ts).toFixed(2), +(ts.at(-1) - frames[0].ts).toFixed(2)] }
      if (settled && lastMove - firstMove >= 1) {
        // every frame of the change, from the still frame before it to one well after it settled
        const a0 = idx[Math.max(0, firstMove)], a1 = Math.min(run.i1, idx[Math.min(idx.length - 1, lastMove + 1)] + Math.round((run.i1 - run.i0) / 8) + 2)
        const all = Array.from({ length: a1 - a0 + 1 }, (_, k) => a0 + k).filter((_, k, arr) => arr.length <= 90 || k % Math.ceil(arr.length / 90) === 0)
        // at 480px a cell is 3 css px: an ease-out's last few pixels of travel still register
        const fc = []
        for (let k = 0; k < all.length; k += 30) fc.push(...(await regionBytes(ctx, all.slice(k, k + 30).map((i) => frames[i].data), 480, box)))
        const end = fc.at(-1), from = d(fc[0], end).mean || 1
        const pts = fc.map((c, k) => ({ t: (frames[all[k]].ts - frames[a0].ts) * 1000, p: Math.max(-0.2, Math.min(1.3, 1 - d(c, end).mean / from)) }))
        // the visible span: from the last still frame to the first that is within 0.5% of the end (pixels cannot see the
        // sub-pixel tail of an ease-out, so this reads shorter than a CSS duration would), and the curve over that span
        const t0 = pts.findLast((q) => q.p <= 0.005)?.t ?? 0, t1 = pts.find((q) => q.t > t0 && q.p >= 0.995)?.t ?? pts.at(-1).t
        const ms = Math.round(t1 - t0)
        const fit = ms >= 60 ? fitSpan(pts.filter((q) => q.t >= t0 && q.t <= t1 + 1).map((q) => [(q.t - t0) / ms, q.p])) : null
        // a change that takes over 4 s is a slow drift that happened to pause, not a move with a curve
        if (ms > 4000) Object.assign(found, { measured: false, keeps: true, share: +(moving.filter(Boolean).length / moving.length).toFixed(2) })
        else Object.assign(found, { measured: true, duration: ms, easing: fit && fit.rmse < 0.06 ? fit : null, share: +Math.max(...steps).toFixed(3), samples: pts.filter((q, k) => k % Math.ceil(pts.length / 24) === 0).map((q) => [Math.round(q.t), +q.p.toFixed(3)]) })
      } else Object.assign(found, { measured: false, keeps: !settled, share: +(moving.filter(Boolean).length / moving.length).toFixed(2) })
      if (!best || (found.measured && !best.measured)) best = found
      if (best.measured) break
    }
    if (process.env.TASTE_DEBUG) console.error('media', m.tag, m.y, Date.now() - e0, 'ms')
    if (!best && !m.pinned) {
      // while scrolling: the same stretch of the element in consecutive frames, lined up by each frame's own scroll offset
      const pairs = []
      for (let i = 1; i < frames.length && pairs.length < 24; i++) {
        const a = frames[i - 1], b = frames[i]
        const y0 = Math.max(m.y, a.sy, b.sy), y1 = Math.min(m.y + m.h, a.sy + vh, b.sy + vh)
        if (y1 - y0 >= vh * 0.2 && b.sy !== a.sy) pairs.push([a, b, y0, y1])
      }
      let changed = 0
      for (const [a, b, y0, y1] of pairs) {
        if (late()) break
        const box = (f) => [Math.max(0, m.x) / 1440, (y0 - f.sy) / vh, Math.min(1440, m.x + m.w) / 1440, (y1 - f.sy) / vh]
        const [pa] = await pixels(ctx, [[Buffer.from(a.data, 'base64'), 'image/jpeg']], 96, box(a)), [pb] = await pixels(ctx, [[Buffer.from(b.data, 'base64'), 'image/jpeg']], 96, box(b))
        if (pa.sw === pb.sw && pa.sh === pb.sh && d(pa.px, pb.px).moved > 0.05) changed++
      }
      if (pairs.length >= 3 && changed / pairs.length >= 0.5) best = { y: m.y, tag: m.tag, measured: false, keeps: true, scrolling: true, share: +(changed / pairs.length).toFixed(2) }
    }
    if (best) out.push(best)
    else if (m.pinned) out.push({ y: m.y, tag: m.tag, measured: false, pinned: true })
  }
  return out
}

const WALL = /just a moment|checking (your|if the site connection is) (browser|secure)|verify (that )?you are (a )?human|are you (a )?(robot|human)|press (&|and) hold|access (is )?(temporarily )?(denied|restricted|blocked)|unusual (traffic|activity)|captcha|attention required|request (was )?blocked|you have been blocked|pardon our interruption|security check|bot detection/i
/** The page the browser landed on is the site: not a bot check, an HTTP error or an empty shell. A bot check that clears on
 * its own (some do in a few seconds) is waited out; a page that draws late gets 8 s more. Anything else stops the capture
 * with what happened and what to try. */
async function gate(page, ref, resp) {
  const host = (() => { try { return new URL(ref).hostname.replace(/^www\./, '') } catch { return ref } })()
  const look = () => page.evaluate(() => {
    const b = document.body, text = (b?.innerText || '').replace(/\s+/g, ' ').trim()
    return { title: document.title, text: text.slice(0, 600), n: text.length, media: b ? b.querySelectorAll('img, svg, video, canvas, picture').length : 0 }
  }).catch(() => ({ title: '', text: '', n: 0, media: 0 }))
  const walled = (x) => x.n < 2500 && WALL.test(x.title + ' ' + x.text)
  let x = await look()
  for (let t = Date.now(); (walled(x) || (x.n < 20 && x.media < 2)) && Date.now() - t < 8000; ) { await sleep(500); x = await look() }
  // the cause on the first line, what to do on the second (the page shows them apart)
  const tryNext = '\nNext: try another page of the site, try again later or from another network (a home connection often passes), or measure a screenshot or screen recording of it instead (the same command with capture shot.png)'
  if (walled(x)) { const said = (x.text.match(WALL) || [x.title])[0]; throw new Error(`${host} showed a bot check instead of the site ("${said}"), so nothing was measured.${tryNext}`) }
  const st = resp?.status?.() || 0
  if (st === 404 || st === 410) throw new Error(`${host} has no page at that address (${st}).\nNext: check the address, or start from the homepage.`)
  if (st >= 400 && x.n < 2500) throw new Error(`${host} answered ${st}${st === 403 || st === 429 ? ' (it refused an automated browser)' : ' (a server error)'}, so nothing was measured.${tryNext}`)
  if (x.n < 20 && x.media < 2) throw new Error(`${host} loaded but drew nothing in 8 s (an app behind a login, or a page that renders only for some browsers).\nNext: try its public homepage or a marketing page, or measure a screenshot or screen recording of it instead (the same command with capture shot.png)`)
}

export async function captureUrl(browser, ref, dir, log, opts = {}) {
  const url = /^(https?|file):/i.test(ref) ? ref : 'https://' + ref
  const t0 = Date.now()
  const dbg = (w) => process.env.TASTE_DEBUG && log(`${ref}: ${w} at ${Date.now() - t0}ms`)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'en-US', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36', reducedMotion: 'no-preference' })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)))
  await page.addInitScript(INIT)
  // screencast the first seconds: the load-in, and any canvas/WebGL hero
  const cdp = await ctx.newCDPSession(page)
  const frames = []
  cdp.on('Page.screencastFrame', (f) => { frames.push({ data: f.data, ts: f.metadata.timestamp, sy: Math.round(f.metadata.scrollOffsetY || 0) }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: 1440, maxHeight: 900, everyNthFrame: 1 })
  const nav = Date.now()
  let resp = null
  try { resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }) } catch (e) { if (!/Timeout/.test(e.message)) throw e; throw new Error(`${ref} did not answer within 30 s.\nNext: check the address and try again in a minute, or measure a screenshot or screen recording of it instead (the same command with capture shot.png)`) }
  // the load event can wait on a slow video or tracker for many seconds: 5 s past DOMContentLoaded is enough to start
  await Promise.race([page.waitForLoadState('load').catch(() => {}), sleep(5000)])
  await Promise.race([page.evaluate(() => document.fonts.ready.then(() => 1)).catch(() => {}), sleep(3000)])
  // a bot check, an error page or a page that never draws: say so and stop, rather than measure the wrong page
  await gate(page, ref, resp)
  const loadStart = Date.now()
  await sleep(900)
  while (Date.now() - loadStart < 4500) { if (await page.evaluate(STILL, 260).catch(() => true)) break; await sleep(120) }
  const consent = await page.evaluate(CONSENT).catch(() => '')
  // banners are hidden from their first frame (INIT), so the click needs no time to fade out
  if (consent) { await sleep(200); await page.evaluate(() => document.activeElement?.blur?.()).catch(() => {}) }
  await sleep(350)
  const again = await page.evaluate(CONSENT).catch(() => '')
  if (again && !consent) await sleep(500)
  await page.mouse.move(2, 2)
  await page.evaluate(HIDE_PROMO).catch(() => 0)
  const source = await page.screenshot({ type: 'png' })
  // the logo marks, as source.png shows them: pictures in the top band that link home or are named logo (check compares drawn shapes against them)
  // where the first screen's text sits, so check never takes a glyph for a drawn shape
  const textBoxes = await page.evaluate(() => { const out = [], tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode()) && out.length < 600) { if (!n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const b of rg.getClientRects()) if (b.width > 0 && b.bottom > 0 && b.top < innerHeight) out.push([b.left, b.top, b.width, b.height].map(Math.round)) } return out }).catch(() => [])
  const marks = await page.evaluate(() => {
    const out = []
    const named = (el) => /logo|brand/i.test([el.id, typeof el.className === 'string' ? el.className : el.className?.baseVal, el.getAttribute('aria-label'), el.getAttribute('alt')].join(' '))
    for (const el of document.querySelectorAll('svg, img')) {
      const r = el.getBoundingClientRect()
      if (r.top > 160 || r.left > innerWidth * 0.6 || r.width < 12 || r.height < 12 || r.width > 400 || r.height > 160) continue
      if (el.closest('svg') !== el && el.tagName.toLowerCase() === 'svg') continue
      const a = el.closest('a'), home = a?.getAttribute('href')
      const core = location.hostname.replace(/^www\./, '').split('.').slice(0, -1).join('').toLowerCase()
      const label = [el.getAttribute('aria-label'), el.getAttribute('alt'), a?.getAttribute('aria-label'), el.querySelector?.('title')?.textContent].join(' ').toLowerCase().replace(/[^a-z0-9]/g, '')
      if (!(/^\/(home|index(\.html?)?)?$/.test(home || '') || /^https?:\/\/[^/]+\/?$/.test(home || '') || named(el) || (a && named(a)) || (core.length >= 3 && label.includes(core)))) continue
      out.push({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) })
    }
    return out.slice(0, 4)
  }).catch((e) => { dbg('marks failed: ' + e.message); return [] })
  writeFileSync(join(dir, 'source.png'), source)
  // stylesheets the page cannot read (another origin): fetched outside the page, so breakpoints and scheme rules are not missed
  const sheetsP = foreignSheets(page, ctx).catch(() => [])
  await sleep(Math.max(0, 1600 - (Date.now() - loadStart - 900)))
  // keep filming through the scroll scan (every 2nd frame, smaller) so moments can be shown beside their source
  // the blank white frames before first paint go: a film (and its first clip) never opens on a flash
  const big = Math.max(0, ...frames.map((f) => f.data.length)), first = frames[0]?.ts
  while (frames.length > 2 && frames[0].data.length < big * 0.2 && frames[0].ts - first < 3) frames.shift()
  const loadEnd = frames.length
  await cdp.send('Page.stopScreencast').catch(() => {})
  // wall-clock ms of capture time 0 (CDP frame stamps are wall clock; performance.timeOrigin can sit 100ms+ off it)
  const origin = await page.evaluate(() => Date.now() - performance.now() + (window.__taste?.t0 || 0)).catch(() => 0)
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 960, maxHeight: 600, everyNthFrame: 2 }).catch(() => {})
  const loadMs = Date.now() - nav
  log(`${ref}: loaded, ${frames.length} frames${consent ? ', consent ' + consent : ''}`)

  // scroll passes
  const scroll1 = await page.evaluate(() => window.__taste.now())
  // smooth scroll: one wheel turn from the top, and where the content goes frame by frame
  let wheel = null
  try {
    await page.evaluate(() => { window.__taste.phase = 'scroll1'; scrollTo(0, 0) })
    await page.mouse.move(720, 450)
    const rec = page.evaluate(WHEEL, 1300)
    await sleep(50)
    await page.mouse.wheel(0, 360)
    wheel = await rec
    await page.mouse.move(2, 2)
    await page.evaluate(() => scrollTo(0, 0))
    await sleep(150)
  } catch (e) { dbg('wheel failed: ' + e.message) }
  dbg('wheel done')
  const inner = await page.evaluate(UNROLL).catch(() => null)
  if (inner) { log(`${ref}: scrolls inside ${inner.el}, unrolled to ${inner.page}px`); await sleep(200) }
  const scan = await page.evaluate(SCAN, { cap: 9000, jump: 750, step: 80 })
  log(`${ref}: scanned ${scan.height} of ${scan.full}px in ${scan.stops.length} stops`)
  dbg(`pass 1 took ${Math.round(scan.pass1 - scan.stops[0].t)}ms, pass 2 ${Math.round(scan.pass2.t1 - scan.pass2.t0)}ms`)
  await cdp.send('Page.stopScreencast').catch(() => {})

  dbg('scan done')
  // full page in slices. Sections drawn only near the viewport (content-visibility, observers) paint blank in a full-page shot,
  // so each slice is scrolled through first and content-visibility is turned off; a slice that still comes out flat is reported
  await page.addStyleTag({ content: '*{content-visibility:visible!important}' }).catch(() => {})
  const H = Math.min(scan.full, 7200)
  const promo = await page.evaluate(HIDE_PROMO).catch(() => 0)
  if (promo) log(`${ref}: hid ${promo} floating promo box${promo > 1 ? 'es' : ''} from the screenshots`)
  const pages = [], flat = []
  for (let y = 0, i = 1; y < H && i <= 4; y += 1800, i++) {
    for (const yy of [y, y + 900]) { await page.evaluate((v) => scrollTo(0, v), yy).catch(() => {}); await sleep(250) }
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))).catch(() => {})
    const buf = await page.screenshot({ type: 'jpeg', quality: 82, fullPage: true, clip: { x: 0, y, width: 1440, height: Math.min(1800, H - y) } }).catch(() => null)
    if (buf) { writeFileSync(join(dir, `page-${i}.jpg`), buf); pages.push(buf) }
  }
  // the page's own words (gitignored with the rest of capture/): check fails a proof that copies them
  const text = await page.evaluate(() => (document.body?.innerText || '').replace(/[ \t]+/g, ' ').slice(0, 40000)).catch(() => '')

  dbg('pages done')
  // hover and press on the first screen's actions
  await page.evaluate(() => { scrollTo(0, 0); const h = (e) => e.preventDefault(); (window.__taste.__noClick ||= []).push(h); addEventListener('click', h, true) })
  await sleep(250)
  const media = await page.evaluate(MEDIA).catch(() => [])
  // pictures: palette shares from pixels, ambient motion and a loop of the load-in. The film and the page slices are done, so
  // this runs in its own context while the probes below work the page
  const picsP = (async () => {
  const actx = await browser.newContext()
  const pagePx = await pixels(actx, pages.map((b) => [b, 'image/jpeg']), 200)
  const srcPx = (await pixels(actx, [[source, 'image/png']], 260))[0]
  let ambient = null, video = null, mediaRes = null
  dbg('pixels done')
  if (frames.length > 4) {
    const fdir = join(dir, 'frames'); mkdirSync(fdir, { recursive: true })
    frames.forEach((f, i) => writeFileSync(join(fdir, `f-${String(i).padStart(3, '0')}.jpg`), Buffer.from(f.data, 'base64')))
    const loadFrames = frames.slice(0, loadEnd)
    const tail0 = loadFrames.filter((f) => f.ts > loadFrames.at(-1).ts - 1.5)
    // 16 frames are enough to tell a still page from a moving one
    const tail = tail0.length > 16 ? Array.from({ length: 16 }, (_, i) => tail0[Math.round((i * (tail0.length - 1)) / 15)]) : tail0
    if (tail.length > 3) {
      const fp = await pixels(actx, tail.map((f) => [Buffer.from(f.data, 'base64'), 'image/jpeg']), 96)
      const e = energy(fp)
      const moved = median(e.map((x) => x.moved))
      if (moved > 0.01) ambient = { moved: +moved.toFixed(3), mean: +median(e.map((x) => x.mean)).toFixed(4), fps: +(tail0.length / (tail0.at(-1).ts - tail0[0].ts || 1)).toFixed(1) }
    }
    dbg('ambient done, ' + frames.length + ' frames')
    // scan frames are 960 wide: pixels() works in fractions of the frame, so both sizes read the same
    try { mediaRes = await mediaMotion(actx, frames, media) } catch (e) { dbg('media motion failed: ' + e.message) }
    dbg('media done')
    if (hasFfmpeg()) {
      // a constant 30 fps sequence, each tick showing the frame live at that time: the concat demuxer rounded every 17ms frame to its
      // 40ms timebase and squeezed the load-in, so the film ran up to 1.5 s ahead of the page clock
      const sdir = join(fdir, 'seq'); mkdirSync(sdir, { recursive: true })
      const T0 = frames[0].ts, n = Math.ceil((frames.at(-1).ts - T0 + 0.5) * 30)
      for (let k = 0, j = 0; k < n; k++) {
        while (j + 1 < frames.length && frames[j + 1].ts - T0 <= k / 30) j++
        linkSync(join(fdir, `f-${String(j).padStart(3, '0')}.jpg`), join(sdir, `s-${String(k).padStart(5, '0')}.jpg`))
      }
      const r = await new Promise((res) => { const c = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', join(sdir, 's-%05d.jpg'), '-vf', 'scale=960:-2', '-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', '1200k', '-crf', '12', '-g', '30', '-auto-alt-ref', '0', '-pix_fmt', 'yuv420p', '../source.webm'], { cwd: fdir, stdio: 'ignore' }); c.on('close', (status) => res({ status })); c.on('error', () => res({ status: -1 })) })
      // VP8, not VP9: Chrome on macOS fails to decode these VP9 files (PIPELINE_ERROR_DECODE) even with one player
      // the frames only exist to make the video: once it is written they go
      if (r.status === 0) { video = 'source.webm'; rmSync(fdir, { recursive: true, force: true }) }
    }
  }
  await actx.close()
  dbg('video done')
  return { pagePx, srcPx, ambient, video, mediaRes }
  })().catch((e) => { dbg('pictures failed: ' + e.message); return { pagePx: [], srcPx: { px: [] }, ambient: null, video: null, mediaRes: null } })
  // the styles are read before any hover or press can open a menu, a dialog or a new page
  const digest = await page.evaluate(DIGEST)
  dbg('digest done')
  const lib = await page.evaluate(SMOOTHLIB).catch(() => null)
  const blends = await page.evaluate(BLENDS).catch(() => [])
  dbg('blends done')
  const prof = await page.evaluate(PROFILE, await sheetsP).catch((e) => { dbg('profile failed: ' + e.message); return null })
  // the composition, section by section, and the top bar's (read before any hover can open a menu)
  const outline = await page.evaluate(OUTLINE).catch((e) => { dbg('outline failed: ' + e.message); return null })
  // a big WebGL canvas behind a section may draw only a fine pattern (a dot field): a screenshot patch where nothing sits on it says
  for (const s of outline?.sections || []) {
    if (!s.cv || s.pattern) continue
    try {
      await page.evaluate((y) => scrollTo(0, y), Math.max(0, s.cv.y + s.cv.h * 0.4 - 450))
      await page.waitForTimeout(250)
      const spot = await page.evaluate(CANVAS_SPOT, s.cv)
      const png = spot && (await page.screenshot({ clip: { x: spot.x, y: spot.y, width: spot.S, height: spot.S } }))
      const pat = png && (await page.evaluate(PATTERN_PIXELS, png.toString('base64')))
      if (pat) { s.pattern = pat; s.place = s.cv.without; s.pics = s.place?.n || 0 }
    } catch (e) { dbg('canvas pattern: ' + e.message) }
  }
  // the pictures' colours and material (warm photos, grey patterned panels, a drawn interface), from screenshots of the
  // first sections' pictures and card photos: agents otherwise paint every picture grey
  await pictureLooks(page, outline, dbg)
  // the site's own assets (pictures at full size, cutouts, logo, icons, shapes, faces): fetched while the probes below run
  const found = opts.assetsDir ? await page.evaluate(ASSETS).catch((e) => { dbg('assets failed: ' + e.message); return null }) : null
  const assetsP = found ? saveAssets(browser, ctx, found, outline, opts.assetsDir, log).catch((e) => { dbg('assets save failed: ' + e.message); return null }) : Promise.resolve(null)
  if (outline?.sections?.length) await page.evaluate(() => scrollTo(0, 0)).catch(() => {})
  const at1440 = await page.evaluate(RESP).catch(() => null)
  dbg('profile done')
  ctx.on('page', (p) => p.close().catch(() => {}))
  const targets = await page.evaluate(TARGETS).catch(() => [])
  const hover = []
  for (const [i, tg] of targets.entries()) {
    try {
      const rest = await page.evaluate(SNAP, i)
      if (!rest) continue
      // the pointer goes straight to the target's centre: no actionability waits, no scrolling (targets are on the first screen)
      const h0 = await page.evaluate(() => window.__taste.now())
      await page.mouse.move(tg.x, tg.y, { steps: 2 })
      await sleep(440)
      const over = await page.evaluate(SNAP, i)
      await page.mouse.down(); await sleep(130)
      const press = await page.evaluate(SNAP, i)
      // released, still hovered: a real press springs back to the hover state, a moving carousel does not
      await page.mouse.up(); await sleep(160)
      const release = await page.evaluate(SNAP, i)
      await page.mouse.move(2, 2); await sleep(200)
      const h1 = await page.evaluate(() => window.__taste.now())
      hover.push({ ...tg, i, el: rest.id, t0: h0, t1: h1, rest, over, press, release })
    } catch {}
  }
  dbg('hover done (' + hover.length + ')')
  // hover effects across the first three screens: nav links, rows, cards, image links. Each in and out, timed apart
  await page.evaluate(() => { window.__taste.phase = 'hx' }).catch(() => {})
  const hx = await page.evaluate(HOVERS).catch(() => [])
  const hoverFx = [], hxWin = []
  for (const [i, tg] of hx.entries()) {
    // a slow page keeps to its first few: capture stays near half a minute
    if (i >= 3 && Date.now() - t0 > 25000) break
    try {
      const want = Math.max(0, tg.y - 300)
      const sy = await page.evaluate((y) => { if (Math.abs(scrollY - y) > 200 || y === 0) scrollTo(0, y); return scrollY }, want)
      await sleep(sy > 0 ? 220 : 60)
      const on = await page.evaluate(HOV_ON, i)
      if (!on) continue
      await page.mouse.move(on.x, on.y, { steps: 2 })
      await sleep(480)
      const off = await page.evaluate(HOV_MARK)
      await page.mouse.move(off.x, off.y, { steps: 2 })
      await sleep(260)
      const h = await page.evaluate(HOV_END)
      if (!h) continue
      hxWin.push({ i: 100 + i, el: h.ids[0], t0: h.t0, t1: h.t1 })
      hoverFx.push({ kind: tg.kind, h })
    } catch (e) { dbg('hx failed: ' + e.message) }
  }
  dbg('hover fx done (' + hoverFx.length + ')')
  // a cursor follower: the pointer jumps twice and anything small that trails it is timed
  let cursorRec = null
  try {
    await page.evaluate(() => scrollTo(0, 0))
    await page.mouse.move(360, 480)
    await sleep(160)
    await page.evaluate(CURSOR_ON)
    await sleep(50)
    await page.mouse.move(1080, 560)
    // nothing small on the page at all, even after the pointer moved (a follower is often made on the first move): no cursor
    await sleep(200)
    if (await page.evaluate(() => window.__taste.cur?.els.length || 0)) {
      await sleep(360)
      await page.mouse.move(520, 300)
      await sleep(520)
    }
    cursorRec = await page.evaluate(CURSOR_OFF)
    await page.mouse.move(2, 2)
  } catch (e) { dbg('cursor failed: ' + e.message) }
  // an image trail: the pointer sweeps across the first screen and pictures that appear near it, then fade, are counted
  let trailRec = null
  try {
    await page.evaluate(TRAIL_ON)
    await page.mouse.move(260, 420)
    await page.mouse.move(1180, 470, { steps: 18 })
    await sleep(140)
    await page.mouse.move(300, 380, { steps: 18 })
    await sleep(450)
    trailRec = await page.evaluate(TRAIL_OFF)
    await page.mouse.move(2, 2)
  } catch (e) { dbg('trail failed: ' + e.message) }
  dbg('trail done')
  dbg('cursor done')
  const raw = await page.evaluate(EXPORT)
  // keyboard focus, a field's focus and the other colour scheme: after EXPORT, so none of it reads as motion
  const after = prof ? await afterExport(page, prof, dir).catch((e) => { dbg('after export failed: ' + e.message); return {} }) : {}
  // a page-transition router: follow one internal link and time what happens; a full reload loses the window and says nothing
  let ptRec = null
  if (lib?.router) {
    try {
      const at = await page.evaluate(PT_ON)
      if (at) {
        await page.evaluate(() => { const T = window.__taste; for (const h of T.__noClick || []) removeEventListener('click', h, true) })
        await page.evaluate(PT_GO)
        await page.mouse.click(at.x, at.y)
        await sleep(2200)
        ptRec = await page.evaluate(PT_OFF).catch(() => ({ reload: true }))
      }
    } catch (e) { dbg('page transition failed: ' + e.message) }
    dbg('page transition done')
  }
  const assets = await assetsP
  await ctx.close().catch(() => {})
  // the breakdown's crops: the page again at 2x, each part cut out crisp with its measured style (crops.js)
  const cropsP = opts.crops === false ? Promise.resolve(null) : captureCrops(browser, url, dir, outline?.sections || [], dbg).catch((e) => { log(`${ref}: crops failed (${e.message.split('\n')[0]}); the board falls back to measured tiles`); return null })

  const win = { scroll1, scroll2: [scan.pass2.t0, scan.pass2.t1], hover: [...hover.map((h) => ({ i: h.i, el: h.el, t0: h.t0, t1: h.t1 })), ...hxWin], stops: scan.stops, vw: 1440 }
  // the intro's own moves (its curtain, panels and mark) are told by the intro line, not taken for the page's entrances
  const motion = analyse({ ...raw, anims: raw.anims.filter((a) => !a.cover) }, win, scan.sections)
  // what the moves list cannot name: smooth scroll, the intro, text effects, hover effects inside a box, a cursor, blend modes
  try {
    motion.smooth = smoothOf(lib, wheel)
    motion.intro = introOf(raw.cover, raw.anims, raw.texts, 900)
    motion.text = textFxOf(raw.texts, win)
    motion.hoverFx = hoverSummary(hoverFx.map(({ kind, h }) => hoverFxOf(h, kind, raw.anims)))
    motion.cursor = cursorOf(cursorRec)
    motion.trail = trailOf(trailRec)
    motion.blend = blendOf(blends)
    motion.router = lib?.router || null
    motion.pageT = pageTOf(ptRec)
  } catch (e) { dbg('motion extras failed: ' + e.stack) }
  writeFileSync(join(dir, 'raw.json'), JSON.stringify({ raw: { ...raw, tracks: raw.tracks.slice(0, 200) }, scan: { ...scan, sections: scan.sections.slice(0, 10) }, probes: { wheel, lib, blends, cursor: cursorRec, trail: trailRec, pageT: ptRec, hoverFx } }))

  dbg('analysed')
  const { pagePx, srcPx, ambient, video, mediaRes } = await picsP
  if (mediaRes) motion.media = mediaRes
  const blank = pagePx.map((p, i) => { const px = p.px; if (!px.length) return null; const m = [0, 1, 2].map((k) => px.reduce((s, c) => s + c[k], 0) / px.length); const sd = Math.sqrt(px.reduce((s, c) => s + [0, 1, 2].reduce((t, k) => t + (c[k] - m[k]) ** 2, 0), 0) / px.length / 3); return sd < 2 ? i + 1 : null }).filter(Boolean)
  if (blank.length) log(`${ref}: page-${blank.join(', page-')} came out blank (content that draws only when seen); palette shares skip ${blank.length > 1 ? 'them' : 'it'}`)
  dbg('pictures done')
  // the measuring is done here; the crops (a second pass at 2x, after the measuring context closed) are timed on their own
  const measured = Date.now() - t0
  const crops = await cropsP
  dbg('crops done')
  const profile = prof ? { ...prof, ...after, outline, widths: [...(after.widths || []), at1440 && { ...at1440, shot: 'source.png' }].filter(Boolean) } : null
  return {
    ref, kind: 'url', url, title: digest.title, size: [1440, 900], digest, motion, hover, errors: errors.slice(0, 5),
    pixels: { page: kmeans(pagePx.filter((_, i) => !blank.includes(i + 1)).flatMap((p) => p.px), 12).map((c) => ({ hex: hex(c.rgb), share: +c.share.toFixed(4) })), first: kmeans(srcPx.px, 10).map((c) => ({ hex: hex(c.rgb), share: +c.share.toFixed(4) })) },
    ambient, consent: consent || again,
    // capture time (ms since the init script ran, the clock every move uses) of the video's first frame: a moment at page time t sits at (t - videoStart) / 1000 s
    // the film is a constant 30 fps sequence from the first frame, so film time is frame time
    videoStart: frames.length && origin ? Math.round(frames[0].ts * 1000 - origin) : null,
    // film: where the film sits on the page, [from s, to s, scrollY] runs read from each frame's own scroll offset
    shots: { source: 'source.png', video, pages: pages.map((_, i) => `page-${i + 1}.jpg`), film: video ? frames.reduce((a, f) => { const t = +(f.ts - frames[0].ts).toFixed(2), l = a.at(-1); if (l && Math.abs(l[2] - f.sy) <= 2) l[1] = t; else { if (l) l[1] = t; a.push([t, t, f.sy]) } return a }, []).filter((r) => r[1] - r[0] >= 0.05).slice(0, 200) : null },
    timing: { load: loadMs, total: measured, crops: Date.now() - t0 - measured, scanned: scan.height, page: scan.full, ...(inner ? { container: inner.el } : {}) },
    text, marks, textBoxes, ...(blank.length ? { blank } : {}), profile,
    ...(assets ? { assets: { total: assets.total, icons: assets.icons, assets: assets.assets } } : {}),
    ...(crops ? { crops: cropSummary(crops), words: crops.words } : {}),
  }
}

/** the text of up to 8 stylesheets the page may not read (cross-origin), fetched by the context's own request client */
async function foreignSheets(page, ctx) {
  const hrefs = await page.evaluate(() => [...document.styleSheets].filter((s) => { try { void s.cssRules; return false } catch { return !!s.href } }).map((s) => s.href).slice(0, 8))
  const out = await Promise.all(hrefs.map((h) => ctx.request.get(h, { timeout: 4000 }).then(async (r) => (r.ok() ? (await r.text()).slice(0, 3e6) : '')).catch(() => '')))
  return out.filter(Boolean)
}

const lightOf = (c) => { const p = parse(c); return p ? light(p) : 1 }
/** focus rings by keyboard, a field's focus, and the other colour scheme when the CSS has one */
async function afterExport(page, prof, dir) {
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation-play-state: paused !important; }' }).catch(() => {})
  // tab order starts at the top of the page, not at the last control the pointer pressed
  await page.evaluate(() => { scrollTo(0, 0); document.activeElement?.blur?.(); const a = document.createElement('div'); a.tabIndex = -1; a.id = 'taste-focus-start'; document.body.prepend(a); a.focus({ preventScroll: true }) })
  const focus = []
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Tab')
    if (!i) await page.evaluate(() => document.getElementById('taste-focus-start')?.remove())
    await sleep(60)
    const f = await page.evaluate(FOCUSED).catch(() => null)
    if (f) focus.push(f)
  }
  const field = await page.evaluate(FIELD).catch(() => null)
  // the same page narrowed to tablet and phone: the CSS answers the new width without a second load
  // (a site that serves other markup to a phone user agent, or styles for touch, is read as a narrow desktop)
  const widths = []
  for (const [w, h] of [[768, 1024], [390, 844]]) {
    try {
      await page.setViewportSize({ width: w, height: h })
      await page.evaluate(() => { dispatchEvent(new Event('resize')); scrollTo(0, 0) })
      await sleep(450)
      const r = await page.evaluate(RESP)
      const name = `w${w}.jpg`
      writeFileSync(join(dir, name), await page.screenshot({ type: 'jpeg', quality: 72 }))
      widths.unshift({ ...r, shot: name })
    } catch (e) { widths.unshift({ vw: w, error: String(e.message).slice(0, 120) }) }
  }
  await page.setViewportSize({ width: 1440, height: 900 }).catch(() => {})
  await page.evaluate(() => { dispatchEvent(new Event('resize')); scrollTo(0, 0) }).catch(() => {})
  await sleep(250)
  // the other scheme: a prefers-color-scheme rule first, then a class or attribute toggle the CSS names
  const base = await page.evaluate(SCHEME)
  const dark0 = lightOf(base.ground) < 0.5, want = dark0 ? 'light' : 'dark'
  const differs = (s) => { const a = parse(s.ground), b = parse(base.ground), i = parse(s.ink[0]?.v), j = parse(base.ink[0]?.v); return (a && b && dist(a, b) > 0.05) || (i && j && dist(i, j) > 0.1) }
  let alt = null, via = ''
  if ((want === 'dark' ? prof.scheme.darkRules : prof.scheme.lightRules) > 0) {
    await page.emulateMedia({ colorScheme: want }).catch(() => {})
    await sleep(250)
    const s = await page.evaluate(SCHEME).catch(() => null)
    if (s && differs(s)) { alt = s; via = 'prefers-color-scheme' }
    else await page.emulateMedia({ colorScheme: dark0 ? 'dark' : 'light' }).catch(() => {})
  }
  const tg = !alt && prof.scheme.toggles.find((t) => (want === 'light') === /\|light$/.test(t.v))
  if (tg) {
    const sel = tg.v.replace(/\|light$/, '')
    await page.evaluate(({ sel, want }) => {
      const cls = sel.match(/^\.([\w-]+)/)?.[1], at = sel.match(/^\[([\w-]+)[^=]*=([\w-]+)\]/)
      for (const el of [document.documentElement, document.body]) {
        if (cls) { const other = want === 'dark' ? /(^|-)light($|-)/ : /(^|-)dark($|-)/; for (const c of [...el.classList]) if (other.test(c)) el.classList.remove(c); el.classList.add(cls) }
        if (at) el.setAttribute(at[1], at[2])
      }
    }, { sel, want }).catch(() => {})
    await sleep(200)
    const s = await page.evaluate(SCHEME).catch(() => null)
    if (s && differs(s)) { alt = s; via = sel }
  }
  return { focus, field, widths, schemes: { base, from: dark0 ? 'dark' : 'light', alt, via } }
}

/** phone (390) and tablet (768) widths: RESP and a first-screen shot each, in parallel, about 6 s in all */

export async function captureImage(browser, file, dir) {
  const t0 = Date.now()
  const ext = extname(file).toLowerCase()
  copyFileSync(file, join(dir, 'source' + ext))
  const ctx = await browser.newContext()
  const [p] = await pixels(ctx, [[readFileSync(file), IMG[ext]]], 240)
  await ctx.close()
  return { ref: file, kind: 'image', title: basename(file), size: [p.w, p.h], pixels: { first: kmeans(p.px, 12).map((c) => ({ hex: hex(c.rgb), share: +c.share.toFixed(4) })) }, shots: { source: 'source' + ext }, timing: { total: Date.now() - t0 } }
}

export async function captureVideo(browser, file, dir) {
  const t0 = Date.now()
  if (!hasFfmpeg()) throw new Error('Video refs need ffmpeg on PATH.')
  const ext = extname(file).toLowerCase()
  copyFileSync(file, join(dir, 'source' + ext))
  const fdir = join(dir, 'frames'); mkdirSync(fdir, { recursive: true })
  const dur = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString()) || 0
  const fps = Math.min(8, Math.max(1, 48 / Math.max(1, dur)))
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-vf', `fps=${fps.toFixed(3)},scale=480:-2`, join(fdir, 'f-%03d.jpg')])
  const cuts = (spawnSync('ffmpeg', ['-i', file, '-vf', "select='gt(scene,0.32)',showinfo", '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/pts_time:([\d.]+)/g) || []).map((s) => +s.split(':')[1])
  const names = readdirSync(fdir).filter((n) => n.endsWith('.jpg')).sort()
  const ctx = await browser.newContext()
  const px = await pixels(ctx, names.map((n) => [readFileSync(join(fdir, n)), 'image/jpeg']), 96)
  await ctx.close()
  const e = energy(px)
  const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]).toString().trim().split(',').map(Number)
  return {
    ref: file, kind: 'video', title: basename(file), size: [w, h], duration: dur,
    pixels: { first: kmeans(px.flatMap((p) => p.px), 12).map((c) => ({ hex: hex(c.rgb), share: +c.share.toFixed(4) })) },
    video: { cuts: cuts.length, shot: cuts.length ? +(dur / (cuts.length + 1)).toFixed(2) : dur, energy: +median(e.map((x) => x.mean)).toFixed(4), moved: +median(e.map((x) => x.moved)).toFixed(3) },
    shots: { source: 'source' + ext }, timing: { total: Date.now() - t0 },
  }
}

/**
 * One short clip per moment, cut from the capture film: no two players ever decode one file, and each starts where its move does.
 * VP8 with a keyframe every 15 frames (Chrome on macOS fails on these VP9 files). dirOf(ref) is the ref's capture folder.
 */
export function cutClips(t, dirOf) {
  const m = t.motion
  if (!m?.moments?.length) return
  const ref = t.refs.find((r) => host(r.ref) === m.from)
  const src = ref?.shots?.video ? join(dirOf(ref), ref.shots.video) : null
  // the scan jumps a screen at a time: a clip keeps to the stretch of film where the page sat still around its move
  // (each frame's own scroll offset says where) and holds the first and last frame for the rest, so it never flicks to other sections
  const film = ref?.shots?.film
  m.moments.forEach((mo, k) => {
    delete mo.clip
    if (!src || !existsSync(src) || mo.clipAt == null || !hasFfmpeg()) return
    const { lead, cycle } = momentTiming(mo), name = `moment-${k + 1}.webm`, to = join(dirOf(ref), name)
    const len = cycle / 1000 + 0.2, at = mo.clipAt, a0 = Math.max(0, at - lead / 1000)
    const seg = (film || []).find((r) => r[0] <= at + 0.05 && at <= r[1])
    const a = seg ? Math.max(a0, seg[0] + 0.04) : a0, b = seg ? Math.min(a0 + len, seg[1] - 0.04) : a0 + len
    const pre = Math.max(0, a - a0), post = Math.max(0, len - pre - (b - a))
    const vf = pre > 0.02 || post > 0.02 ? ['-vf', `tpad=start_mode=clone:start_duration=${pre.toFixed(3)}:stop_mode=clone:stop_duration=${post.toFixed(3)}`] : []
    const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', a.toFixed(3), '-t', Math.max(0.1, b - a).toFixed(3), '-i', src, ...vf, '-t', len.toFixed(3), '-an', '-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', '1500k', '-crf', '10', '-g', '15', '-auto-alt-ref', '0', '-pix_fmt', 'yuv420p', to])
    if (r.status !== 0) return
    // the poster is the move's end state, what the clip holds longest
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', Math.min(len - 0.1, (lead + (momentTiming(mo).n - 1) * momentTiming(mo).st + mo.duration) / 1000 + 0.1).toFixed(3), '-i', to, '-frames:v', '1', '-q:v', '4', to.replace(/\.webm$/, '.jpg')])
    mo.clip = name
  })
}

function median(a) { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
export { existsSync }
