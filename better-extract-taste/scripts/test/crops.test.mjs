// The breakdown's crops: a fixture page with a bar, a two-part headline, buttons, a field, cards, icons, a logo wall and a
// footer is cut into crisp 2x crops, each with its measured style, and the page's own words come along.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { captureCrops } from '../lib/crops.js'
import { cropSummary } from '../lib/breakdown.js'
const { chromium } = createRequire(import.meta.url)('playwright-core')

const fixture = pathToFileURL(join(fileURLToPath(new URL('.', import.meta.url)), 'fixtures/crops.html')).href
const pngSize = (f) => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)] }

test('a page is cut into 2x crops with their styles, states and the real words', { timeout: 120000 }, async () => {
  const d = mkdtempSync(join(tmpdir(), 'taste-crops-'))
  try {
    const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
    const r = await captureCrops(browser, fixture, d, [], () => {})
    await browser.close()
    const by = (id) => r.crops.find((c) => c.id === id)
    for (const id of ['nav', 'logo', 'h1', 'button-0', 'field', 'card', 'logowall', 'footer']) assert.ok(by(id), `${id} is cropped`)
    // crisp: every PNG is twice its css size
    for (const c of r.crops.filter((x) => /\.png$/.test(x.file))) {
      const [w, h] = pngSize(join(d, 'crops', c.file))
      assert.equal(w, c.css[0] * 2, `${c.id} width`); assert.equal(h, c.css[1] * 2, `${c.id} height`)
    }
    // measured style: the primary button's fill, corner and height; the card's corner
    const b = r.crops.find((c) => c.kind === 'button' && /Get started|Start free/.test(c.text))
    assert.equal(b.style.bg, 'rgb(43, 89, 255)')
    assert.equal(b.style.radius, 8)
    assert.equal(b.at.h, 40)
    assert.ok(b.states.hover && b.states.press && b.states.focus, 'hover, press and focus captured')
    for (const s of Object.values(b.states)) assert.ok(existsSync(join(d, 'crops', s)))
    assert.equal(by('card').style.radius, 16)
    assert.ok(by('field').states?.focus, 'the field focus is captured')
    // the two-part headline: the second part in the same face at half the ink
    assert.equal(by('h1').two?.second, 'Without the overhead.')
    // icons are the glyphs beside labels, with their stroke; the wall is one specimen with its treatment
    const icons = r.crops.filter((c) => c.kind === 'icon')
    assert.ok(icons.length >= 3 && icons.every((i) => i.stroke === 1.5 && i.cap === 'round'), JSON.stringify(icons.map((i) => [i.stroke, i.cap])))
    assert.equal(by('logowall').cells, 6)
    // the words are the page's own
    assert.equal(r.words.headline, 'Ship faster. Without the overhead.')
    assert.ok(r.words.nav.includes('Pricing'))
    assert.ok(r.words.buttons.includes('Talk to sales'))
    assert.match(r.words.sub, /^Harbor runs your builds/)
    const s = cropSummary(r)
    assert.equal(s.icons.stroke, 1.5)
    assert.equal(s.logowall.cells, 6)
    assert.ok(JSON.parse(readFileSync(join(d, 'crops', 'crops.json'), 'utf8')).crops.length === r.crops.length)
  } finally { rmSync(d, { recursive: true, force: true }) }
})
