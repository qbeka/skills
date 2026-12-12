import { defineConfig, type Connect, type Plugin } from 'vite'
import { cpSync, existsSync, readdirSync, statSync, mkdirSync, readFileSync } from 'node:fs'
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
let running = false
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
    if (running) send({ log: 'waiting for the capture already running to finish' })
    const job = busy.then(() => new Promise<void>((done) => {
      running = true
      send({ log: 'rendering ' + url })
      const p = spawn(process.execPath, [CLI, 'capture', url, '--out', out, '--name', new URL(url).hostname.replace(/^www\./, '')], { cwd: root })
      let err = ''
      const lines = (b: Buffer) => b.toString().split('\n').map((l) => l.trim()).filter(Boolean)
      // the page shows progress; the CLI's closing advice for agents is not for it
      p.stdout.on('data', (b: Buffer) => lines(b).filter((l) => !/^(Ready to use|Agents:|Look at:)/.test(l)).forEach((l) => send({ log: l.replace(out, 'taste') })))
      p.stderr.on('data', (b: Buffer) => (err += b.toString()))
      // a capture that hangs (a page that never settles, a stuck browser) is stopped with a plain reason, never left spinning
      let late = false
      const timer = setTimeout(() => { late = true; p.kill() }, 180000)
      p.on('close', (code) => {
        clearTimeout(timer)
        running = false
        if (code === 0) send({ done: `/runs/${slug}/` })
        else if (late) send({ error: `${new URL(url).hostname} took over 3 minutes and was stopped. Try again, or try another page of the site.` })
        else { const ls = err.trim().split('\n').filter((l) => l.trim() && !/^\(node:|^\s*at |Warning|^Use `node --trace/.test(l)); const i = ls.findIndex((l) => /^Next: /.test(l)); send({ error: (i > 0 ? ls.slice(i - 1, i + 1) : ls.slice(-1)).join('\n') || 'The capture failed' }) }
        res.end()
        done()
      })
      res.on('close', () => { if (p.exitCode == null) p.kill() })
    }))
    busy = job.catch(() => {})
  })
}
// runs/ is outside the watcher (a capture writes hundreds of files), so vite would keep serving the first copy of a file there:
// these are served from disk on every request, so a board rebuilt by check shows at once
const TYPES: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', md: 'text/markdown; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', webm: 'video/webm', mp4: 'video/mp4', woff2: 'font/woff2', svg: 'image/svg+xml' }
const runs: Connect.NextHandleFunction = (req, res, next) => {
  const u = decodeURIComponent((req.url || '').split('?')[0])
  if (!u.startsWith('/runs/') || u.includes('..')) return next()
  const f = join(root, u.endsWith('/') ? u + 'index.html' : u)
  if (!existsSync(f) || !statSync(f).isFile()) return next()
  res.setHeader('content-type', TYPES[f.split('.').pop()!.toLowerCase()] || 'application/octet-stream')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('accept-ranges', 'bytes')
  const buf = readFileSync(f), m = /bytes=(\d*)-(\d*)/.exec(String(req.headers.range || ''))
  // video seeks ask for byte ranges
  if (m) { const a = m[1] ? +m[1] : 0, b = m[2] ? Math.min(+m[2], buf.length - 1) : buf.length - 1; res.statusCode = 206; res.setHeader('content-range', `bytes ${a}-${b}/${buf.length}`); return res.end(buf.subarray(a, b + 1)) }
  res.end(buf)
}
const api: Plugin = { name: 'taste-api', configureServer: (s) => { s.middlewares.use(runs); s.middlewares.use(extract) }, configurePreviewServer: (s) => { s.middlewares.use(extract) } }

export default defineConfig({
  server: { port: 5174, strictPort: true, watch: { ignored: ['**/runs/**'] } },
  preview: { port: 5174, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true },
  plugins: [api, {
    name: 'copy-examples',
    apply: 'build',
    closeBundle() {
      for (const d of [...examples, 'site']) {
        if (existsSync(join(root, d))) cpSync(join(root, d), join(root, 'dist', d), { recursive: true, filter: (p) => !/[/\\](check|capture)([/\\]|$)/.test(p) || /(great-wave|tidepool)[/\\]capture/.test(p) })
      }
    },
  }],
})
