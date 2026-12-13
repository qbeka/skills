// The site's own visual assets: pictures at their largest size, product cutouts, the logo, icons, shapes, patterns,
// self-hosted faces, Lottie files, favicon and share image. Saved under assets/ with a manifest (assets.json) for the
// user's own reference: the board shows them, agents may mock up with them, nothing public ships with them.
// ASSETS runs in the page (self-contained); saveAssets fetches, reads, ranks and writes in Node.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join, extname } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { parse, hueName, chroma } from './color.js'

const named = (h) => { const c = parse(h); return c ? hueName(c) : '' }

/** In the page: every asset candidate with where it sits. The page has been scrolled through, so lazy pictures are loaded. */
export function ASSETS() {
  const vw = innerWidth
  const R = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) } }
  const abs = (u) => { try { return new URL(u, location.href).href } catch { return '' } }
  const cls = (el) => (typeof el.className === 'string' ? el.className : el.className?.baseVal || '')
  const named = (el) => /logo|brand|wordmark/i.test([el.id, cls(el), el.getAttribute?.('aria-label'), el.getAttribute?.('alt')].join(' '))
  const core = location.hostname.replace(/^www\./, '').split('.').slice(0, -1).join('').toLowerCase()
  // the component an element sits in: the top bar, the footer, a logo wall cell, a button, a list row or a card
  const comp = (el) => {
    const r = R(el)
    if (el.closest('header, nav, [role=banner]') || r.y < 90) {
      const a = el.closest('a'), href = a?.getAttribute('href') || ''
      const label = [el.getAttribute?.('aria-label'), el.getAttribute?.('alt'), a?.getAttribute('aria-label'), el.querySelector?.('title')?.textContent].join(' ').toLowerCase().replace(/[^a-z0-9]/g, '')
      if (r.x < vw * 0.4 && (/^\/(home|index(\.html?)?)?$/.test(href) || /^https?:\/\/[^/]+\/?$/.test(href) || named(el) || (a && named(a)) || (core.length >= 3 && label.includes(core)))) return 'logo'
      return 'nav'
    }
    if (el.closest('footer, [role=contentinfo]')) return 'footer'
    if (el.closest('button, [role=button], a.btn, a[class*=button], a[class*=btn]') && r.w <= 48) return 'button'
    if (el.closest('li') && r.w <= 48) return 'list'
    // a cell among four or more like siblings, holding only a small picture: a logo wall
    for (let a = el.parentElement, k = 0; a && k < 4; a = a.parentElement, k++) {
      const p = a.parentElement
      if (!p) break
      const sib = [...p.children].filter((c) => c.tagName === a.tagName)
      if (sib.length >= 2) {
        const ar = R(a)
        const like = sib.filter((c) => Math.abs(R(c).w - ar.w) < ar.w * 0.15 + 2 && Math.abs(R(c).h - ar.h) < ar.h * 0.15 + 2)
        // (a screen-reader name in the cell is not words on it)
        // (a screen-reader name in the cell is not words on it, but visible words are: a row of icons over labels is a feature list)
        const words = [...a.querySelectorAll('*')].some((x) => x.childElementCount === 0 && (x.textContent || '').trim().length > 1 && !x.closest('svg') && R(x).w > 2 && getComputedStyle(x).visibility !== 'hidden' && !/sr-only|visually-hidden/.test(x.className || ''))
        if (like.length >= 4 && r.h <= 80 && r.w <= 260 && r.w >= r.h * 0.9 && !words && (a.textContent || '').trim().length <= 24) return 'logo wall'
        if (like.length >= 2 && ar.w < vw * 0.6 && ar.w >= 120 && ar.h >= 100) return 'card'
      }
    }
    return ''
  }
  const imgs = [], svgs = [], masks = [], sprites = [], fonts = [], lottie = [], seenUrl = new Set()
  // the biggest candidate a srcset offers ("a.jpg 640w, b.jpg 1280w" or "a.jpg 1x, b.jpg 2x")
  const bestOf = (set, fallback) => {
    let best = null
    for (const part of String(set || '').split(/,\s+(?=\S)/)) {
      const [u, d] = part.trim().split(/\s+/)
      if (!u) continue
      const n = parseFloat(d) * (/x$/.test(d || '') ? 1000 : 1) || 1
      if (!best || n > best.n) best = { u, n }
    }
    return abs(best?.u || fallback || '')
  }
  const push = (url, el, kind, extra = {}) => {
    if (!url || /^data:image\/gif/.test(url) || url.length > 300000) return
    const r = R(el)
    imgs.push({ url, kind, ...r, hidden: r.w < 2 || r.h < 2, comp: comp(el), alt: (el.getAttribute?.('alt') || el.getAttribute?.('aria-label') || '').slice(0, 80), ...extra })
  }
  for (const img of document.querySelectorAll('img')) {
    const pic = img.closest('picture')
    const sets = [img.getAttribute('srcset'), img.getAttribute('data-srcset'), ...(pic ? [...pic.querySelectorAll('source')].map((s) => s.getAttribute('srcset')) : [])].filter(Boolean)
    let url = img.currentSrc || img.src || abs(img.getAttribute('data-src') || '')
    let n = 0
    for (const s of sets) { const b = bestOf(s); const d = String(s).match(/(\d+)w/g)?.map((x) => parseInt(x)) || [0]; if (Math.max(...d) > n) { n = Math.max(...d); url = b } }
    push(url, img, 'img', { nw: img.naturalWidth, nh: img.naturalHeight })
  }
  for (const v of document.querySelectorAll('video[poster]')) push(abs(v.getAttribute('poster')), v, 'poster')
  // CSS pictures and masks: every url() a box paints with (image-set offers its biggest)
  const all = [...document.querySelectorAll('body *')].slice(0, 8000)
  for (const el of all) {
    const cs = getComputedStyle(el)
    const bg = cs.backgroundImage
    if (bg && bg.includes('url(')) {
      const urls = [...bg.matchAll(/url\("?([^")]+)"?\)\s*(\d+(?:\.\d+)?x)?/g)]
      const u = urls.sort((a, b) => parseFloat(b[2] || '1') - parseFloat(a[2] || '1'))[0]?.[1]
      if (u) push(abs(u), el, 'css', { repeat: !/no-repeat/.test(cs.backgroundRepeat) && !/cover|contain/.test(cs.backgroundSize), size: cs.backgroundSize })
    }
    const mk = cs.maskImage || cs.webkitMaskImage || ''
    if (mk.includes('url(')) { const u = mk.match(/url\("?([^")]+)"?\)/)?.[1]; const r = R(el); if (u && !u.startsWith('#') && r.w >= 6 && r.h >= 6) masks.push({ url: abs(u), ...r, comp: comp(el), color: cs.backgroundColor, opacity: +cs.opacity }) }
    const cp = cs.clipPath || ''
    if (/^path\(/.test(cp)) { const r = R(el); if (r.w >= 60 && r.h >= 60) svgs.push({ kind: 'clip', ...r, comp: comp(el), markup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r.w} ${r.h}"><path d=${JSON.stringify(cp.slice(cp.indexOf('"') + 1, cp.lastIndexOf('"')))} fill="currentColor"/></svg>` }) }
  }
  // inline SVG: serialised with the fill and stroke the CSS gave each part (an icon styled by a class keeps its look);
  // <use> of a local symbol is inlined, of another file's sprite is fetched outside
  const STYLE = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'stroke-opacity', 'fill-rule']
  const DEF = { fill: 'rgb(0, 0, 0)', stroke: 'none', 'stroke-width': '1px', 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', opacity: '1', 'fill-opacity': '1', 'stroke-opacity': '1', 'fill-rule': 'nonzero' }
  for (const svg of document.querySelectorAll('svg')) {
    if (svg.parentElement?.closest('svg')) continue
    const r = R(svg)
    if (r.w < 6 || r.h < 6) continue
    const ext = [...svg.querySelectorAll('use')].map((u) => u.getAttribute('href') || u.getAttribute('xlink:href') || '').find((h) => h && !h.startsWith('#'))
    const color = getComputedStyle(svg).color
    if (ext) { const st = getComputedStyle(svg.querySelector('use')); sprites.push({ url: abs(ext.split('#')[0]), id: ext.split('#')[1] || '', ...r, comp: comp(svg), color, fill: st.fill, stroke: st.stroke, sw: st.strokeWidth, cap: st.strokeLinecap }); continue }
    const c = svg.cloneNode(true)
    const src = [svg, ...svg.querySelectorAll('*')], dst = [c, ...c.querySelectorAll('*')]
    src.forEach((e, i) => {
      if (!/^(svg|g|path|circle|rect|line|polyline|polygon|ellipse|use|text)$/i.test(e.tagName)) return
      const cs = getComputedStyle(e)
      // every part gets all of them: a default left off a child would inherit a parent's none
      for (const p of STYLE) { const v = cs.getPropertyValue(p); if (v && !(p in DEF && v === DEF[p] && /^(opacity|fill-opacity|stroke-opacity|fill-rule)$/.test(p))) dst[i].setAttribute(p, v) }
      dst[i].removeAttribute('class'); dst[i].removeAttribute('style')
    })
    for (const u of c.querySelectorAll('use')) {
      const id = (u.getAttribute('href') || u.getAttribute('xlink:href') || '').slice(1), sym = id && document.getElementById(id)
      if (!sym) continue
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g')
      for (const k of sym.childNodes) g.appendChild(k.cloneNode(true))
      for (const p of STYLE) if (u.getAttribute(p)) g.setAttribute(p, u.getAttribute(p))
      u.replaceWith(g)
      if (!c.getAttribute('viewBox') && sym.getAttribute('viewBox')) c.setAttribute('viewBox', sym.getAttribute('viewBox'))
    }
    for (const s of c.querySelectorAll('script, foreignObject')) s.remove()
    for (const e of [c, ...c.querySelectorAll('*')]) for (const a of [...e.attributes]) if (/^on/i.test(a.name)) e.removeAttribute(a.name)
    if (!c.getAttribute('viewBox')) c.setAttribute('viewBox', `0 0 ${r.w} ${r.h}`)
    c.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    c.removeAttribute('width'); c.removeAttribute('height')
    c.setAttribute('width', r.w); c.setAttribute('height', r.h)
    c.style.color = color
    const markup = c.outerHTML.replace(/currentColor/g, color)
    if (markup.length > 120000) continue
    const paths = svg.querySelectorAll('path, circle, rect, line, polyline, polygon, ellipse').length
    const text = !!svg.querySelector('text')
    // a word drawn as outlines (a nav label set in SVG): about one subpath a letter of its label; not an icon
    const lab = (svg.getAttribute('aria-label') || svg.closest('a, button')?.getAttribute('aria-label') || svg.closest('a, button')?.textContent || '').replace(/[^a-z]/gi, '')
    const moves = [...svg.querySelectorAll('path')].reduce((n, p) => n + ((p.getAttribute('d') || '').match(/[Mm]/g) || []).length, 0)
    if (lab.length >= 3 && lab.length <= 14 && moves >= lab.length && r.h <= 60 && comp(svg) !== 'logo') continue
    svgs.push({ kind: 'inline', ...r, comp: comp(svg), markup, paths, pattern: !!svg.querySelector('pattern'), text, label: (svg.getAttribute('aria-label') || svg.querySelector('title')?.textContent || svg.closest('[aria-label]')?.getAttribute('aria-label') || '').slice(0, 60) })
    if (svgs.length > 400) break
  }
  // faces the page set text in, with their files (the sheets the page can read; the others are read outside)
  const used = new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '')))
  const wt = (w) => String(w).split(' ')[0].replace('normal', '400').replace('bold', '700')
  const usedW = new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '') + '|' + wt(f.weight) + '|' + f.style))
  const foreign = []
  for (const sh of document.styleSheets) {
    let rules; try { rules = sh.cssRules } catch { if (sh.href) foreign.push(sh.href); continue }
    // faces inside @layer, @media and @supports too
    const flat = []; const walk = (list) => { for (const x of list || []) { if (x.cssRules && !(x instanceof CSSFontFaceRule)) walk(x.cssRules); else flat.push(x) } }; walk(rules)
    for (const ru of flat) {
      if (!(ru instanceof CSSFontFaceRule)) continue
      const fam = ru.style.getPropertyValue('font-family').replace(/["']/g, '').trim()
      const src = ru.style.getPropertyValue('src')
      const urls = [...src.matchAll(/url\("?([^")]+)"?\)\s*(?:format\("?([\w-]+)"?\))?/g)].map((m) => ({ u: new URL(m[1], sh.href || location.href).href, f: m[2] || extname0(m[1]) }))
      const pick = urls.find((x) => /woff2/.test(x.f)) || urls.find((x) => /woff/.test(x.f)) || urls[0]
      if (pick) {
        const raw = (ru.style.getPropertyValue('font-weight') || '400').replace('normal', '400').replace('bold', '700'), [lo, hi = lo] = raw.split(/\s+/).map(Number)
        const style = ru.style.getPropertyValue('font-style') || 'normal'
        const inUse = [...usedW].some((k) => { const [f, w, st] = k.split('|'); return f === fam && +w >= lo && +w <= hi && (st === style || (st === 'normal' && style === 'normal')) })
        fonts.push({ family: fam, weight: raw, style, url: pick.u, used: inUse })
      }
    }
  }
  // a face loaded from script (new FontFace) has no rule: its file is found among the fonts the page fetched, by name
  for (const f of [...document.fonts].filter((f) => f.status === 'loaded')) {
    const fam = f.family.replace(/["']/g, '')
    if (fonts.some((x) => x.family === fam)) continue
    const key = fam.toLowerCase().replace(/[^a-z0-9]/g, '')
    const hit = performance.getEntriesByType('resource').find((e) => /\.(woff2?|ttf|otf)(\?|$)/.test(e.name) && decodeURIComponent(e.name).toLowerCase().replace(/[^a-z0-9]/g, '').includes(key.slice(0, Math.max(4, key.length - 4))))
    if (hit) fonts.push({ family: fam, weight: String(f.weight), style: f.style, url: hit.name, used: true })
  }
  function extname0(u) { return (String(u).split('?')[0].match(/\.(\w+)$/) || [])[1] || '' }
  for (const el of document.querySelectorAll('lottie-player[src], dotlottie-player[src], [data-animation-path], [data-lottie], [data-src$=".json"], [data-src$=".lottie"]')) {
    const u = el.getAttribute('src') || el.getAttribute('data-animation-path') || el.getAttribute('data-lottie') || el.getAttribute('data-src')
    if (u) lottie.push({ url: abs(u), ...R(el), comp: comp(el) })
  }
  for (const e of performance.getEntriesByType('resource')) if (/\.(lottie|json)(\?|$)/.test(e.name) && /lottie|anim/i.test(e.name) && lottie.length < 6) lottie.push({ url: e.name, x: 0, y: 0, w: 0, h: 0, comp: '' })
  const icons = [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="mask-icon"]')].map((l) => ({ url: abs(l.getAttribute('href')), size: parseInt((l.getAttribute('sizes') || '0').split('x')[0]) || (l.rel.includes('apple') ? 180 : 32) })).sort((a, b) => b.size - a.size)
  const og = document.querySelector('meta[property="og:image"], meta[name="twitter:image"]')?.getAttribute('content')
  return { page: location.href, vw, imgs: imgs.filter((x) => (seenUrl.has(x.url + x.y) ? false : seenUrl.add(x.url + x.y))), svgs, masks, sprites, fonts, lottie, favicon: icons[0]?.url || abs('/favicon.ico'), og: og ? abs(og) : '', foreign: foreign.slice(0, 8), usedW: [...usedW] }
}

/** In a page: what a picture is: its size, how much of it is see-through (and whether its edge is: a cutout), and its colours */
export async function READ_PICTURE(dataUrl) {
  const img = new Image(); img.src = dataUrl
  try { await img.decode() } catch { return null }
  const w = img.naturalWidth, h = img.naturalHeight
  if (!w || !h) return null
  const S = 96, W = S, H = Math.max(8, Math.round((S * h) / w)), c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H)
  const d = g.getImageData(0, 0, W, H).data
  let clear = 0, edge = 0, edgeClear = 0
  const ec = []
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, a = d[i + 3]
    if (a < 250) clear++
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) { edge++; if (a < 40) edgeClear++; else ec.push([d[i], d[i + 1], d[i + 2]]) }
  }
  // an edge of one flat colour around something: a product shot on a plain ground (the page's own white or grey)
  const em = [0, 1, 2].map((k) => ec.reduce((t, c) => t + c[k], 0) / (ec.length || 1))
  const flatEdge = ec.length > edge * 0.6 && ec.filter((c) => Math.abs(c[0] - em[0]) + Math.abs(c[1] - em[1]) + Math.abs(c[2] - em[2]) < 18).length / ec.length > 0.92
  // a studio ground: the top row one even colour (a flat or vertically graded backdrop behind a product)
  const top = []; for (let x = 0; x < W; x++) { const i = x * 4; top.push([d[i], d[i + 1], d[i + 2]]) }
  const tm = [0, 1, 2].map((k) => top.reduce((t, c) => t + c[k], 0) / top.length)
  const studio = top.filter((c) => Math.abs(c[0] - tm[0]) + Math.abs(c[1] - tm[1]) + Math.abs(c[2] - tm[2]) < 14).length / top.length > 0.9
  let inside = 0
  if (flatEdge) for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - em[0]) + Math.abs(d[i + 1] - em[1]) + Math.abs(d[i + 2] - em[2]) > 30) inside++
  // the picture over white, for its colours and material
  const f = document.createElement('canvas'); f.width = W; f.height = H
  const fg = f.getContext('2d'); fg.fillStyle = '#fff'; fg.fillRect(0, 0, W, H); fg.drawImage(c, 0, 0)
  return { w, h, alpha: +(clear / (W * H)).toFixed(3), edgeAlpha: +(edgeClear / edge).toFixed(3), studio, plain: flatEdge ? { c: '#' + em.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''), fill: +(inside / (W * H)).toFixed(2) } : null, png: f.toDataURL('image/png').split(',')[1] }
}

const TRACKERS = /doubleclick|google-analytics|googletagmanager|facebook\.(com|net)\/tr|connect\.facebook|pixel|analytics|hotjar|segment\.(io|com)|bat\.bing|linkedin\.com\/px|ads\.|adservice|clarity\.ms|scorecardresearch|quantserve|t\.co\/i|tiktok\.com\/i18n\/pixel/i
const DEVICE = /\b(iphone|ipad|macbook|imac|watch|airpods|pixel|galaxy|phone|laptop|device|product|hardware|render|headphones?|speaker|camera|console)\b/i
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/avif': 'avif', 'image/svg+xml': 'svg', 'image/gif': 'gif', 'image/x-icon': 'ico', 'image/vnd.microsoft.icon': 'ico', 'font/woff2': 'woff2', 'font/woff': 'woff', 'font/ttf': 'ttf', 'font/otf': 'otf', 'application/json': 'json' }
const slug = (s) => String(s || '').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24).replace(/-$/, '')
const baseOf = (u) => { try { return decodeURIComponent(new URL(u).pathname.split('/').pop() || '') } catch { return '' } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** bytes of one asset: same referer as the page, one at a time per host with a short pause, a size cap; file: and data: read here */
async function fetchOne(ctx, url, referer, cap) {
  try {
    if (url.startsWith('data:')) { const m = url.match(/^data:([^;,]+)(;base64)?,(.*)$/s); if (!m) return null; const buf = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3])); return { buf, type: m[1] } }
    if (url.startsWith('file:')) { const f = fileURLToPath(url.split('#')[0].split('?')[0]); if (!existsSync(f)) return null; const buf = readFileSync(f); return buf.length > cap ? null : { buf, type: typeOfExt(f) } }
    const r = await ctx.request.get(url, { headers: { referer }, timeout: 10000, maxRedirects: 3 })
    if (!r.ok()) return null
    const len = +(r.headers()['content-length'] || 0)
    if (len > cap) return null
    // a page where a picture should be (a missing file, a url(#id) that meant an element) is not an asset
    if (/text\/html/.test(r.headers()['content-type'] || '')) return null
    const buf = await r.body()
    return buf.length > cap ? null : { buf, type: (r.headers()['content-type'] || typeOfExt(url)).split(';')[0].trim() }
  } catch { return null }
}
const typeOfExt = (u) => ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml', gif: 'image/gif', ico: 'image/x-icon', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', json: 'application/json', lottie: 'application/zip' })[extname(String(u).split('?')[0]).slice(1).toLowerCase()] || 'application/octet-stream'

/** a few at a time, a pause between: no hammering */
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); await sleep(60) } }))
  return out
}

/** colours named in an SVG's own fills and strokes */
function svgColours(markup) {
  const cols = {}
  for (const m of markup.matchAll(/(?:fill|stroke)="(#[0-9a-f]{3,8}|rgba?\([^)]+\))"/gi)) cols[m[1]] = (cols[m[1]] || 0) + 1
  return Object.entries(cols).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => toHex(c)).filter(Boolean)
}
const toHex = (c) => { if (/^#/.test(c)) return c.length === 4 ? '#' + [...c.slice(1)].map((x) => x + x).join('') : c.slice(0, 7); const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return ''; const p = m[1].split(/[\s,/]+/).map(Number); if (p.length > 3 && p[3] === 0) return ''; return '#' + p.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('') }

/** an icon set's drawing: line or filled, its stroke at 24px, its caps and joins */
export function iconStyle(icons) {
  if (!icons.length) return null
  let line = 0, filled = 0
  const sws = [], caps = {}, joins = {}
  for (const ic of icons) {
    const m = ic.markup || ''
    const vb = (m.match(/viewBox="[\d.\s-]+?\s([\d.]+)\s([\d.]+)"/) || [])
    const size = Math.max(+vb[1] || 24, +vb[2] || 24)
    const strokes = [...m.matchAll(/stroke="(?!none)([^"]+)"/g)].length, fills = [...m.matchAll(/fill="(?!none|transparent|rgba\(0, 0, 0, 0\))([^"]+)"/g)].length
    const isLine = strokes > 0 && strokes >= fills - 1 && /fill="none"/.test(m)
    if (isLine) line++; else filled++
    const sw = parseFloat((m.match(/stroke-width="([\d.]+)/) || [])[1])
    if (isLine && sw) sws.push((sw * 24) / size)
    const cap = (m.match(/stroke-linecap="(\w+)"/) || [])[1]; if (isLine && cap) caps[cap] = (caps[cap] || 0) + 1
    const join = (m.match(/stroke-linejoin="(\w+)"/) || [])[1]; if (isLine && join) joins[join] = (joins[join] || 0) + 1
  }
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0]
  sws.sort((a, b) => a - b)
  const sw = sws.length ? Math.round(sws[sws.length >> 1] * 4) / 4 : 0
  const kind = line >= filled ? 'line' : 'filled'
  const cap = top(caps), join = top(joins)
  return { n: icons.length, kind, stroke: kind === 'line' ? sw : 0, cap: cap || '', join: join || '',
    text: `${icons.length} ${kind} icons${kind === 'line' && sw ? `, ${sw}px stroke at 24px` : ''}${cap && kind === 'line' ? `, ${cap === 'round' ? 'rounded' : cap} caps` : ''}${join && kind === 'line' && join !== cap ? `, ${join} joins` : ''}` }
}

/**
 * Node: fetch the candidates ASSETS found, read each picture, give each a role, rank, keep the best within the budget and
 * write them to dir. Returns the manifest entries (paths relative to dir) and the icon style.
 */
export async function saveAssets(browser, ctx, found, outline, dir, log = () => {}, budget = 25 * 1024 * 1024) {
  if (!found) return null
  mkdirSync(dir, { recursive: true })
  const referer = found.page
  const sections = outline?.sections || []
  const sectionAt = (y) => { const i = sections.findIndex((s) => y >= s.y - 2 && y < s.y + s.h); return i < 0 ? null : i + 1 }
  // a small mark much wider than tall is a name set as a logo (a customer, a partner), never a glyph
  const wide = (a) => a.w > a.h * 1.4 && a.h <= 64 && a.h >= 10 && a.w >= 24 && a.w <= 240
  const placeOf = (c) => ({ logo: 'in the top bar, linking home', 'logo wall': 'in a logo wall', nav: 'in the top bar', button: 'on a button', list: 'in a list' })[c] || 'in the ' + c
  const where = (a) => { const s = sectionAt(a.y + Math.min(a.h, 400) / 2); return { section: s, comp: a.comp || (s === 1 ? 'hero' : '') } }
  const out = [], hashes = new Set()
  let total = 0
  const keep = (buf, name, entry, again = false) => {
    const h = createHash('sha1').update(buf).digest('hex').slice(0, 8)
    if (hashes.has(h) && !again) return null
    if (total + buf.length > budget) return null
    hashes.add(h); total += buf.length
    const file = `${name}-${h}${entry.ext ? '.' + entry.ext : ''}`
    writeFileSync(join(dir, file), buf)
    const e = { file, ...entry, bytes: buf.length }
    delete e.ext
    out.push(e)
    return e
  }
  // pictures: the big, early and visible first; trackers, pixels and tiny pictures out
  const imgs = found.imgs.filter((a) => !TRACKERS.test(a.url) && !(a.nw && a.nw <= 2) && (a.hidden ? (a.nw || 0) >= 160 : a.w * a.h >= 24 * 24))
  const byUrl = new Map()
  for (const a of imgs) { const k = a.url.split('#')[0]; const p = byUrl.get(k); if (!p || (!a.hidden && a.w * a.h > p.w * p.h)) byUrl.set(k, a) }
  const score = (a) => (a.hidden ? 160 * 160 : Math.min(a.w, found.vw) * a.h) * (a.y < 900 ? 2.2 : a.y < 2700 ? 1.4 : 1) * (a.comp === 'logo' ? 4 : a.comp === 'card' ? 1.3 : 1) * (DEVICE.test(a.url + ' ' + a.alt) ? 1.6 : 1)
  const cands = [...byUrl.values()].sort((a, b) => score(b) - score(a)).slice(0, 70)
  const actx = await browser.newContext()
  const rp = await actx.newPage()
  const { PICTURE_PIXELS } = await import('./outline.js')
  try {
    // Apple serves a 2x file beside each 1x one ("_large.png" → "_large_2x.png"): the larger is tried first
    const got = await pool(cands, 4, async (a) => {
      const two = a.url.replace(/(_(?:small|medium|large|xlarge|[a-z]+))\.(png|jpe?g|webp)(\?|$)/i, '$1_2x.$2$3')
      const r = (two !== a.url && !/_2x\./.test(a.url) && (await fetchOne(ctx, two, referer, 10e6))) || (await fetchOne(ctx, a.url, referer, 10e6))
      return r && { a, ...r }
    })
    let rasters = 0
    for (const g of got) {
      if (!g || !/^image\//.test(g.type)) continue
      const { a, buf, type } = g
      if (rasters >= 40 && a.comp !== 'logo') continue
      const ext = EXT[type] || extname(baseOf(a.url)).slice(1) || 'img'
      const w0 = where(a)
      if (type === 'image/svg+xml') {
        const markup = buf.toString('utf8')
        if (!/<svg/i.test(markup)) continue
        const role = a.comp === 'logo' || a.comp === 'logo wall' || wide(a) ? 'logo' : a.w <= 64 && a.h <= 64 ? 'icon' : a.repeat ? 'pattern' : 'shape'
        keep(buf, `${role}-${slug(a.alt || baseOf(a.url)) || 'svg'}`, { ext: 'svg', role, w: a.w, h: a.h, colours: svgColours(markup), alpha: true, ...w0, src: a.url, desc: `${role}${a.comp ? ' ' + placeOf(a.comp) : ''}` })
        continue
      }
      const pic = await rp.evaluate(READ_PICTURE, `data:${type};base64,${buf.toString('base64')}`).catch(() => null)
      if (!pic || pic.w <= 2 || pic.h <= 2) continue
      const look = await rp.evaluate(PICTURE_PIXELS, pic.png).catch(() => null)
      const cut = pic.alpha >= 0.08 && pic.edgeAlpha >= 0.6
      const small = (a.hidden ? Math.min(pic.w, pic.h) / 2 : Math.max(a.w, a.h)) <= 64
      // a product shot: a cutout, or an object on a plain ground that the alt or file name calls a product
      const onPlain = pic.plain && pic.plain.fill >= 0.08 && pic.plain.fill <= 0.85
      const role = a.comp === 'logo' || a.comp === 'logo wall' ? 'logo' : small ? 'icon'
        : (cut && (Math.max(a.w, a.h) >= 140 || a.hidden || DEVICE.test(a.url + ' ' + a.alt))) || ((onPlain || pic.studio) && DEVICE.test(a.url + ' ' + a.alt)) ? 'product render'
        : a.repeat || look?.material === 'a texture' ? 'texture' : look?.material === 'a photo' ? 'photo' : cut ? 'shape' : 'illustration'
      const colours = (look?.hex || []).slice(0, 3), names = look?.names || []
      const e = keep(buf, `${role.replace(' ', '-')}-${slug(a.alt || baseOf(a.url)) || 'img'}`, {
        ext, role, w: pic.w, h: pic.h, shown: a.hidden ? null : [a.w, a.h], at: a.hidden ? null : [a.x, a.y], colours, alpha: pic.alpha >= 0.02, ...w0, src: a.url,
        ...(onPlain && !cut ? { ground: pic.plain.c } : {}),
        desc: `${role}${cut ? ', a cutout on clear ground' : onPlain ? `, on a plain ${named(pic.plain.c)} ground` : pic.studio && role === 'product render' ? ', on a studio ground' : ''}${names.length ? ', ' + names.slice(0, 3).join(', ') : ''}${a.comp && a.comp !== 'hero' ? ' ' + placeOf(a.comp) : w0.section ? ` in section ${w0.section}` : ''}${a.hidden ? ', hidden until picked' : ''}`,
      })
      if (e && role !== 'logo' && role !== 'icon') rasters++
    }
    // logos painted through a CSS mask (a logo wall of grey marks), icons too
    const maskGot = await pool(found.masks.filter((m) => !TRACKERS.test(m.url)).slice(0, 40), 4, async (m) => { const r = await fetchOne(ctx, m.url, referer, 2e6); return r && { m, ...r } })
    for (const g of maskGot) {
      if (!g) continue
      const { m, buf, type } = g
      const svg = type === 'image/svg+xml' || /<svg/i.test(buf.slice(0, 300).toString('utf8'))
      const role = m.comp === 'logo' || m.comp === 'logo wall' || wide(m) ? 'logo' : m.w <= 48 && m.h <= 48 ? 'icon' : 'shape'
      keep(buf, `${role}-${slug(baseOf(m.url)) || 'mask'}`, { ext: svg ? 'svg' : EXT[type] || 'png', role, w: m.w, h: m.h, colours: [toHex(m.color)].filter(Boolean), alpha: true, ...where(m), src: m.url, mask: true, desc: `${role} drawn as a mask in ${named(toHex(m.color)) || 'one colour'}${m.opacity < 0.95 ? ` at ${Math.round(m.opacity * 100)}%` : ''}${m.comp ? ' ' + placeOf(m.comp) : ''}` })
    }
    // inline SVG: the logo, icons, shapes, patterns and illustrations, deduped by their markup
    const icons = []
    const sprite = new Map()
    for (const s of found.sprites.slice(0, 120)) {
      if (!sprite.has(s.url)) sprite.set(s.url, (await fetchOne(ctx, s.url, referer, 3e6))?.buf?.toString('utf8') || '')
      const txt = sprite.get(s.url), sym = s.id && txt.match(new RegExp(`<symbol[^>]*id="${s.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>([\\s\\S]*?)</symbol>`))
      if (!sym) continue
      const vb = (sym[0].match(/viewBox="([^"]+)"/) || [, `0 0 ${s.w} ${s.h}`])[1]
      found.svgs.push({ kind: 'sprite', x: s.x, y: s.y, w: s.w, h: s.h, comp: s.comp, label: s.id, paths: (sym[1].match(/<(path|circle|rect|line|poly)/g) || []).length,
        markup: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${s.w}" height="${s.h}" fill="${s.fill === 'none' ? 'none' : toHex(s.fill) || 'currentColor'}" stroke="${s.stroke === 'none' ? 'none' : toHex(s.stroke) || 'none'}" stroke-width="${parseFloat(s.sw) || 1}" stroke-linecap="${s.cap || 'butt'}" style="color:${s.color}">${sym[1]}</svg>` })
    }
    const seen = new Set()
    let shapes = 0
    for (const s of found.svgs) {
      // an svg that draws nothing (a box its CSS paints, an empty frame) is not an asset
      if (!/<(path|circle|rect|line|polyline|polygon|ellipse|text|image)\b/.test(s.markup)) continue
      const norm = s.markup.replace(/\s(width|height)="[^"]*"/g, '').replace(/style="[^"]*"/g, '')
      if (seen.has(norm)) continue
      seen.add(norm)
      const tiny = s.w <= 48 && s.h <= 48
      // a small mark in two or more vivid colours is a brand's logo (an app, a partner), not a glyph
      const vivid = new Set(svgColours(s.markup).map((h) => parse(h)).filter((c) => c && chroma(c) > 0.08).map((c) => hueName(c))).size
      const role = s.comp === 'logo' ? 'logo' : s.comp === 'logo wall' && s.w >= 16 ? 'logo' : s.pattern ? 'pattern' : wide(s) || (tiny && vivid >= 2) ? 'logo' : tiny ? 'icon' : (s.paths || 0) >= 40 || s.text ? 'illustration' : 'shape'
      if (role === 'icon' && icons.length >= 80) continue
      if ((role === 'shape' || role === 'illustration' || role === 'pattern') && ++shapes > 30) continue
      const e = keep(Buffer.from(s.markup), `${role}-${slug(s.label) || 'svg'}`, { ext: 'svg', role, w: s.w, h: s.h, colours: svgColours(s.markup), alpha: true, ...where(s), desc: `${role}${s.kind === 'clip' ? ' (a clip-path)' : ''}${s.comp && s.comp !== 'hero' ? ' ' + placeOf(s.comp) : ''}${s.label ? `, "${s.label.slice(0, 30)}"` : ''}` })
      if (e && role === 'icon') icons.push({ ...e, markup: s.markup })
    }
    // faces declared in sheets the page could not read (another origin): read here
    for (const href of found.foreign || []) {
      const css = (await fetchOne(ctx, href, referer, 3e6))?.buf?.toString('utf8') || ''
      for (const m of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
        const b = m[1], fam = (b.match(/font-family:\s*["']?([^;"']+)/) || [])[1]?.trim()
        if (!fam) continue
        const urls = [...b.matchAll(/url\(["']?([^"')]+)["']?\)\s*(?:format\(["']?([\w-]+)["']?\))?/g)].map((x) => { try { return { u: new URL(x[1], href).href, f: x[2] || '' } } catch { return null } }).filter(Boolean)
        const pick = urls.find((x) => /woff2/.test(x.f + x.u)) || urls.find((x) => /woff/.test(x.f + x.u)) || urls[0]
        if (!pick) continue
        const raw = ((b.match(/font-weight:\s*([^;]+)/) || [])[1] || '400').trim().replace('normal', '400').replace('bold', '700'), [lo, hi = lo] = raw.split(/\s+/).map(Number)
        const style = ((b.match(/font-style:\s*([^;]+)/) || [])[1] || 'normal').trim()
        const used = (found.usedW || []).some((k) => { const [f, w, st] = k.split('|'); return f === fam && +w >= lo && +w <= hi && st === style })
        found.fonts.push({ family: fam, weight: raw, style, url: pick.u, used })
      }
    }
    // the faces the page sets text in, one file each (a cap of 10); Google's open faces the board loads already
    const faces = found.fonts.filter((f) => f.used && !/fonts\.(gstatic|googleapis)\.com/.test(f.url) && !/icons?\b|symbols/i.test(f.family))
    const fkeys = new Set()
    for (const f of faces) {
      const k = `${f.family}|${f.weight}|${f.style}`
      if (fkeys.has(k) || fkeys.size >= 10) continue
      fkeys.add(k)
      const r = await fetchOne(ctx, f.url, referer, 1.5e6)
      if (!r) continue
      const ext = extname(f.url.split('?')[0]).slice(1).toLowerCase() || 'woff2'
      keep(r.buf, `font-${slug(f.family)}-${slug(f.weight)}${f.style !== 'normal' ? '-' + slug(f.style) : ''}`, { ext, role: 'font', family: f.family, weight: f.weight, style: f.style, src: f.url, desc: `${f.family} ${f.weight}${f.style !== 'normal' ? ' ' + f.style : ''}, the site's own file` })
    }
    // Lottie animations, when small; the favicon and the share picture
    for (const l of found.lottie.slice(0, 4)) {
      const r = await fetchOne(ctx, l.url, referer, 1.5e6)
      if (r && (/\.lottie/.test(l.url) || /"layers"/.test(r.buf.slice(0, 200000).toString('utf8')))) keep(r.buf, `lottie-${slug(baseOf(l.url))}`, { ext: /\.lottie/.test(l.url) ? 'lottie' : 'json', role: 'animation', w: l.w, h: l.h, ...where(l), src: l.url, desc: 'a Lottie animation' })
    }
    for (const [u, role] of [[found.favicon, 'favicon'], [found.og, 'share image']]) {
      if (!u) continue
      const r = await fetchOne(ctx, u, referer, 3e6)
      if (r && /^image\//.test(r.type)) keep(r.buf, role.replace(' ', '-'), { ext: EXT[r.type] || 'png', role, src: u, desc: role === 'favicon' ? "the site's favicon" : 'the picture shown when the page is shared' }, true)
    }
    const style = iconStyle(icons)
    log(`assets: ${out.length} files, ${(total / 1048576).toFixed(1)} MB`)
    return { dir, total, icons: style, assets: out }
  } finally { await actx.close().catch(() => {}) }
}

/** the run's manifest from every ref's list: assets.json beside taste.json */
export function manifestOf(caps) {
  const list = caps.filter((c) => c.assets?.assets?.length)
  if (!list.length) return null
  return {
    note: "The sites' own files, saved for your reference: use them in mockups and prototypes, swap them for your own before anything ships.",
    refs: list.map((c) => c.ref),
    icons: list[0].assets.icons,
    assets: list.flatMap((c) => c.assets.assets.map((a) => ({ ...a, ref: c.slug }))),
  }
}

/** the key files for taste.md and SKILL.md: a line each, the icon style, and how to use them */
export function assetLines(m, max = 10) {
  if (!m?.assets?.length) return []
  const pick = (role, n) => m.assets.filter((a) => a.role === role).slice(0, n)
  const logo = m.assets.filter((a) => a.role === 'logo' && a.comp === 'logo').sort((a, b) => (b.w || 0) * (b.h || 0) - (a.w || 0) * (a.h || 0))[0]
  const key = [...(logo ? [logo] : pick('logo', 1)), ...pick('product render', 4), ...pick('photo', 3), ...pick('texture', 1), ...pick('pattern', 1), ...pick('shape', 2), ...pick('illustration', 1)].slice(0, max)
  const fonts = m.assets.filter((a) => a.role === 'font')
  const lines = key.map((a) => `- \`assets/${a.file}\`: ${a.desc}${a.w ? `, ${a.w}×${a.h}` : ''}`)
  if (fonts.length) lines.push(`- Faces: ${[...new Set(fonts.map((f) => f.family))].join(', ')} (${fonts.length} file${fonts.length > 1 ? 's' : ''}, \`assets/font-*\`)`)
  if (m.icons) lines.push(`- Icons: ${m.icons.text} (\`assets/icon-*.svg\`)`)
  return lines
}
