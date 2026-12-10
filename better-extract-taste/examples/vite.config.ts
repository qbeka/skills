import { defineConfig, type Connect, type Plugin } from 'vite'
import { cpSync, existsSync, readdirSync, statSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawn } from 'node:child_process'

// Each example folder is a finished, static taste (taste.md, SKILL.md, tokens, canvas, proof).
// Vite serves them as is in dev; the build copies them next to the page untouched.
const root = resolve(import.meta.dirname)
const examples = readdirSync(root).filter((d) => statSync(join(root, d)).isDirectory() && existsSync(join(root, d, 'taste.md')))
const CLI = resolve(root, '..', 'scripts', 'taste.mjs')

// POST /api/extract {url}: renders the site for real with the CLI (a browser page cannot fetch another origin) and
// streams its log as NDJSON; the last line names the folder under /runs/ that holds taste.md, SKILL.md and the tokens.
// Runs go one at a time; runs/ is gitignored because a capture holds someone else's pages.
let busy: Promise<void> = Promise.resolve()
const extract: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url !== '/api/extract' || req.method !== 'POST') return next()
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    let url = ''
    try { url = String(JSON.parse(body).url || '').trim() } catch {}
    if (!/^https?:\/\//i.test(url)) url = url ? 'https://' + url : ''
    try { new URL(url) } catch { url = '' }
    res.setHeader('content-type', 'application/x-ndjson')
    const send = (o: object) => res.write(JSON.stringify(o) + '\n')
    if (!url) { send({ error: 'That is not a web address' }); return res.end() }
    const slug = new URL(url).hostname.replace(/^www\./, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase() + (new URL(url).pathname.length > 1 ? '-' + new URL(url).pathname.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 30) : '')
    const out = join(root, 'runs', slug)
    mkdirSync(out, { recursive: true })
    const job = busy.then(() => new Promise<void>((done) => {
      send({ log: 'rendering ' + url })
      const p = spawn(process.execPath, [CLI, 'capture', url, '--out', out, '--name', new URL(url).hostname.replace(/^www\./, '')], { cwd: root })
      let err = ''
      const lines = (b: Buffer) => b.toString().split('\n').map((l) => l.trim()).filter(Boolean)
      // the page shows progress; the CLI's closing advice for agents is not for it
      p.stdout.on('data', (b: Buffer) => lines(b).filter((l) => !/^(Ready to use|Agents:|Look at:)/.test(l)).forEach((l) => send({ log: l.replace(out, 'taste') })))
      p.stderr.on('data', (b: Buffer) => (err += b.toString()))
      p.on('close', (code) => {
        if (code === 0) send({ done: `/runs/${slug}/` })
        else send({ error: err.trim().split('\n').pop() || 'The capture failed' })
        res.end()
        done()
      })
      res.on('close', () => { if (p.exitCode == null) p.kill() })
    }))
    busy = job.catch(() => {})
  })
}
const api: Plugin = { name: 'taste-api', configureServer: (s) => { s.middlewares.use(extract) }, configurePreviewServer: (s) => { s.middlewares.use(extract) } }

export default defineConfig({
  server: { port: 5174, strictPort: true, watch: { ignored: ['**/runs/**'] } },
  preview: { port: 5174, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true },
  plugins: [api, {
    name: 'copy-examples',
    apply: 'build',
    closeBundle() {
      for (const d of [...examples, 'before-after', 'site']) {
        if (existsSync(join(root, d))) cpSync(join(root, d), join(root, 'dist', d), { recursive: true, filter: (p) => !/[/\\](check|capture)([/\\]|$)/.test(p) || /(great-wave|tidepool)[/\\]capture/.test(p) })
      }
    },
  }],
})
