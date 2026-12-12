// Self-hosted faces for the board: the open faces index.html asks Google Fonts for are downloaded once into fonts/
// (Latin subsets, woff2) with a fonts.css beside them, so the board renders the same offline and from file://.
// When a download fails the CDN link stays; when fonts.css is missing later, the link falls back to the CDN by itself.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
const LINK = /<link rel="stylesheet" href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)">/g
const KEEP = /^(latin|latin-ext)$/

const get = async (url, as) => {
  const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(10000) })
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return as === 'text' ? r.text() : Buffer.from(await r.arrayBuffer())
}

/** download the board's Google faces into <dir>/fonts and point index.html at them; returns the number of files */
export async function hostFonts(dir) {
  const file = join(dir, 'index.html')
  if (!existsSync(file)) return 0
  let html = readFileSync(file, 'utf8')
  const hrefs = [...new Set([...html.matchAll(LINK)].map((m) => m[1].replace(/&amp;/g, '&')))]
  if (!hrefs.length) return 0
  const key = createHash('sha256').update(hrefs.join('\n')).digest('hex').slice(0, 16)
  const out = join(dir, 'fonts'), css = join(out, 'fonts.css')
  let n = 0
  if (!(existsSync(css) && readFileSync(css, 'utf8').startsWith(`/* ${key} `))) {
    try {
      const blocks = []
      const urls = new Map()
      for (const h of hrefs) {
        const text = await get(h, 'text')
        // each @font-face follows a /* subset */ comment: only the Latin ones are kept
        for (const m of text.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g)) {
          if (!KEEP.test(m[1])) continue
          const fam = (m[2].match(/font-family:\s*'([^']+)'/) || [])[1] || 'face'
          const w = ((m[2].match(/font-weight:\s*([\d ]+);/) || [])[1] || '400').trim().replace(/\s+/g, '-')
          const st = (m[2].match(/font-style:\s*(\w+)/) || [])[1] || 'normal'
          const body = m[2].replace(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g, (_, u) => {
            if (!urls.has(u)) urls.set(u, `${fam.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${w}${st === 'italic' ? '-italic' : ''}-${m[1]}-${createHash('sha256').update(u).digest('hex').slice(0, 6)}.woff2`)
            return `url(${urls.get(u)})`
          })
          blocks.push(`/* ${m[1]} */\n${body}`)
        }
      }
      if (!blocks.length) return 0
      mkdirSync(out, { recursive: true })
      for (const [u, name] of urls) { writeFileSync(join(out, name), await get(u)); n++ }
      writeFileSync(css, `/* ${key} open faces for this board, from Google Fonts (each under its own open licence) */\n${blocks.join('\n')}\n`)
    } catch { return 0 }
  }
  // the local sheet first; if it is not there (a copy without fonts/), the same faces come from the CDN
  const cdn = JSON.stringify(hrefs).replace(/"/g, '&quot;')
  html = html.replace(/<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\n?/g, '')
  let first = true
  html = html.replace(LINK, () => {
    if (!first) return ''
    first = false
    return `<link rel="stylesheet" href="fonts/fonts.css" data-cdn="${cdn}" onerror="this.onerror=null;for(const h of JSON.parse(this.dataset.cdn)){const l=document.createElement('link');l.rel='stylesheet';l.href=h;document.head.append(l)}">`
  })
  writeFileSync(file, html)
  return n
}
