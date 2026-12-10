// Measures the examples app: film timing (stepped and real time), frame rate during the pan, console errors.
// Run with the dev server up: pnpm dev, then node measure.mjs
import { chromium } from '../scripts/node_modules/playwright-core/index.mjs'

const BASE = process.env.BASE || 'http://localhost:5174'
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
const out = {}

async function page(url) {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const errors = []
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()))
  await p.goto(url, { waitUntil: 'load' })
  return { p, errors }
}

// 1. real time: the gallery redirects to the film; sample every frame until __filmDone
{
  const { p, errors } = await page(BASE + '/?film=1')
  await p.waitForFunction(() => window.__tasteReady, null, { timeout: 15000 })
  const r = await p.evaluate(() => new Promise((done) => {
    const ts = []; const t0 = performance.now()
    const tick = (now) => { ts.push(now); if (window.__filmDone || now - t0 > 30000) done({ ts, dur: window.__filmDuration }); else requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  }))
  const d = r.ts.slice(1).map((t, i) => t - r.ts[i]).sort((a, b) => a - b)
  const total = r.ts[r.ts.length - 1] - r.ts[0]
  out.realtime = { url: p.url().replace(BASE, ''), filmMs: r.dur, wallMs: Math.round(total), fps: +(d.length / (total / 1000)).toFixed(1), p95FrameMs: +d[Math.floor(d.length * 0.95)].toFixed(1), dropped: d.filter((x) => x > 25).length, frames: d.length, errors }
  await p.close()
}

// 2. stepped: a recorder drives the clock at 60fps; __filmDone must flip at the planned end
{
  // through the gallery redirect, so the query passthrough is tested too
  const { p, errors } = await page(BASE + '/?film=1&clock=step')
  await p.waitForFunction(() => window.__tasteReady, null, { timeout: 15000 })
  const r = await p.evaluate(() => { const dur = window.__filmDuration; let n = 0; while (!window.__filmDone && n < 5000) { window.__filmStep(1000 / 60); n++ } return { dur, steps: n, done: !!window.__filmDone } })
  out.stepped = { url: p.url().replace(BASE, ''), ...r, doneAtMs: Math.round(r.steps * 1000 / 60), errors }
  await p.close()
}

// 3. every page of the app loads without console errors
out.pages = {}
for (const path of ['/', '/before-after/', '/site/index.html', ...['tidepool', 'linear', 'emilkowal-ski', 'teenage-engineering', 'great-wave', 'emil-wave'].flatMap((d) => [`/${d}/index.html`, `/${d}/proof.html`])]) {
  const { p, errors } = await page(BASE + path)
  await p.waitForTimeout(1200)
  out.pages[path] = errors.length ? errors : 0
  await p.close()
}

await browser.close()
console.log(JSON.stringify(out, null, 2))
