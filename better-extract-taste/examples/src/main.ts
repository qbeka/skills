import { parseTaste, exportsOf } from '../../scripts/lib/export.js'
import { zipBytes, tasteFolder } from '../../scripts/lib/zip.js'
import pkg from '../../package.json'
import { motionPreviews, wireMotion } from './motion'
import { philosophySection, signatureSection, profileSections } from './sections'
import { mountPanel, type Tunable } from './panel'

type Taste = ReturnType<typeof parseTaste>
type Loaded = { dir: string; md: string; json: any; from: string; canvas: boolean; proof: boolean; title?: string; shown?: string }

// tastes that ship with the repo: a click shows their report at once, no capture needed. The page opens on the first,
// the one with every crop committed (a third-party example hides the tiles whose crops are not here)
const PICKS = [
  { dir: '/tidepool/', label: 'tidepool (our demo page)', title: 'Tidepool', from: 'our demo page' },
  { dir: '/linear/', label: 'linear.app' },
  { dir: '/emilkowal-ski/', label: 'emilkowal.ski' },
  { dir: '/teenage-engineering/', label: 'teenage.engineering' },
  { dir: '/great-wave/', label: 'the great wave (image)' },
  { dir: '/emil-wave/', label: 'emilkowal.ski 70 + great wave 30' },
]

// ?film=1 goes to the canvas film and keeps the rest of the query (the recorder adds &clock=step)
const Q = new URLSearchParams(location.search)
if (Q.get('film') === '1') location.replace('/tidepool/index.html?film=1' + location.search.replace('?film=1', ''))

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T
const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const form = $<HTMLFormElement>('#go'), input = $<HTMLInputElement>('#url'), status = $('#status'), report = $('#report'), picks = $('#picks')
const board = $('#board'), frame = board.querySelector('iframe')!
// the CLI in one line, from the GitHub release
// (the version comes from package.json, so a release never leaves an old install line here)
const RUN = `npx https://github.com/qbeka/skills/releases/download/better-extract-taste-v${pkg.version}/better-extract-taste-${pkg.version}.tgz`
for (const b of document.querySelectorAll<HTMLElement>('#install [data-copy]')) { const line = `${RUN} https://site.com`; b.dataset.copy = line; const c = b.parentElement?.querySelector('code'); if (c) c.textContent = line }
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

picks.innerHTML = PICKS.map((p) => `<button type="button" data-dir="${p.dir}">${esc(p.label)}</button>`).join('')
picks.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) open(b.dataset.dir!, true) })
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-copy]')
  if (b) copy(b.dataset.copy!, b)
})

form.addEventListener('submit', async (e) => {
  e.preventDefault()
  const url = input.value.trim()
  if (!url) return input.focus()
  await extract(url)
})

/* ---------- extract: the dev server renders the site with the CLI and streams its log ---------- */
async function extract(url: string) {
  status.hidden = false
  report.hidden = true
  status.innerHTML = `<div class="spin" aria-hidden="true"></div><ol class="log"></ol>`
  const log = status.querySelector('ol')!
  const line = (s: string) => { const li = document.createElement('li'); li.textContent = s.replace(/^\[[\d.]+s\]\s*/, ''); log.append(li); while (log.children.length > 6) log.firstElementChild!.remove() }
  form.classList.add('busy')
  try {
    const res = await fetch('/api/extract', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) })
    if (!res.ok || !res.body) throw Object.assign(new Error('static'), { static: true })
    const reader = res.body.getReader(), dec = new TextDecoder()
    let buf = '', done: string | null = null, error: string | null = null
    for (;;) {
      const { value, done: end } = await reader.read()
      if (end) break
      buf += dec.decode(value, { stream: true })
      let i
      while ((i = buf.indexOf('\n')) >= 0) {
        const msg = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1)
        if (msg.log) line(msg.log)
        if (msg.done) done = msg.done
        if (msg.error) error = msg.error
      }
    }
    if (error || !done) throw new Error(error || 'The capture stopped without a result')
    history.pushState(null, '', '?taste=' + encodeURIComponent(done))
    await open(done)
  } catch (err: any) {
    // a static copy of this page has no server to render with: the same capture runs on the visitor's machine
    status.innerHTML = err.static
      ? `<p>This copy of the page has no renderer, so run it on your machine</p><div class="cmd"><code>${esc(RUN + ' ' + url)}</code><button data-copy="${esc(RUN + ' ' + url)}">copy</button></div>`
      : errorHtml(err.message, url) + `<div class="err-next"><button type="button" data-retry>Try again</button><button type="button" data-edit>Change the address</button></div>`
    status.querySelector('[data-retry]')?.addEventListener('click', () => extract(url))
    status.querySelector('[data-edit]')?.addEventListener('click', () => { input.focus(); input.select() })
  } finally { form.classList.remove('busy') }
}

/** a failure as its cause, then what to do; a screenshot fallback becomes a command to copy */
function errorHtml(msg: string, url: string) {
  const [cause, next = ''] = String(msg).split(/\n(?=Next: )/)
  const shot = /capture shot\.png/.test(next)
  const steps = next.replace(/^Next: /, '').replace(/[:,]? ?(or )?measure a screenshot[^]*$/, '').replace(/[,.]\s*$/, '')
  const host = url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]
  return `<p class="err">${esc(cause)}</p>${steps ? `<p class="next">${esc(steps[0].toUpperCase() + steps.slice(1))}.</p>` : ''}${shot ? `<p class="next">Or measure a screenshot of it on your machine:</p><div class="cmd"><code>${esc(RUN + ' capture ' + host + '.png')}</code><button data-copy="${esc(RUN + ' capture ' + host + '.png')}">copy</button></div>` : ''}`
}

/* ---------- open a taste folder and draw its report ---------- */
async function open(dir: string, push = false, scroll = true) {
  if (push) history.pushState(null, '', '?taste=' + encodeURIComponent(dir))
  const md = await fetch(dir + 'taste.md').then((r) => (r.ok ? r.text() : ''))
  if (!md) { status.hidden = false; status.innerHTML = `<p class="err">No taste at ${esc(dir)}</p>`; return }
  const json = await fetch(dir + 'taste.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
  // a link only to pages that exist and are built (a fresh capture's proof is still a stub)
  // (the board leaves out a Signature still to be written, so a fresh one shows)
  const head = (f: string) => fetch(dir + f).then(async (r) => r.ok && /html/.test(r.headers.get('content-type') || '') && !(f === 'proof.html' ? /data-taste-stub|your pieces: kept[\s\S]*id="signature" data-name="TODO/ : /data-taste-stub/).test(await r.text())).catch(() => false)
  const refs = (json?.refs || []) as any[]
  const from = refs.map((r) => hostOf(r.ref) + (refs.length > 1 ? ` ${r.w}%` : '')).join(' + ')
  const [canvas, proof] = await Promise.all([head('index.html'), head('proof.html')])
  status.hidden = true
  const pick = PICKS.find((p) => p.dir === dir) as { title?: string; from?: string } | undefined
  current = { dir, md, json, from, canvas, proof, title: pick?.title, shown: pick?.from }
  base = md
  file = 'SKILL.md'
  const tn = tunables(md)
  tunableIds = new Set(tn.map((x) => x.id))
  measuredValues = Object.fromEntries(tn.map((x) => [x.id, x.value]))
  panel.load(tn)
  // the board first when the taste has one; its numbers are a click away, and a taste without one opens to them
  board.hidden = false
  board.dataset.view = canvas ? (Q.get('view') === 'numbers' ? 'numbers' : 'board') : 'numbers'
  board.querySelector<HTMLElement>('.b-views')!.hidden = !canvas
  boardBase = parseTaste(md) as Taste
  boardTuned = ''
  if (canvas) frame.src = dir + 'index.html?embed=1'
  else frame.removeAttribute('src')
  views()
  draw(md)
  report.hidden = false
  if (scroll && !reduce) board.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
const hostOf = (ref: string) => String(ref || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').split('/').pop()!.replace(/\.(png|jpe?g|webp)$/i, '')

/* ---------- the board: the generated canvas in a frame, tuned live from the panel ---------- */
let boardBase: Taste | null = null
let boardTuned = ''
board.querySelector('.b-views')!.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-view]')
  if (!b) return
  board.dataset.view = b.dataset.view!
  views()
})
function views() { board.querySelectorAll<HTMLElement>('[data-view]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === board.dataset.view))) }
frame.addEventListener('load', () => { boardTuned = ''; if (current) pushBoard(parseTaste(tuned() || current.md) as Taste) })
// every token the panel changes goes onto the board's :root (the tiles read them from there), a type size as a
// factor on the measured one; a changed duration replays the tiles' entrances so the new timing shows
function pushBoard(t: Taste) {
  const doc = frame.contentDocument, win = frame.contentWindow as any
  if (!doc?.documentElement || !boardBase || !current?.canvas) return
  const style = doc.documentElement.style
  for (const x of t.vars) style.setProperty(x.name, x.value)
  for (const r of t.type as any[]) {
    const was = (boardBase.type as any[]).find((y) => y.role === r.role)
    if (was?.size) style.setProperty('--taste-k-' + r.role, String(r.size / was.size))
  }
  const motion = ['enter', 'ease', 'hover'].map((n) => t.vars.find((x) => x.name === '--taste-' + n)?.value).join('|')
  if (boardTuned && motion !== boardTuned) win?.taste?.retune?.()
  boardTuned = motion
}

let current: Loaded | null = null
let base = ''
let file = 'SKILL.md'

/* ---------- the report ---------- */
function draw(md: string) {
  if (!current) return
  const t = parseTaste(md, current.from) as Taste
  const v = (n: string) => t.vars.find((x) => x.name === '--taste-' + n)?.value
  // the taste's faces, loaded once per link
  const href = (t.load.match(/href="([^"]+)"/) || [])[1]
  if (href && !document.querySelector(`link[href="${CSS.escape(href)}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.append(l) }
  const colours = t.vars.filter((x) => /^--taste-(ground|surface(-2)?|band|ink(-soft)?|line|accent(-2)?|tone(-\d)?)$/.test(x.name))
  const share = (note: string) => parseFloat((note.match(/^(\d+(?:\.\d+)?)%/) || [])[1] || '0')
  const total = colours.reduce((s, c) => s + share(c.note), 0) || 1
  const faceOf = (face: string) => `"${face}", ${/mono/i.test(face) ? 'ui-monospace' : 'system-ui'}, sans-serif`
  const look = Object.fromEntries([...t.sections.look.matchAll(/^- (\w+): (.+)$/gm)].map((m) => [m[1].toLowerCase(), m[2]]))
  const grid = (look.layout || '').match(/(\d+)-column grid(?:, (\d+)px gutters)?/)
  const files = exportsOf(md, current.from) as Record<string, string>
  const shot = current.json?.refs?.[0] ? `${current.dir}capture/${current.json.refs[0].slug}/page-1.jpg` : ''
  const curves = motionRows(t)
  const radius = v('radius') || '0px', card = v('radius-card') || radius
  const dark = /^#0|^#1/.test(v('ground') || '')

  report.innerHTML = `
  <header class="r-head">
    <div>
      <h1>${esc(current.title || t.name)}</h1>
      <p class="r-from">${esc(current.shown || current.from)}${current.canvas ? ` · <a href="${current.dir}index.html">canvas</a>` : ''}${current.proof ? ` · <a href="${current.dir}proof.html">proof</a>` : ''}</p>
      ${t.feels ? `<p class="r-feels">${esc(t.feels)}</p>` : ''}
    </div>
    ${shot ? `<img class="r-shot" src="${shot}" alt="" onerror="this.remove()">` : ''}
  </header>

  ${philosophySection(md)}

  ${signatureSection(md)}

  <section class="r-sec"><h2>colour</h2>
    <div class="ratio" role="img" aria-label="Colour by share of the page">${colours.map((c) => `<i style="flex:${Math.max(share(c.note), 0.6)};background:${c.value}" title="${esc(short(c.name))} ${share(c.note)}%"></i>`).join('')}</div>
    <div class="swatches">${colours.map((c) => `<div class="sw"${tunable(c.name)}><i style="background:${c.value}"></i><b>${esc(short(c.name))}</b><code>${esc(c.value)}</code><span>${Math.round((share(c.note) / total) * 100)}%${c.note.replace(/^[\d.]+%,?\s*/, '') ? ', ' + esc(c.note.replace(/^[\d.]+%,?\s*/, '')) : ''}</span></div>`).join('')}</div>
  </section>

  <section class="r-sec"><h2>type</h2>
    <div class="specimens">${t.type.map((r: any) => `<div class="spec"${tunable('type:' + r.role)}><div class="spec-meta"><b>${esc(r.role)}</b><code>${esc(r.face)} · ${r.weight}${r.italic ? ' italic' : ''} · ${r.size}/${r.line} · ${r.tracking}em${r.caps ? ' · caps' : ''}</code></div><p style="font-family:${esc(faceOf(r.face))};font-weight:${r.weight};font-style:${r.italic ? 'italic' : 'normal'};font-size:${Math.min(r.size, 88)}px;line-height:${Math.min(r.line, 96)}px;letter-spacing:${r.tracking}em;${r.caps ? 'text-transform:uppercase;' : ''}">${r.size >= 28 ? 'Aa Gg Rr 2048' : 'abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789'}</p></div>`).join('')}</div>
    ${t.load ? `<div class="cmd small"><code>${esc(t.load)}</code><button data-copy="${esc(t.load)}">copy</button></div>` : ''}
  </section>

  <section class="r-sec two"><div><h2>space and layout</h2>
    ${[['section', v('section')], ['gap', v('gap')], ['measure', v('measure')]].filter(([, x]) => x).map(([k, x]) => `<div class="rule"${tunable('--taste-' + k)}><span>${k}</span><i style="width:${k === 'measure' ? Math.min(100, (parseFloat(x!) / 1440) * 100) + '%' : Math.min(100, parseFloat(x!) / 3.2) + '%'}"></i><code>${esc(x)}</code></div>`).join('')}
    ${grid ? `<div class="grid" style="--n:${grid[1]};--g:${Math.max(1, Math.round(+(grid[2] || 0) / 4))}px" aria-label="${grid[1]} columns">${'<i></i>'.repeat(+grid[1])}</div>` : ''}
    ${look.layout ? `<p class="note">${esc(look.layout)}</p>` : ''}
  </div><div><h2>shape</h2>
    <div class="shapes" style="--g:${v('ground') || '#fff'};--s:${v('surface') || v('ground') || '#fff'};--i:${v('ink') || '#111'};--a:${v('accent') || v('ink') || '#111'};--l:${v('line') || 'transparent'};--r:${radius};--rc:${card};--sh:${v('shadow') || 'none'}">
      <div class="card"${tunable('--taste-radius-card')}><span class="btn"${tunable('--taste-radius')}>Button</span><span class="btn ghost">Button</span></div>
    </div>
    <p class="note">${esc([`controls ${radius === '999px' ? 'pill' : radius}`, `cards ${card}`, v('shadow') ? 'a soft shadow' : 'no shadow', v('line') ? '1px lines' : ''].filter(Boolean).join(', '))}</p>
  </div></section>

  ${curves.length || motionPreviews(t, current.json) ? `<section class="r-sec"><h2>motion</h2>${motionPreviews(t, current.json)}<div class="curves">${curves.map((c, i) => `<button type="button" class="curve" data-i="${i}" style="--ms:${c.ms}ms;--ease:${esc(c.ease)}"><svg viewBox="0 0 100 100" aria-hidden="true"><path class="axis" d="M0 100H100M0 100V0"/><path d="${c.path}"/></svg><span class="track"><i></i></span><b>${esc(c.label)}</b><code>${esc(c.ms + 'ms ' + c.ease)}</code></button>`).join('')}</div>
    <ul class="lines">${t.sections.motion.split('\n').filter((l: string) => l.startsWith('- ')).map((l: string) => `<li>${esc(l.slice(2))}</li>`).join('')}</ul></section>` : ''}

  ${Object.keys(look).length ? `<section class="r-sec"><h2>look</h2><dl class="look">${Object.entries(look).map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join('')}</dl></section>` : ''}

  ${profileSections(md, shot.replace(/page-1\.jpg$/, ''))}

  ${t.sections.rules || t.sections.avoid ? `<section class="r-sec two"><div><h2>rules</h2><ul class="lines">${t.sections.rules.split('\n').filter((l: string) => l.startsWith('- ')).map((l: string) => `<li>${esc(l.slice(2))}</li>`).join('')}</ul></div><div><h2>avoid</h2><p class="avoid">${esc(t.sections.avoid)}</p></div></section>` : ''}

  <section class="r-sec" id="files"><h2>files</h2>
    <div class="tabs" role="tablist">${Object.keys(files).map((f, i) => `<button role="tab" aria-selected="${i === 0}" data-f="${f}">${f}</button>`).join('')}<span class="sp"></span><button class="act" data-act="copy">copy</button><button class="act" data-act="dl">download</button><button class="act strong" data-act="zip">download all</button></div>
    <pre class="code"><code>${esc(files['SKILL.md'])}</code></pre>
  </section>`
  report.dataset.theme = dark ? 'dark' : 'light'
  // a board is titled by the site it breaks down
  board.querySelector('.b-name')!.textContent = current.title || t.name
  board.querySelector('.b-from')!.textContent = current.shown || current.from
  pushBoard(t)
  report.querySelectorAll<HTMLElement>('[data-tune]').forEach((el) => el.addEventListener('click', (e) => { e.stopPropagation(); panel.focus(el.dataset.tune!) }))
  preview(t)

  // files: one tab shown (it stays open while you tune), copy or download it, or all of them in one zip;
  // lines the tuning changed are marked against the measured files
  const measured = md === base ? files : (exportsOf(base, current.from) as Record<string, string>)
  const show = () => {
    report.querySelectorAll<HTMLElement>('[role=tab]').forEach((x) => { x.setAttribute('aria-selected', String(x.dataset.f === file)); x.dataset.tuned = String(files[x.dataset.f!] !== measured[x.dataset.f!]) })
    const was = new Set(measured[file].split('\n'))
    report.querySelector('.code code')!.innerHTML = files[file].split('\n').map((l) => `<span class="ln${was.has(l) ? '' : ' tuned'}">${esc(l) || ' '}</span>`).join('')
  }
  show()
  report.querySelector('.tabs')!.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button')
    if (!b) return
    if (b.dataset.f) { file = b.dataset.f; show() }
    if (b.dataset.act === 'copy') copy(files[file], b)
    if (b.dataset.act === 'dl') download(file, files[file])
    if (b.dataset.act === 'zip') saveAll()
  })
  // a curve replays its move when pressed
  report.querySelectorAll<HTMLButtonElement>('.curve').forEach((b) => b.addEventListener('click', () => { b.classList.remove('go'); void b.offsetWidth; b.classList.add('go') }))
  wireMotion(report)
}

const short = (n: string) => n.replace(/^--taste-/, '')

/** every duration-and-curve pair the taste names, drawn as a curve */
function motionRows(t: Taste) {
  const out: { label: string; ms: number; ease: string; path: string }[] = []
  const add = (label: string, ms: number, ease: string) => {
    if (!ms || out.some((o) => o.ms === ms && o.ease === ease)) return
    out.push({ label, ms, ease, path: curvePath(ease) })
  }
  const v = (n: string) => t.vars.find((x) => x.name === '--taste-' + n)?.value || ''
  const split = (s: string) => { const m = s.match(/^(\d+)ms\s+(.+)$/); return m ? [+m[1], m[2]] as const : null }
  const h = split(v('hover')); if (h) add('hover', h[0], h[1])
  if (v('enter')) add('enter', parseInt(v('enter')), v('ease') || 'ease')
  t.vars.filter((x) => /^--taste-moment-\d+$/.test(x.name)).forEach((x) => { const m = split(x.value); if (m) add(short(x.name), m[0], m[1]) })
  return out.slice(0, 6)
}
function curvePath(ease: string) {
  const named: Record<string, number[]> = { ease: [0.25, 0.1, 0.25, 1], 'ease-in': [0.42, 0, 1, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in-out': [0.42, 0, 0.58, 1], linear: [0, 0, 1, 1] }
  const c = (ease.match(/cubic-bezier\(([^)]+)\)/)?.[1].split(',').map(Number)) || named[ease.trim()]
  if (c) return `M0 100C${c[0] * 100} ${100 - c[1] * 100} ${c[2] * 100} ${100 - c[3] * 100} 100 0`
  // linear() springs: the points it lists
  const pts = (ease.match(/linear\(([^)]+)\)/)?.[1].split(',').map((p) => parseFloat(p)) || []).filter((n) => !Number.isNaN(n))
  return pts.length > 1 ? 'M' + pts.map((p, i) => `${(i / (pts.length - 1)) * 100} ${100 - p * 100}`).join('L') : 'M0 100L100 0'
}

/* ---------- tuning: the panel edits taste.md's numbers, the report and files follow ---------- */
// a value the panel can tune is clickable in the report
let tunableIds = new Set<string>()
const tunable = (id: string) => (tunableIds.has(id) ? ` data-tune="${esc(id)}" title="Tune"` : '')

/** the live preview at the top of the panel: a small page in the taste, redrawn on every change; a moving part replays
 * when a duration changes, so the motion values show too */
let lastMotion = ''
function preview(t: Taste) {
  const v = (n: string) => t.vars.find((x) => x.name === '--taste-' + n)?.value || ''
  const role = (r: string) => t.type.find((x: any) => x.role === r) as any
  const D = role('display') || role('heading'), B = role('body') || role('small')
  const face = (r: any) => (r ? `"${r.face}", system-ui, sans-serif` : 'system-ui')
  const hover = v('hover').match(/^(\d+)ms\s+(.+)$/) || ['', '200', 'ease']
  const enter = v('enter') || '600ms', ease = v('ease') || 'ease'
  // the site's own words (taste.json words, read from the live page): the preview shows the real site, never invented lines
  const W = (current?.json as any)?.words || {}
  const heads = ((W.heads || []) as { text: string }[]).map((h) => h.text).filter((x) => x && x.length > 12)
  const real: Record<string, string> = { headline: W.headline || heads[0] || '', sentence: W.sub || W.body || heads[1] || '', action: (W.buttons || [])[0] || '', label: (W.buttons || [])[1] || (W.nav || [])[0] || '' }
  const copy = (k: string, d: string) => real[k] || d
  const scale = 0.36
  panel.preview.innerHTML = `<div class="pv" style="--g:${v('ground') || '#fff'};--s:${v('surface') || v('ground') || '#f4f4f4'};--i:${v('ink') || '#111'};--m:${v('ink-soft') || v('ink') || '#666'};--a:${v('accent') || v('ink') || '#111'};--l:${v('line') || 'transparent'};--r:${v('radius') || '6px'};--rc:${v('radius-card') || v('radius') || '8px'};--sh:${v('shadow') || 'none'};--gap:${(parseFloat(v('gap')) || 12) * scale * 1.6}px;--hv:${hover[1]}ms;--he:${hover[2]};--en:${enter};--ee:${ease}">
    <b class="pv-h" style="font-family:${esc(face(D))};font-weight:${D?.weight || 600};font-size:${Math.max(15, (D?.size || 48) * scale)}px;line-height:1.05;letter-spacing:${D?.tracking || 0}em">${esc(copy('headline', 'Headline'))}</b>
    <p class="pv-p" style="font-family:${esc(face(B))};font-weight:${B?.weight || 400};font-size:${Math.max(9, (B?.size || 16) * 0.62)}px">${esc(copy('sentence', 'Body text'))}</p>
    <div class="pv-row"><span class="pv-b">${esc(copy('action', 'Action'))}</span><span class="pv-b ghost">${esc(copy('label', 'Label'))}</span></div>
    <div class="pv-card"><i></i><span><b>Card</b><em>surface, corner, shadow</em></span></div>
    <div class="pv-move" title="hover and enter timing"><i></i></div>
  </div>`
  // a changed duration or curve replays the move
  const m = [hover[1], hover[2], enter, ease].join('|')
  if (m !== lastMotion) { lastMotion = m; const el = panel.preview.querySelector<HTMLElement>('.pv-move i'); el?.classList.add('go') }
}

function tunables(md: string): Tunable[] {
  const t = parseTaste(md) as Taste
  const out: Tunable[] = []
  for (const x of t.vars) {
    const k = short(x.name)
    if (/^(ground|surface(-2)?|band|ink(-soft)?|accent(-2)?)$/.test(k) && /^#[0-9a-f]{6}$/i.test(x.value)) out.push({ group: 'colour', id: x.name, label: k, kind: 'colour', value: x.value })
  }
  // every row of the type table, the outline's title, lead and eyebrow rows too
  for (const r of t.type as any[]) out.push({ group: 'type', id: 'type:' + r.role, label: r.role, kind: 'number', value: r.size, min: 8, max: Math.max(120, r.size * 1.6), step: 1, unit: 'px' })
  const num = (n: string, label: string, max: number, unit = 'px') => { const x = t.vars.find((y) => y.name === '--taste-' + n); if (x && /^\d+(\.\d+)?(px|ms)$/.test(x.value)) out.push({ group: unit === 'ms' ? 'motion' : n.startsWith('radius') ? 'shape' : 'space', id: x.name, label, kind: 'number', value: Math.min(parseFloat(x.value), max), min: 0, max, step: 1, unit }) }
  num('radius', 'controls', 40); num('radius-card', 'cards', 48); num('section', 'section', 320); num('gap', 'gap', 64); num('measure', 'measure', 1600); num('enter', 'enter', 2000, 'ms')
  const hv = t.vars.find((y) => y.name === '--taste-hover')
  const hm = hv?.value.match(/^(\d+)ms/)
  if (hm) out.push({ group: 'motion', id: '--taste-hover', label: 'hover', kind: 'number', value: +hm[1], min: 0, max: 1000, step: 10, unit: 'ms' })
  return out
}
// only what was tuned is written back: an untouched value stays exactly as measured (a 999px pill is not the bar's 40px)
let measuredValues: Record<string, string | number> = {}
function apply(md: string, values: Record<string, string | number>) {
  for (const [id, val] of Object.entries(values)) {
    if (measuredValues[id] === val) continue
    if (id.startsWith('type:')) {
      const role = id.slice(5)
      md = md.replace(new RegExp(`^(\\| ${role} \\|[^|]*\\|[^|]*\\| )([\\d.]+)/([\\d.]+)`, 'm'), (_, a, s, l) => `${a}${val}/${Math.round((+l / +s) * +val)}`)
    } else if (id === '--taste-hover') md = md.replace(/^(\s*--taste-hover:\s*)\d+ms/m, `$1${val}ms`)
    else md = md.replace(new RegExp(`^(\\s*${id}:\\s*)[^;]+;`, 'm'), (_, a) => `${a}${typeof val === 'number' ? val + (id === '--taste-enter' ? 'ms' : 'px') : val};`)
  }
  return md
}
const panel = mountPanel({
  onChange: (values, side) => { if (current) draw(side === 'A' ? base : apply(base, values)) },
  onSave: () => saveAll(),
})

/* ---------- copy and download ---------- */
function tuned() { return current ? (panel.side() === 'A' ? base : apply(base, panel.values())) : '' }
// the zip is the taste folder: SKILL.md, the tokens and taste.md (the site's own files never go in it)
function saveAll() {
  if (!current) return
  const md = tuned()
  const files = { ...exportsOf(md, current.from), 'taste.md': md } as Record<string, string>
  const slug = (parseTaste(md).name || 'taste').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const entries = tasteFolder(slug, files)
  save(`${slug}-taste.zip`, new Blob([zipBytes(entries)], { type: 'application/zip' }))
}
function download(name: string, body: string) { save(name, new Blob([body], { type: 'text/plain' })) }
function save(name: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
async function copy(text: string, b: HTMLElement) {
  try { await navigator.clipboard.writeText(text) } catch { const r = document.createElement('textarea'); r.value = text; document.body.append(r); r.select(); document.execCommand('copy'); r.remove() }
  const was = b.textContent
  b.textContent = 'copied'
  setTimeout(() => (b.textContent = was), 1200)
}

/* ---------- start ---------- */
addEventListener('popstate', () => { const d = new URLSearchParams(location.search).get('taste'); if (d) open(d) })
const start = Q.get('taste')
open(start || PICKS[0].dir, false, !!start)
