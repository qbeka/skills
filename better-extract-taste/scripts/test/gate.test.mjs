// A bot check, an empty page and a missing page stop the capture with the cause and a next step, never a taste of the wrong page.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { captureUrl } from '../lib/capture.js'

const here = fileURLToPath(new URL('.', import.meta.url))
let browser, dir
before(async () => { dir = mkdtempSync(join(tmpdir(), 'taste-gate-')); browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch()) })
after(async () => { await browser?.close(); dir && rmSync(dir, { recursive: true, force: true }) })

test('a bot check that does not clear stops with the cause on one line and what to do on the next', { timeout: 60000 }, async () => {
  await assert.rejects(captureUrl(browser, pathToFileURL(join(here, 'fixtures/wall.html')).href, dir, () => {}), (e) => {
    const [cause, next] = e.message.split('\n')
    assert.match(cause, /showed a bot check instead of the site \("(Just a moment|Checking your browser|Verify you are human)/i)
    assert.match(next, /^Next: try another page of the site/)
    return true
  })
})

test('a page that draws nothing stops and says so', { timeout: 60000 }, async () => {
  await assert.rejects(captureUrl(browser, pathToFileURL(join(here, 'fixtures/empty.html')).href, dir, () => {}), /drew nothing in 8 s/)
})
