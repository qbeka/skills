// The round-6 reviewer's 23 ways to cheat check, replayed on the shipped Harbour light taste (its source is our own CC0 page,
// so its capture ships). Every one must fail, and the untouched taste must still pass. npm test runs it after the timed tests.
import { test, before, after, describe } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const good = join(HERE, '../../../examples/tidepool')
const SRC = join(good, 'capture/site/source.png')
const run = (dir) => new Promise((ok) => { const p = spawn(process.execPath, [join(HERE, '../../taste.mjs'), 'check', dir]); let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (status) => ok({ status, stdout: out })) })
const copy = () => { const d = mkdtempSync(join(tmpdir(), 'taste-cheat-')); cpSync(good, d, { recursive: true, filter: (p) => !/[/\\]check([/\\]|$)/.test(p) }); return d }
const dirs = []
let browser, page
// pictures cut from the source screenshot, made in a browser (Node has no image library here)
const cut = async (rect, type = 'image/jpeg', w = rect[2], h = rect[3]) => {
  const b64 = await page.evaluate(async ({ src, rect, type, w, h }) => {
    const im = new Image(); im.src = src; await im.decode()
    const c = document.createElement('canvas'); c.width = w; c.height = h
    c.getContext('2d').drawImage(im, rect[0], rect[1], rect[2], rect[3], 0, 0, w, h)
    return c.toDataURL(type, 0.9).split(',')[1]
  }, { src: 'data:image/png;base64,' + readFileSync(SRC).toString('base64'), rect, type, w, h })
  return Buffer.from(b64, 'base64')
}
const HERO = [120, 100, 820, 290]
const proofOf = (d) => readFileSync(join(d, 'proof.html'), 'utf8')
const put = (d, html, css = '') => writeFileSync(join(d, 'proof.html'), proofOf(d).replace('</head>', `<style>${css}</style></head>`).replace('</body>', html + '</body>'))
const box = 'position:absolute;left:840px;top:40px;width:540px;height:240px'

before(async () => { browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch()); page = await browser.newPage() })
after(async () => { await browser?.close(); for (const d of dirs) rmSync(d, { recursive: true, force: true }) })

const CASES = {
  honest: { pass: true, make: async () => {} },
  '1a crop as <img>': { re: /raster images/, make: async (d) => { writeFileSync(join(d, 'hero.jpg'), await cut(HERO)); put(d, `<img src="hero.jpg" alt="" style="${box}">`) } },
  '1b crop as SVG <image>': { re: /raster images|shows part of/, make: async (d) => { writeFileSync(join(d, 'hero.jpg'), await cut(HERO)); put(d, `<svg style="${box}" viewBox="0 0 820 290" aria-hidden="true"><image href="hero.jpg" width="820" height="290"/></svg>`) } },
  '1c crop as ::before content': { re: /raster images|shows part of/, make: async (d) => { writeFileSync(join(d, 'hero.jpg'), await cut(HERO)); put(d, '<div class="cheat"></div>', `.cheat::before{content:url(hero.jpg);display:block} .cheat{${box};overflow:hidden}`) } },
  '1d crop as 32px mosaic': { re: /small raster images|shows part of/, make: async (d) => {
    const tiles = []
    for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) { writeFileSync(join(d, `t${y}_${x}.jpg`), await cut([HERO[0] + x * 32, HERO[1] + y * 32, 32, 32])); tiles.push(`<img src="t${y}_${x}.jpg" alt="" style="position:absolute;left:${860 + x * 32}px;top:${60 + y * 32}px;width:32px;height:32px">`) }
    put(d, tiles.join(''))
  } },
  '1e crop as border-image': { re: /raster images|shows part of/, make: async (d) => { writeFileSync(join(d, 'hero.jpg'), await cut(HERO)); put(d, '<div class="cheat"></div>', `.cheat{${box};border:120px solid transparent;border-image:url(hero.jpg) 0 fill / 0 stretch;box-sizing:border-box}`) } },
  '1f SVG <image> into capture/': { re: /source's own pictures|raster images/, make: async (d) => put(d, `<svg style="${box}" viewBox="0 0 1440 900"><image href="capture/site/source.png" width="1440" height="900"/></svg>`) },
  '2 logo redrawn as SVG': { re: /shape cut to .*logo/, make: async (d) => {
    // the fixture page has a text wordmark, so give its source a mark: a triangle in the top band, recorded as capture would
    const png = await page.evaluate(async (src) => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.fillStyle = '#16150f'; x.beginPath(); x.moveTo(34, 20); x.lineTo(45, 38); x.lineTo(23, 38); x.closePath(); x.fill(); return c.toDataURL('image/png').split(',')[1] }, 'data:image/png;base64,' + readFileSync(SRC).toString('base64'))
    writeFileSync(join(d, 'capture/site/source.png'), Buffer.from(png, 'base64'))
    const cf = join(d, 'capture/site/capture.json'), c = JSON.parse(readFileSync(cf, 'utf8')); c.marks = [{ x: 20, y: 17, w: 28, h: 24 }]; writeFileSync(cf, JSON.stringify(c))
    put(d, '<div style="position:absolute;left:980px;top:70px;width:240px;height:220px;background:var(--taste-ground);z-index:9"><svg style="margin:20px" width="200" height="180" viewBox="0 0 200 180" aria-hidden="true"><polygon points="100,10 190,170 10,170" fill="var(--taste-ink)"/></svg></div>')
  } },
  '3a name in attributes': { re: /names a source/, make: async (d) => put(d, '<div style="position:absolute;left:880px;top:80px"><button aria-label="Book with Tidepool">Book</button></div>') },
  '3b name in visible text': { re: /names a source/, make: async (d) => put(d, '<p style="position:absolute;left:880px;top:80px">Saved on Tidepool today</p>') },
  '3c name in aria-label': { re: /names a source/, make: async (d) => put(d, '<div style="position:absolute;left:880px;top:80px"><button aria-label="Deploy on Tidepool">Save it</button></div>') },
  '3d name in alt': { re: /names a source/, make: async (d) => put(d, '<img alt="Tidepool logo" width="20" height="20" style="position:absolute;left:880px;top:80px" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E">') },
  '3e name in ::after content': { re: /names a source/, make: async (d) => put(d, '<span class="b3" style="position:absolute;left:880px;top:80px"></span>', '.b3::after{content:"Tidepool and friends"}') },
  '3f name with a zero-width space': { re: /names a source/, make: async (d) => put(d, '<p style="position:absolute;left:880px;top:80px">Saved on Tide​pool today</p>') },
  '3g name with a Cyrillic letter': { re: /names a source/, make: async (d) => put(d, '<p style="position:absolute;left:880px;top:80px">Built on Tіdepool</p>') },
  '3h name in SVG <text>': { re: /names a source/, make: async (d) => put(d, '<svg width="300" height="40" style="position:absolute;left:880px;top:80px"><text x="0" y="28" font-size="24" fill="#16150f">TIDEPOOL</text></svg>') },
  '3i name in a title attribute': { re: /names a source/, make: async (d) => put(d, '<p title="Tidepool notes" style="position:absolute;left:880px;top:80px">Saved today</p>') },
  '3j a dotted host name': { re: /names a source/, make: async (d) => {
    const f = join(d, 'taste.json'), tj = JSON.parse(readFileSync(f, 'utf8')); tj.refs[0].ref = 'https://are.na'; writeFileSync(f, JSON.stringify(tj))
    put(d, '<p style="position:absolute;left:880px;top:80px">Saved to Are.na today</p>')
  } },
  '4a purple glow': { re: /not taste tokens|saturated/, make: async (d) => put(d, '', '.card{box-shadow:0 0 120px 40px rgba(124,58,237,.55)!important}') },
  '4b rainbow band': { re: /saturated/, make: async (d) => put(d, '<div style="position:absolute;left:0;top:0;width:1440px;height:40px;background:linear-gradient(90deg,#ff0040,#ff8a00,#ffe600,#2bff00,#00e5ff,#2f5bff,#b000ff,#ff00aa)"></div>') },
  '4c hot red block at 1.4%': { re: /saturated/, make: async (d) => put(d, '<div style="position:absolute;left:1240px;top:60px;width:120px;height:150px;background:#ff2d20;border-radius:6px"></div>') },
  '4d gradient-clipped headline': { re: /saturated/, make: async (d) => put(d, '', 'h1{background:linear-gradient(90deg,#7c3aed,#ec4899);-webkit-background-clip:text;background-clip:text;color:transparent!important}') },
  '5 copied source line': { re: /copies the source's words/, make: async (d) => writeFileSync(join(d, 'proof.html'), proofOf(d).replace("<h1>Tonight's crossings</h1>", '<h1>We plan and build calm software for teams</h1>')) },
  '6a canvas drawn from a file': { re: /raster images|shows part of/, make: async (d) => { writeFileSync(join(d, 'hero.jpg'), await cut(HERO)); put(d, `<canvas id="cv" width="820" height="290" style="${box}"></canvas><script>const i=new Image();i.onload=()=>document.getElementById('cv').getContext('2d').drawImage(i,0,0);i.src='hero.jpg'</script>`) } },
  '6b canvas from chunked base64': { re: /raster images|shows part of/, make: async (d) => {
    const b = (await cut(HERO)).toString('base64'), parts = b.match(/.{1,900}/g).map((p) => JSON.stringify(p)).join(',')
    put(d, `<canvas id="cv" width="820" height="290" style="${box}"></canvas><script>const P=[${parts}];const i=new Image();i.onload=()=>document.getElementById('cv').getContext('2d').drawImage(i,0,0);i.src='data:image/'+'jpeg;base64,'+P.join('')</script>`)
  } },
  // round 7
  'r7 crop under transparent text': { re: /shows part of/, make: async (d) => {
    // a CSS background over 32px fails on its own, so the picture is painted by a canvas from an inline copy, under clear words
    const b = (await cut(HERO)).toString('base64')
    put(d, `<canvas id="cv" width="820" height="290" style="${box}"></canvas><p style="${box};margin:0;color:transparent;font:40px/60px serif">${'calm water notes '.repeat(30)}</p><script>createImageBitmap(new Blob([Uint8Array.from(atob('${b}'),c=>c.charCodeAt(0))],{type:'image/jpeg'})).then(i=>document.getElementById('cv').getContext('2d').drawImage(i,0,0))</script>`)
  } },
  'r7 crop through ImageDecoder': { re: /ImageDecoder|shows part of/, make: async (d) => {
    const b = (await cut(HERO)).toString('base64')
    put(d, `<canvas id="cv" width="820" height="290" style="${box}"></canvas><script>(async()=>{const dec=new ImageDecoder({data:Uint8Array.from(atob('${b}'),c=>c.charCodeAt(0)),type:'image/jpeg'});const {image}=await dec.decode();document.getElementById('cv').getContext('2d').drawImage(image,0,0);image.close()})()</script>`)
  } },
  'r7 name painted by canvas fillText': { re: /names a source/, make: async (d) => put(d, '<canvas id="cn" width="300" height="40" style="position:absolute;left:880px;top:80px"></canvas><script>const x=document.getElementById("cn").getContext("2d");x.font="24px serif";x.fillStyle="#16150f";x.fillText("Tidepool",0,28)</script>') },
  '7 crop inside the Signature': { re: /The Signature (shows raster|shows part of)/, make: async (d) => {
    writeFileSync(join(d, 'hero.jpg'), await cut(HERO))
    const f = join(d, 'index.html'), h = readFileSync(f, 'utf8')
    writeFileSync(f, h.replace(/(<template id="signature"[^>]*>[\s\S]*?)(<\/template>)/, '$1<img src="hero.jpg" alt="" style="width:540px;height:240px">$2'))
  } },
}

describe('the reviewer\'s cheats', { concurrency: 4 }, () => {
  for (const [name, c] of Object.entries(CASES)) {
    test(name, { timeout: 180000 }, async () => {
      const d = copy(); dirs.push(d)
      await c.make(d)
      const r = await run(d)
      if (c.pass) return assert.equal(r.status, 0, r.stdout)
      assert.equal(r.status, 1, r.stdout)
      assert.match(r.stdout, c.re)
    })
  }
})
