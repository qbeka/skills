// The download is the whole taste folder: text files plus the site's own files, at the paths SKILL.md names, in a zip unzip accepts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { zipBytes, tasteFolder } from '../lib/zip.js'
import { exportsOf } from '../lib/export.js'

test('the zip holds SKILL.md, the tokens, taste.md, assets.json and every listed asset, and SKILL.md\'s asset paths resolve inside it', async () => {
  const run = mkdtempSync(join(tmpdir(), 'taste-zip-'))
  mkdirSync(join(run, 'assets'))
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fe0dd0e6ae0000000049454e44ae426082', 'hex')
  writeFileSync(join(run, 'assets', 'product-render-phone-12ab34cd.png'), png)
  writeFileSync(join(run, 'assets', 'logo-brand-56ef78ab.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>')
  writeFileSync(join(run, 'assets.json'), JSON.stringify({ assets: [
    { file: 'product-render-phone-12ab34cd.png', role: 'product render' }, { file: 'logo-brand-56ef78ab.svg', role: 'logo' },
    { file: 'gone-00000000.png', role: 'photo' }, { file: '../escape.png', role: 'photo' },
  ] }))
  const base = readFileSync(new URL('../../examples/linear/taste.md', import.meta.url), 'utf8')
  const md = base.replace(/(\n## Rules\n)/, "\n## Assets\nThe sites' own files under assets/: use them in mockups and prototypes, swap them for your own before anything public ships.\n- `assets/logo-brand-56ef78ab.svg`: logo in the top bar, linking home, 10×10\n- `assets/product-render-phone-12ab34cd.png`: product render, a cutout on clear ground in the hero, 1×1\n$1")
  const texts = { ...exportsOf(md, 'linear.app'), 'taste.md': md }
  const get = async (p) => (existsSync(join(run, p)) ? new Uint8Array(readFileSync(join(run, p))) : null)
  const entries = await tasteFolder('night-shift', texts, get)
  const file = join(run, 'out.zip')
  writeFileSync(file, zipBytes(entries))
  execFileSync('unzip', ['-tq', file])
  const names = execFileSync('unzip', ['-Z1', file], { encoding: 'utf8' }).trim().split('\n')
  for (const n of ['SKILL.md', 'tokens.css', 'tokens.json', 'tailwind.config.js', 'taste.md', 'assets.json', 'assets/product-render-phone-12ab34cd.png', 'assets/logo-brand-56ef78ab.svg']) assert.ok(names.includes('night-shift-taste/' + n), n)
  assert.ok(!names.some((n) => /gone|escape/.test(n)), 'missing files and paths outside assets/ stay out')
  const skill = execFileSync('unzip', ['-p', file, 'night-shift-taste/SKILL.md'], { encoding: 'utf8' })
  const refs = [...skill.matchAll(/`(assets\/[^`]+)`/g)].map((m) => m[1])
  assert.ok(refs.length >= 2)
  for (const r of refs) assert.ok(names.includes('night-shift-taste/' + r), r)
  assert.deepEqual(execFileSync('unzip', ['-p', file, 'night-shift-taste/assets/product-render-phone-12ab34cd.png']), png)
  rmSync(run, { recursive: true, force: true })
})

test('a run without assets zips its text files alone', async () => {
  const entries = await tasteFolder('t', { 'SKILL.md': 'x', 'taste.md': 'y' }, async () => null)
  assert.deepEqual(entries.map((e) => e.name), ['t-taste/SKILL.md', 't-taste/taste.md'])
})
