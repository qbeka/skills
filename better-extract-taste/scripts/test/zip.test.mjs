// The download is the taste folder: SKILL.md, the tokens and taste.md, in a zip unzip accepts. The site's own files stay out.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { zipBytes, tasteFolder } from '../lib/zip.js'
import { exportsOf } from '../lib/export.js'

test('the zip holds SKILL.md, the tokens and taste.md, and nothing of the site\'s own', () => {
  const run = mkdtempSync(join(tmpdir(), 'taste-zip-'))
  const md = readFileSync(new URL('../../examples/linear/taste.md', import.meta.url), 'utf8')
  const entries = tasteFolder('night-shift', { ...exportsOf(md, 'linear.app'), 'taste.md': md })
  const file = join(run, 'out.zip')
  writeFileSync(file, zipBytes(entries))
  execFileSync('unzip', ['-tq', file])
  const names = execFileSync('unzip', ['-Z1', file], { encoding: 'utf8' }).trim().split('\n')
  for (const n of ['SKILL.md', 'tokens.css', 'tokens.json', 'tailwind.config.js', 'taste.md']) assert.ok(names.includes('night-shift-taste/' + n), n)
  assert.ok(!names.some((n) => /assets/.test(n)), 'no assets')
  assert.equal(execFileSync('unzip', ['-p', file, 'night-shift-taste/taste.md'], { encoding: 'utf8' }), md)
  rmSync(run, { recursive: true, force: true })
})
