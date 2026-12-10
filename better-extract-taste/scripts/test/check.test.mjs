// check must pass a good taste and fail the faults a reviewer found in Round 1:
// a proof that runs past 1440px, a source's name in the title, placeholder copy, a line repeated across pieces.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const good = join(HERE, '../../examples/tidepool')
const run = (dir) => spawnSync(process.execPath, [join(HERE, '../taste.mjs'), 'check', dir], { encoding: 'utf8', timeout: 90000 })
const copy = () => { const d = mkdtempSync(join(tmpdir(), 'taste-check-')); cpSync(good, d, { recursive: true, filter: (p) => !/[/\\]check([/\\]|$)/.test(p) }); return d }

test('the shipped example passes', { timeout: 90000 }, () => {
  const d = copy()
  try { const r = run(d); assert.equal(r.status, 0, r.stdout + r.stderr) } finally { rmSync(d, { recursive: true, force: true }) }
})

test('a proof that runs past 1440px and a cut-off card fail', { timeout: 90000 }, () => {
  const d = copy()
  try {
    const p = readFileSync(join(d, 'proof.html'), 'utf8').replace('</body>', '<div style="position:absolute;left:1200px;top:300px;width:520px;height:200px;background:var(--taste-surface);box-shadow:var(--taste-shadow)">cut</div></body>').replace('overflow: hidden; }', '}')
    writeFileSync(join(d, 'proof.html'), p)
    const r = run(d)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /runs past 1440px|1440px viewport/)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('a clipped disc bleeding off the edge is decoration, not a cut card', { timeout: 90000 }, () => {
  const d = copy()
  try {
    const p = readFileSync(join(d, 'proof.html'), 'utf8').replace('</body>', '<div style="position:absolute;left:0;top:0;width:1440px;height:900px;overflow:hidden;pointer-events:none"><span class="disc" style="position:absolute;left:1300px;top:620px;width:260px;height:260px;border-radius:50%;background:var(--taste-surface)"></span></div></body>')
    writeFileSync(join(d, 'proof.html'), p)
    const r = run(d)
    assert.doesNotMatch(r.stdout, /runs past 1440px/)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('a source name in the title, placeholder copy and a repeated line fail', { timeout: 90000 }, () => {
  const d = copy()
  try {
    const tj = JSON.parse(readFileSync(join(d, 'taste.json'), 'utf8'))
    tj.refs[0].title = 'Tidepool demo page'
    writeFileSync(join(d, 'taste.json'), JSON.stringify(tj))
    let md = readFileSync(join(d, 'taste.md'), 'utf8').replace(/^# Taste · .*$/m, '# Taste · Tidepool × someone').replace(/^- title: .*$/m, '- title: TODO').replace(/^- headline: .*$/m, '- headline: Plans that hold in rough weather, every time')
    writeFileSync(join(d, 'taste.md'), md)
    // three pieces of the agent's own that say the same line (generated pieces reuse ## Copy by design and are not counted)
    const extra = ['one', 'two', 'three'].map((id) => `<template id="${id}" data-name="Piece ${id}" data-w="400" data-col="4"><style>:host{display:block;background:var(--taste-ground)}</style><p style="padding:40px;margin:0">Plans that hold in rough weather, every time</p></template>`).join('\n')
    writeFileSync(join(d, 'index.html'), readFileSync(join(d, 'index.html'), 'utf8').replace('<!-- end of your pieces -->', extra + '\n<!-- end of your pieces -->'))
    const r = run(d)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /uses a source's name \(Tidepool/)
    assert.match(r.stdout, /write the Copy lines/)
    assert.match(r.stdout, /repeats on \d pieces/)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

// Round 2 review: the colour audit counted CSS declarations, so a full-screen off-palette overlay and a tall neon
// gradient below the fold both passed. It now measures painted pixels over the whole page.
test('a full-screen off-palette overlay fails', { timeout: 90000 }, () => {
  const d = copy()
  try {
    writeFileSync(join(d, 'proof.html'), readFileSync(join(d, 'proof.html'), 'utf8').replace('</body>', '<div style="position:fixed;inset:0;background:#ff2d55;display:grid;place-items:center;font:700 120px/1 var(--taste-sans);color:var(--taste-ink)">CLASH</div></body>'))
    const r = run(d)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /paints \d+(\.\d)?% of its area in colours that are not taste tokens \(#ff2/)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('a tall neon gradient below the fold fails', { timeout: 90000 }, () => {
  const d = copy()
  try {
    writeFileSync(join(d, 'proof.html'), readFileSync(join(d, 'proof.html'), 'utf8').replace(/overflow:\s*hidden;?/g, '').replace('</body>', '<div style="height:2400px;background:linear-gradient(#00ff9c,#ff00e6,#00e1ff)"></div></body>'))
    const r = run(d)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /colours that are not taste tokens/)
    assert.match(r.stdout, /full page, 3\d{3}px tall/)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

// Round 2 review: a fresh capture with three moments could not pass its own check (one Copy line on every moment card,
// a source font in the controls). Generated pieces must pass with any number of moments.
test('generated pieces pass their own check with three moments and an unloadable source font', { timeout: 90000 }, () => {
  const d = copy()
  try {
    const tj = JSON.parse(readFileSync(join(d, 'taste.json'), 'utf8'))
    const mo = tj.motion.moments
    tj.motion.moments = [mo[0], mo[1], { ...mo[1], what: '4 items rise 40px, 65ms apart', props: { ty: [40, 0], o: [0, 1] }, clip: undefined }]
    for (const c of tj.controls) c.style.fam = 'sohne'
    writeFileSync(join(d, 'taste.json'), JSON.stringify(tj))
    const r = run(d)
    assert.doesNotMatch(r.stdout, /repeats on|Font not loaded|cut off/, r.stdout)
    assert.equal(r.status, 0, r.stdout)
    assert.match(readFileSync(join(d, 'index.html'), 'utf8'), /id="moment-3"/)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

// Round 3 review: the source's own screenshot passed as a proof, under any path; a missing font link passed; "Are.na hush" passed
const proofOf = (d) => readFileSync(join(d, 'proof.html'), 'utf8')
for (const [name, body] of [
  ['a CSS background', '<div style="position:fixed;inset:0;background:url(./capture/site/source.png) 0 0/cover"></div>'],
  ['an <img> by a relative path', '<img src="./capture/site/source.png" style="position:fixed;inset:0;width:100%">'],
  ['a srcset from another folder', '<picture><source srcset="../x/capture/site/source.png 1x"><img src="data:," alt=""></picture>'],
]) {
  test(`a proof that shows the source screenshot through ${name} fails`, { timeout: 90000 }, () => {
    const d = copy()
    try {
      writeFileSync(join(d, 'proof.html'), proofOf(d).replace('</body>', body + '</body>'))
      const r = run(d)
      assert.equal(r.status, 1)
      assert.match(r.stdout, /source's own pictures|looks like a source screenshot/)
    } finally { rmSync(d, { recursive: true, force: true }) }
  })
}

test('a proof that is only a copy of the source screenshot, inlined as data, fails by its pixels', { timeout: 90000 }, () => {
  const d = copy()
  try {
    const b64 = readFileSync(join(d, 'capture/site/source.png')).toString('base64')
    writeFileSync(join(d, 'proof.html'), proofOf(d).replace('</body>', `<img alt="" src="data:image/png;base64,${b64}" style="position:fixed;inset:0;width:1440px;height:900px;z-index:9"></body>`))
    const r = run(d)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /looks like a source screenshot/)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('a proof whose font link is gone fails, and so does a title with a brand word from the domain', { timeout: 90000 }, () => {
  const d = copy()
  try {
    writeFileSync(join(d, 'proof.html'), proofOf(d).replace(/<link rel="stylesheet" href="https:\/\/fonts[^>]*>/, ''))
    const tj = JSON.parse(readFileSync(join(d, 'taste.json'), 'utf8'))
    tj.refs[0].ref = 'https://www.are.na'; tj.refs[0].title = 'Are.na'
    writeFileSync(join(d, 'taste.json'), JSON.stringify(tj))
    writeFileSync(join(d, 'taste.md'), readFileSync(join(d, 'taste.md'), 'utf8').replace(/^# Taste · .*$/m, '# Taste · Are.na hush'))
    const r = run(d)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /never loaded/)
    assert.match(r.stdout, /uses a source's name \(.*are\.na/i)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

// Round 5 review: a renamed or cropped source picture, an off-token text colour and button fill, and a source's name in the
// proof's <title>, its text or the Signature all passed
test('any raster in the proof fails, whatever its name or crop', { timeout: 90000 }, () => {
  const d = copy()
  try {
    cpSync(join(d, 'capture/site/source.png'), join(d, 'hero.png'))
    writeFileSync(join(d, 'proof.html'), proofOf(d).replace('</body>', '<img src="hero.png" alt="" style="position:absolute;left:40px;top:600px;width:360px;height:122px;object-fit:cover"></body>'))
    const r = run(d)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /raster images \(hero\.png/)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('off-token text on 3+ elements and an off-token button fill fail', { timeout: 90000 }, () => {
  const d = copy()
  try {
    writeFileSync(join(d, 'proof.html'), proofOf(d).replace('</head>', '<style>p, span, li { color: #333333 !important; } button { background: #635bff !important; }</style></head>'))
    const r = run(d)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /text in colours that are not tokens: rgb\(51, 51, 51\)/)
    assert.match(r.stdout, /fills controls with colours that are not tokens: button rgb\(99, 91, 255\)/)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test("a source's name in the proof's <title>, its text or the Signature fails", { timeout: 90000 }, () => {
  const d = copy()
  try {
    const tj = JSON.parse(readFileSync(join(d, 'taste.json'), 'utf8'))
    tj.refs[0].ref = 'https://pentagram.com'; tj.refs[0].title = 'Pentagram'
    writeFileSync(join(d, 'taste.json'), JSON.stringify(tj))
    writeFileSync(join(d, 'proof.html'), proofOf(d).replace(/<title>[^<]*<\/title>/, '<title>Pentagram payouts</title>'))
    writeFileSync(join(d, 'index.html'), readFileSync(join(d, 'index.html'), 'utf8').replace(/(<template id="signature"[^>]*>[\s\S]*?)(<\/template>)/, '$1<p>Made at Pentagram</p>$2'))
    const r = run(d)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /proof\.html names a source \(pentagram\)/)
    assert.match(r.stdout, /The Signature names a source \(pentagram\)/)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('a token the proof uses but never declares fails', { timeout: 90000 }, () => {
  const d = copy()
  try {
    writeFileSync(join(d, 'proof.html'), proofOf(d).replace('</head>', '<style>.x-undeclared { background: var(--taste-nowhere); }</style></head>').replace('</body>', '<div class="x-undeclared">x</div></body>'))
    const r = run(d)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /uses --taste-nowhere but its :root does not declare it/)
  } finally { rmSync(d, { recursive: true, force: true }) }
})
