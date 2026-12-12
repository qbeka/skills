// The exports are what most people take away, so each is checked against the taste.md it came from.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { exportsOf } from '../lib/export.js'

const md = readFileSync(new URL('../../examples/linear/taste.md', import.meta.url), 'utf8')
const out = exportsOf(md, 'linear.app')
const root = Object.fromEntries([...md.matchAll(/^\s*(--taste-[\w-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].trim()]))

test('tokens.css carries every :root token unchanged', () => {
  for (const [k, v] of Object.entries(root)) assert.ok(out['tokens.css'].includes(`${k}: ${v};`) || out['tokens.css'].match(new RegExp(`${k}:\\s+${v.replace(/[()|.*+?^$]/g, '\\$&')};`)), k)
})

test('tokens.json is W3C tokens: every colour is a hex with $type color, no shadow among them', () => {
  const j = JSON.parse(out['tokens.json'])
  const colours = Object.values(j.color || {})
  assert.ok(colours.length >= 4)
  for (const c of colours) { assert.equal(c.$type, 'color'); assert.match(c.$value, /^#[0-9a-f]{6}([0-9a-f]{2})?$/i) }
  assert.ok(!Object.keys(j.color).some((k) => /shadow/.test(k)))
})

test('tailwind.config.js loads and its colours point at the tokens', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-'))
  const f = join(dir, 'tailwind.config.mjs')
  writeFileSync(f, out['tailwind.config.js'].replace(/module\.exports\s*=/, 'export default'))
  const cfg = (await import(pathToFileURL(f).href)).default
  const colors = cfg.theme.extend.colors
  assert.ok(Object.keys(colors).length >= 4)
  for (const v of Object.values(colors)) assert.match(String(v), /var\(--taste-|^#/)
})

test('SKILL.md has frontmatter, a usable description and no TODO left', () => {
  const s = out['SKILL.md']
  assert.match(s, /^---\nname: [a-z0-9-]+-taste\ndescription: .{40,}\n---/)
  assert.ok(!/TODO/.test(s))
  assert.ok(s.includes('## Tokens') || s.includes(':root'))
})

test('SKILL.md stays compact: no token padding, no Copy, a source face named once, long gradients cut, no footage lines', () => {
  const padded = md.replace(/^(\s*--taste-ground:)/m, '$1        ') + '\n'
  const extra = padded.replace(/\n## Motion\n/, '\n## Motion\n- Video: a <video> plays at y 900; footage, not motion to copy\n')
    .replace(/\n## Rules\n/, '\n## Colour roles\n- Gradients: `linear-gradient(0deg, #111 0%, #222 10%, #333 20%, #444 30%, #555 40%, #666 50%)` on overlays\n\n## Rules\n')
  const skill = exportsOf(extra, 'linear.app')['SKILL.md']
  assert.doesNotMatch(skill, /--taste-ground: {2,}/)
  assert.doesNotMatch(skill, /^## Copy/m)
  assert.doesNotMatch(skill, /^- Video:/m)
  assert.match(skill, /linear-gradient\(0deg, #111 0%, #222 10%, …, #666 50%\)/)
  const fors = [...skill.matchAll(/^\|[^|\n]*\| [^|\n]+ \(for ([^)]+)\)/gm)].map((m) => m[1])
  assert.equal(fors.length, new Set(fors).size)
  assert.ok(skill.length < 11000, `${skill.length} characters`)
})
