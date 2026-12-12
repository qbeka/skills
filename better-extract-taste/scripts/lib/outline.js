// The page's composition, section by section, and the top bar's: what a screenshot shows at a glance and a token list cannot say
// (a centred hero on a tinted band, a field with its action inside, picture cards with numbers on them, a logo wall in hairline cells).
// OUTLINE runs in the page; outlineLines turns its record into short lines named with the palette's roles.
import { parse, dist, hex } from './color.js'

/** In the page: the top bar and the first sections, measured. Self-contained (it is serialised into the page). */
export function OUTLINE() {
  const __c = document.createElement('canvas'); __c.width = __c.height = 1; const __x = __c.getContext('2d', { willReadFrequently: true }); const __m = new Map()
  const rgb = (v) => { if (!v || v === 'none' || v === 'transparent') return v; if (/^rgba?\(/.test(v) && !/[a-z]+\(.*[a-z]+\(/.test(v)) return v; if (__m.has(v)) return __m.get(v); __x.clearRect(0, 0, 1, 1); __x.fillStyle = '#000'; __x.fillStyle = v; __x.fillRect(0, 0, 1, 1); const d = __x.getImageData(0, 0, 1, 1).data; const o = d[3] === 255 ? 'rgb(' + d[0] + ', ' + d[1] + ', ' + d[2] + ')' : d[3] === 0 ? 'rgba(0, 0, 0, 0)' : 'rgba(' + d[0] + ', ' + d[1] + ', ' + d[2] + ', ' + +(d[3] / 255).toFixed(2) + ')'; __m.set(v, o); return o }
  const P = (s) => { const m = String(rgb(s) || '').match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat); return [v[0], v[1], v[2], v[3] ?? 1] }
  const css = (c) => (c ? (c[3] >= 0.995 ? 'rgb(' + c.slice(0, 3).map(Math.round).join(', ') + ')' : 'rgba(' + c.slice(0, 3).map(Math.round).join(', ') + ', ' + +c[3].toFixed(2) + ')') : '')
  const vw = innerWidth, vh = innerHeight
  const seen = (el) => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05 }
  const R = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height } }
  const opaque = (c) => c && c[3] > 0.6
  const own = (el) => { let s = ''; for (const n of el.childNodes) if (n.nodeType === 3) s += n.textContent; return s.replace(/\s+/g, ' ').trim() }
  const mono = (cs) => /mono|code|courier|menlo|consolas/i.test(cs.fontFamily)
  const radius = (cs) => { const v = parseFloat(cs.borderTopLeftRadius) || 0; return v > 900 ? 999 : Math.round(v) }
  // a line on any side (a cell in a hairline grid draws only its right and bottom edges)
  const border = (cs) => { for (const k of ['Top', 'Right', 'Bottom', 'Left']) { const w = parseFloat(cs['border' + k + 'Width']), c = P(cs['border' + k + 'Color']); if (w > 0 && cs['border' + k + 'Style'] !== 'none' && c && c[3] > 0.05) return Math.round(w * 10) / 10 + 'px ' + css(c) } return '' }
  const media = (el) => /^(IMG|VIDEO|CANVAS|PICTURE)$/.test(el.tagName) || (el.tagName === 'svg' && el.getBoundingClientRect().width >= 120) || /url\(/.test(getComputedStyle(el).backgroundImage)

  /* ---- the top bar ---- */
  let nav = null
  const bar = [...document.querySelectorAll('header, [role=banner], nav, body > *, body > * > *')].find((e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return (/fixed|sticky/.test(c.position) || e.tagName === 'HEADER') && r.top <= 140 && r.top > -10 && r.width >= vw * 0.9 && r.height >= 32 && r.height <= 140 && seen(e) })
  if (bar) {
    const br = bar.getBoundingClientRect()
    const items = [...bar.querySelectorAll('a[href], button, [role=button], input')].filter((a) => { const q = a.getBoundingClientRect(); return q.width > 4 && q.height > 4 && q.top >= br.top - 2 && q.bottom <= br.bottom + 2 && seen(a) && !a.closest('[hidden], [aria-hidden=true]') })
    // a control nested in another one counts once
    const top = items.filter((a) => !items.some((b) => b !== a && b.contains(a)))
    const kind = (a) => { const cs = getComputedStyle(a), bg = P(cs.backgroundColor), txt = (a.textContent || '').trim(); if (a.tagName === 'INPUT') return 'field'; if (opaque(bg) || cs.backgroundImage.includes('gradient')) return 'filled'; if (border(cs)) return 'outlined'; return txt ? 'link' : 'icon' }
    const logo = top.filter((a) => kind(a) !== 'filled' && a.querySelector('svg, img') && (a.textContent || '').trim().length <= 12).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)[0] || null
    const lr = logo ? logo.getBoundingClientRect() : null
    const rest = top.filter((a) => a !== logo)
    const side = (a) => { const q = a.getBoundingClientRect(), cx = q.left + q.width / 2; return cx < br.left + br.width * 0.42 ? 'left' : cx > br.left + br.width * 0.62 ? 'right' : 'centre' }
    const menu = (a) => a.hasAttribute('aria-haspopup') || a.hasAttribute('aria-expanded') || (!!a.querySelector('svg') && !!(a.textContent || '').trim() && a.querySelector('svg').getBoundingClientRect().width <= 16)
    const ent = rest.map((a) => { const cs = getComputedStyle(a), q = a.getBoundingClientRect(); return { k: kind(a), side: side(a), x: Math.round(q.left), w: Math.round(q.width), menu: menu(a), bg: css(P(cs.backgroundColor)), color: css(P(cs.color)), border: border(cs), h: Math.round(q.height), r: radius(cs), text: (a.textContent || '').trim().slice(0, 1) ? 1 : 0 } })
    const c = getComputedStyle(bar)
    nav = { h: Math.round(br.height), pos: c.position, bg: css(P(c.backgroundColor)), blur: c.backdropFilter && c.backdropFilter !== 'none' ? c.backdropFilter : '', line: parseFloat(c.borderBottomWidth) > 0 ? border({ borderBottomWidth: c.borderBottomWidth, borderBottomStyle: c.borderBottomStyle, borderBottomColor: c.borderBottomColor }) : '', logoX: lr ? Math.round(lr.left + lr.width) : null, logo: lr ? (lr.left + lr.width / 2 < br.left + br.width * 0.42 ? 'left' : lr.left + lr.width / 2 > br.left + br.width * 0.62 ? 'right' : 'centre') : '', items: ent, inset: br.width < vw - 24 ? Math.round(br.width) : 0, radius: radius(c) }
  }

  /* ---- sections ---- */
  let root = document.querySelector('main') || document.body
  for (let k = 0; k < 6; k++) { const kids = [...root.children].filter((c) => c.getBoundingClientRect().height >= 120 && seen(c)); if (kids.length === 1) root = kids[0]; else break }
  const tall = (c) => { const r = c.getBoundingClientRect(); return r.height >= 120 && r.width >= vw * 0.6 && seen(c) && !/fixed/.test(getComputedStyle(c).position) }
  let secs = [...root.children].filter(tall)
  for (let k = 0; k < 3; k++) secs = secs.flatMap((c) => { const kids = [...c.children].filter(tall); return c.getBoundingClientRect().height > vh * 2.2 && kids.length >= 2 ? kids : [c] })
  if (bar) secs = secs.filter((s) => !s.contains(bar) || s.getBoundingClientRect().height > 200)
  secs = secs.filter((s) => R(s).y < document.documentElement.scrollHeight).slice(0, 9)

  const behind = (el) => { for (let a = el; a; a = a.parentElement) { const cs = getComputedStyle(a); if (/url\(|gradient/.test(cs.backgroundImage)) return { kind: /url\(/.test(cs.backgroundImage) ? 'picture' : 'gradient', c: css(P(cs.backgroundColor)) }; const b = P(cs.backgroundColor); if (opaque(b)) return { kind: 'colour', c: css(b) } } return { kind: 'colour', c: 'rgb(255, 255, 255)' } }
  const out = []
  for (const s of secs) {
    const sr = R(s)
    if (sr.h < 120) continue
    const all = [...s.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }).slice(0, 2500)
    // what paints it: its own fill, a panel inside covering most of it (inset or full width), or the page behind
    let paint = behind(s), inset = 0, pr = sr
    const scs = getComputedStyle(s)
    if (!opaque(P(scs.backgroundColor)) && !/url\(|gradient/.test(scs.backgroundImage)) {
      const panel = all.find((e) => { const r = R(e), cs = getComputedStyle(e); return r.w * r.h >= sr.w * sr.h * 0.55 && (opaque(P(cs.backgroundColor)) || /url\(|gradient/.test(cs.backgroundImage)) && !media(e) })
      if (panel) { paint = behind(panel); pr = R(panel); inset = pr.w < vw - 24 ? Math.round(pr.w) : 0 }
    }
    const pcs = pr === sr ? scs : null
    // text: the heading is the biggest type; the label sits just above it, the line under it
    const texts = all.filter((e) => own(e).length >= 2 && seen(e)).map((e) => { const cs = getComputedStyle(e); return { e, cs, fs: parseFloat(cs.fontSize), r: R(e) } })
    // (a heading element wins over bigger figures inside cards: "$1M+" on a picture card is not the section's headline)
    const picR = all.filter((e) => /^(IMG|VIDEO|CANVAS|PICTURE)$/.test(e.tagName)).map(R).filter((r) => r.w >= 120 && r.h >= 80 && r.w < sr.w * 0.8)
    const onPic = (t) => picR.some((m) => t.r.x >= m.x - 2 && t.r.y >= m.y - 2 && t.r.x + t.r.w <= m.x + m.w + 2 && t.r.y + t.r.h <= m.y + m.h + 2)
    const early0 = texts.filter((t) => t.r.y < sr.y + Math.min(sr.h, vh * 1.2))
    const early = early0.filter((t) => !onPic(t)).length ? early0.filter((t) => !onPic(t)) : early0
    const tagged = early.filter((t) => t.e.closest('h1, h2, h3') && !t.e.closest('a[href]'))
    const head = (tagged.length ? tagged : early).sort((a, b) => b.fs - a.fs || a.r.y - b.r.y)[0]
    let H = null, label = null, sub = null
    if (head && head.fs >= 20) {
      const hb = head.e.closest('h1, h2, h3, h4, p, div') || head.e
      const hr = R(hb)
      // where the words sit, not the block (a heading block fills its container whichever way it is set)
      const rg = document.createRange(); rg.selectNodeContents(hb); const tb = rg.getBoundingClientRect()
      const tx = tb.width ? { x: tb.left + scrollX, w: tb.width } : { x: hr.x, w: hr.w }
      const cx = tx.x + tx.w / 2
      const ta = getComputedStyle(hb).textAlign
      const align = ta === 'center' || (Math.abs(cx - (sr.x + sr.w / 2)) < vw * 0.025 && tx.w < sr.w * 0.75) ? 'centre' : cx > sr.x + sr.w * 0.6 && ta !== 'left' && ta !== 'start' ? 'right' : 'left'
      // two-tone: a second colour inside the same heading (a statement, then a quieter clause)
      const cc = new Map(); let tot = 0
      for (const e of [hb, ...hb.querySelectorAll('*')]) { const n = own(e).length; if (!n || !seen(e)) continue; const k = css(P(getComputedStyle(e).color)); cc.set(k, (cc.get(k) || 0) + n); tot += n }
      const cols = [...cc].filter(([, n]) => n >= tot * 0.2).sort((a, b) => b[1] - a[1]).map(([k]) => k)
      H = { fs: Math.round(head.fs), w: +head.cs.fontWeight, upper: head.cs.textTransform === 'uppercase', align, color: css(P(head.cs.color)), tone2: cols.length > 1 ? cols.find((c) => c !== css(P(head.cs.color))) : '', words: (hb.textContent || '').trim().split(/\s+/).length }
      const above = texts.filter((t) => t.e !== head.e && !hb.contains(t.e) && t.r.y + t.r.h <= hr.y + 2 && hr.y - (t.r.y + t.r.h) < 64 && t.fs < head.fs * 0.6).sort((a, b) => b.r.y - a.r.y)[0]
      if (above) { const chip = [above.e.parentElement, ...above.e.parentElement.querySelectorAll('*')].some((e) => e !== above.e && own(e) && opaque(P(getComputedStyle(e).backgroundColor)) && R(e).h < 40); label = { fs: Math.round(above.fs), upper: above.cs.textTransform === 'uppercase' || own(above.e) === own(above.e).toUpperCase(), mono: mono(above.cs), ls: above.cs.letterSpacing, color: css(P(above.cs.color)), chip } }
      const below = texts.filter((t) => !hb.contains(t.e) && !t.e.closest('form, button, a, label') && R(t.e.closest('p, div') || t.e).w >= 200 && t.r.y >= hr.y + hr.h - 2 && t.r.y - (hr.y + hr.h) < 80 && t.fs >= 13 && t.fs < head.fs * 0.7).sort((a, b) => a.r.y - b.r.y)[0]
      if (below) sub = { fs: Math.round(below.fs), color: css(P(below.cs.color)), w: Math.round(R(below.e.closest('p, div') || below.e).w) }
    }
    // actions: controls that look like buttons, and fields; a field and a button inside one box is one form
    const ctl = all.filter((e) => /^(A|BUTTON|INPUT)$/.test(e.tagName) && seen(e)).map((e) => { const cs = getComputedStyle(e), r = R(e); return { e, cs, r } }).filter((c) => c.r.h >= 28 && c.r.h <= 72 && c.r.w >= 40 && c.r.w < vw * 0.5)
    const btn = ctl.filter((c) => c.e.tagName === 'INPUT' ? !/hidden|checkbox|radio|submit/.test(c.e.type) : opaque(P(c.cs.backgroundColor)) || border(c.cs))
    const acts = btn.slice(0, 6).map((c) => ({ k: c.e.tagName === 'INPUT' ? 'field' : opaque(P(c.cs.backgroundColor)) ? 'filled' : 'outlined', bg: css(P(c.cs.backgroundColor)), h: Math.round(c.r.h), r: radius(c.cs), y: c.r.y }))
    let form = null
    const field = btn.find((c) => c.e.tagName === 'INPUT')
    if (field) { const b = btn.find((c) => c.e.tagName !== 'INPUT' && Math.abs(c.r.y + c.r.h / 2 - (field.r.y + field.r.h / 2)) < 12); if (b) { let box = field.e.parentElement; for (let k = 0; k < 4 && box && !box.contains(b.e); k++) box = box.parentElement; const bc = box && getComputedStyle(box), br = box && R(box); const boxed = !!(box && br.h < 100 && (border(bc) || opaque(P(bc.backgroundColor)) || border(field.cs))); form = { inside: boxed, h: Math.round(boxed ? br.h : field.r.h), r: radius(boxed && (border(bc) || opaque(P(bc.backgroundColor))) ? bc : field.cs), border: boxed ? border(bc) || border(field.cs) : border(field.cs), bg: css(P((boxed ? bc : field.cs).backgroundColor)) } } }
    // pictures: photos and drawn scenes; edge to edge when one spans the screen
    const pics = all.filter((e) => media(e) && seen(e)).map((e) => ({ e, r: R(e) })).filter((p) => p.r.w >= 120 && p.r.h >= 80)
    const top = pics.filter((p) => !pics.some((q) => q !== p && q.e.contains(p.e)))
    const picArea = top.reduce((a, p) => a + Math.min(p.r.w, vw) * p.r.h, 0) / (sr.w * sr.h)
    // logos: five or more small pictures of a similar height in rows
    const small = all.filter((e) => (/^(IMG|svg)$/.test(e.tagName)) && seen(e) && !e.parentElement.closest('svg')).map((e) => ({ e, r: R(e) })).filter((p) => p.r.h >= 12 && p.r.h <= 72 && p.r.w >= 40 && p.r.w <= 260 && !p.e.closest('nav, header'))
    let logos = null
    if (small.length >= 5) {
      const hs = small.map((p) => p.r.h).sort((a, b) => a - b), mh = hs[hs.length >> 1]
      const like = small.filter((p) => Math.abs(p.r.h - mh) < mh * 0.6)
      if (like.length >= 5) {
        const cell = (p) => { let a = p.e.parentElement; for (let k = 0; k < 4 && a && a !== s; k++, a = a.parentElement) { const cs = getComputedStyle(a), r = R(a); if (r.w > p.r.w * 1.4 && r.w < vw * 0.4 && (border(cs) || opaque(P(cs.backgroundColor)))) return { border: border(cs), bg: css(P(cs.backgroundColor)), r: radius(cs) } } return null }
        const c0 = cell(like[0]), cs0 = getComputedStyle(like[0].e)
        const rows = new Set(like.map((p) => Math.round(p.r.y / 40))).size
        logos = { n: like.length, rows, cell: c0, grey: /grayscale/.test(cs0.filter) || +cs0.opacity < 0.9 }
      }
    }
    // repeated boxes: three or more siblings of one size side by side (cards, tiles, picture cards)
    let items = null, cells = null
    for (const p of all) {
      if (p.children.length < 3) continue
      const kids = [...p.children].filter((k) => { const r = R(k); return r.w >= 140 && r.h >= 90 && seen(k) })
      if (kids.length < 3) continue
      const w0 = R(kids[0]).w, same = kids.filter((k) => Math.abs(R(k).w - w0) < w0 * 0.12)
      if (same.length < 3) continue
      // boxes side by side: stacked full-width blocks are the section's own rows, not cards
      if (same.filter((k) => Math.abs(R(k).y - R(same[0]).y) < 8).length < 2) continue
      const area = same.reduce((a, k) => a + R(k).w * R(k).h, 0)
      const k0 = same[0], kc = getComputedStyle(k0), kr = R(k0)
      const row = same.filter((k) => Math.abs(R(k).y - kr.y) < 8).length
      // what the box is made of: its own fill and line, or its first child's when it is only a link wrapper
      const face = (opaque(P(kc.backgroundColor)) || border(kc) || radius(kc)) ? kc : (k0.firstElementChild && R(k0.firstElementChild).w >= kr.w * 0.95 ? getComputedStyle(k0.firstElementChild) : kc)
      const pic = [...k0.querySelectorAll('img, video, picture, canvas')].some((m) => { const r = R(m); return r.w * r.h >= kr.w * kr.h * 0.5 })
      const over = pic && [...k0.querySelectorAll('*')].some((e) => own(e) && parseFloat(getComputedStyle(e).fontSize) >= 14 && (() => { const m = [...k0.querySelectorAll('img, video, picture, canvas')].map(R).find((r) => r.w * r.h >= kr.w * kr.h * 0.5); const t = R(e); return m && t.y >= m.y && t.y + t.h <= m.y + m.h + 2 })())
      const big = [...k0.querySelectorAll('*')].filter((e) => own(e)).map((e) => parseFloat(getComputedStyle(e).fontSize)).sort((a, b) => b - a)[0] || 0
      const gap = same.length > 1 ? Math.round(Math.max(0, R(same[1]).x - (kr.x + kr.w))) : 0
      // logo cells: boxes holding one small picture and no words
      const logoCell = same.every((k) => !(k.textContent || '').trim()) && same.some((k) => [...k.querySelectorAll('img, svg')].some((m) => { const r = R(m); return r.h <= 72 && r.w * r.h < kr.w * kr.h * 0.3 }))
      const op = (() => { const m = same.map((k) => k.querySelector('img, svg')).find(Boolean); return m ? +getComputedStyle(m).opacity : 1 })()
      if (logoCell ? cells && cells.area >= area : items && items.area >= area) continue
      const rec = { area, logo: logoCell, dim: logoCell && op < 0.9 ? op : 0, n: same.length, row, w: Math.round(kr.w), h: Math.round(kr.h), r: radius(face), bg: css(P(face.backgroundColor)), border: border(face), shadow: face.boxShadow !== 'none' && !/^rgba\(0, 0, 0, 0\) 0px 0px 0px 0px$/.test(face.boxShadow), pic, over, big: Math.round(big), gap }
      if (logoCell) cells = rec; else items = rec
    }
    if (items && logos && items.n <= logos.n + 1 && items.h <= 200 && !items.pic) items = null
    if (cells && logos) logos = null
    // split: the heading on one side, a picture or panel on the other
    let split = ''
    if (H && top.length) { const hr = R(head.e.closest('h1, h2, h3, h4, p, div') || head.e), m = top.sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h)[0].r; if (m.w < sr.w * 0.62 && Math.abs(m.y - hr.y) < 400 && (m.x >= hr.x + hr.w - 4 || m.x + m.w <= hr.x + 4)) split = m.x > hr.x ? 'text left, picture right' : 'picture left, text right' }
    out.push({ y: Math.round(sr.y), h: Math.round(sr.h), paint, inset, panelR: pcs ? radius(scs) : radius(getComputedStyle(all.find((e) => R(e) === pr) || s)), H, label, sub, acts, form, pics: top.length, picArea: +Math.min(1, picArea).toFixed(2), bleed: top.some((p) => p.r.w >= vw * 0.95) || (top.length >= 3 && Math.min(...top.map((p) => p.r.x)) <= 2 && Math.max(...top.map((p) => p.r.x + p.r.w)) >= vw - 2), logos, items, cells, split })
  }
  return { vw, nav, sections: out }
}

/* ------------------------------ node side ------------------------------ */

/** a colour by its palette role when it is one ("surface #f4f2f0"), else its hex (with alpha) */
function namer(palette) {
  return (c) => {
    const p = parse(c)
    if (!p) return ''
    if ((p[3] ?? 1) < 0.05) return 'transparent'
    const m = (palette || []).filter((x) => x.rgb && Math.abs((x.a ?? 1) - (p[3] ?? 1)) < 0.08).map((x) => ({ x, d: dist(x.rgb, p) })).sort((a, b) => a.d - b.d)[0]
    const h = (p[3] ?? 1) < 0.995 ? `${hex(p)} at ${Math.round(p[3] * 100)}%` : hex(p)
    return m && m.d < 0.008 ? `${m.x.role} ${h}` : h
  }
}
const rad = (r) => (r === 999 ? 'pill' : r + 'px corners')

/** the top bar in one line */
export function navLine(o, palette) {
  const n = o?.nav
  if (!n) return null
  const nm = namer(palette)
  // clusters by the gaps between them: beside the logo, in the middle, at the right end
  const its = [...n.items].sort((a, b) => a.x - b.x)
  const cl = []
  for (const x of its) { const l = cl.at(-1); if (l && x.x - (l.at(-1).x + l.at(-1).w) < 90) l.push(x); else cl.push([x]) }
  const near = cl.length && n.logoX != null && cl[0][0].x - n.logoX < 160 ? cl.shift() : []
  const right = cl.length ? cl.pop() : []
  const mid = cl.flat()
  const side = (s) => (s === 'left' ? near : s === 'right' ? right : mid)
  const group = (list) => {
    if (!list.length) return ''
    const links = list.filter((x) => x.k === 'link'), menus = links.filter((x) => x.menu).length
    const btns = list.filter((x) => x.k === 'filled' || x.k === 'outlined')
    const icons = list.filter((x) => x.k === 'icon').length
    const parts = []
    if (links.length) parts.push(`${links.length} text link${links.length > 1 ? 's' : ''}${menus ? ` (${links.length === 1 ? 'it opens' : menus === links.length ? 'each opening' : menus + ' opening'} a menu)` : ''}`)
    for (const b of btns) parts.push(b.k === 'filled' ? `a button filled ${nm(b.bg)}` : `an outlined button (${b.border})`)
    if (icons) parts.push(`${icons} icon button${icons > 1 ? 's' : ''}`)
    return parts.join(', ')
  }
  const btn = n.items.find((x) => x.k === 'filled')
  const L = group(side('left')), C = group(side('centre')), Rr = group(side('right'))
  const bg = parse(n.bg)?.[3] < 0.05 ? 'see-through' : nm(n.bg)
  return `${n.h}px ${/fixed|sticky/.test(n.pos) ? n.pos : 'static'} bar, ${bg}${n.blur ? ` with ${n.blur}` : ''}${n.line ? `, ${n.line.replace(/rgba?\([^)]+\)/, (c) => nm(c))} line below` : ''}${n.inset ? `, inset ${n.inset}px with ${rad(n.radius)}` : ''}; logo ${n.logo || 'left'}${L ? `, then ${L} beside it` : ''}${C ? `; ${C} in the middle` : ''}${Rr ? `; on the right ${Rr}` : ''}${btn ? ` (buttons ${btn.h}px, ${rad(btn.r)})` : ''}`
}

/** one line a section: what paints it, how its words sit, its actions, its pictures and its repeated boxes */
export function sectionLines(o, palette, ground) {
  const nm = namer(palette)
  const G = parse(ground)
  const out = []
  for (const [i, s] of (o?.sections || []).entries()) {
    const bits = []
    const p = s.paint
    const bgc = parse(p.c)
    const onGround = p.kind === 'colour' && bgc && G && dist(bgc, G) < 0.02
    const bg = p.kind === 'picture' ? 'a full picture behind it' : p.kind === 'gradient' ? 'a gradient' : onGround ? 'the ground' : nm(p.c)
    const where = `${bg}${s.inset ? `, an inset ${s.inset}px panel with ${rad(s.panelR)}` : !onGround && p.kind === 'colour' ? ', edge to edge' : ''}`
    const words = []
    if (s.label) words.push(`${s.label.fs}px ${s.label.mono ? 'mono ' : ''}${s.label.upper ? 'caps ' : ''}label${s.label.chip ? ' with a chip beside it' : ''}`)
    if (s.H) words.push(`${s.H.fs}px headline (${s.H.w}${s.H.upper ? ', caps' : ''}, ${s.H.words} words)${s.H.tone2 ? `, its second part in ${nm(s.H.tone2)}` : ''}`)
    if (s.sub) words.push(`${s.sub.fs}px line in ${nm(s.sub.color)}, ${s.sub.w}px wide`)
    let acts = ''
    if (s.form) acts = `an email field${s.form.inside ? ' with the button inside one' : ' and a button beside it, a'} ${s.form.h}px box (${rad(s.form.r)}${s.form.border ? ', ' + s.form.border.replace(/rgba?\([^)]+\)/, (c) => nm(c)) + ' line' : ''})`
    else {
      const b = s.acts.filter((a) => a.k !== 'field' && a.y < (s.H ? s.y + s.h : Infinity)).slice(0, 3)
      if (b.length) acts = `${b.length === 1 ? 'one button' : b.length + ' buttons'}: ${b.map((a) => (a.k === 'filled' ? nm(a.bg) : 'outlined')).join(' then ')} (${b[0].h}px, ${rad(b[0].r)})`
    }
    if (acts) words.push(acts)
    const head = `${s.H?.align === 'centre' ? 'centred' : s.H ? 'left-aligned' : 'no headline'}${s.split ? `, ${s.split}` : ''}`
    for (const it of [s.items, s.cells].filter(Boolean)) {
      bits.push(`${it.n} ${it.logo ? `logo cells${it.dim ? ` (logos at ${Math.round(it.dim * 100)}% opacity)` : ''}` : it.pic ? (it.over ? 'picture cards with words over the picture' : 'picture cards') : 'boxes'}${it.row > 1 && it.row < it.n ? `, ${it.row} a row` : it.row === it.n ? ' in a row' : ''}, ${it.w}×${it.h}${it.gap ? `, ${it.gap}px apart` : it.row > 1 ? ', touching' : ''}, ${rad(it.r)}${it.bg && parse(it.bg)?.[3] > 0.05 ? `, ${nm(it.bg)}` : ''}${it.border ? `, ${it.border.replace(/rgba?\([^)]+\)/, (c) => nm(c))} line` : ''}${it.shadow ? ', a shadow' : ''}${it.big >= 32 ? `, ${it.big}px figures on them` : ''}`)
    }
    if (s.logos) bits.push(`${s.logos.n} logos${s.logos.rows > 1 ? ` in ${s.logos.rows} rows` : ' in a row'}${s.logos.cell ? `, each in a cell${s.logos.cell.border ? ` with a ${s.logos.cell.border.replace(/rgba?\([^)]+\)/, (c) => nm(c))} line` : ''}${s.logos.cell.r ? ` and ${s.logos.cell.r}px corners` : ''}` : ''}${s.logos.grey ? ', greyed' : ''}`)
    if (s.pics && !(s.items?.pic && s.pics <= s.items.n + 1)) bits.push(`${s.pics} picture${s.pics > 1 ? 's' : ''}${s.bleed ? ' edge to edge' : ''} (${Math.round(s.picArea * 100)}% of it)`)
    out.push(`${i + 1}. ${s.h}px on ${where}; ${head}${words.length ? ': ' + words.join(' → ') : ''}${bits.length ? '; ' + bits.join('; ') : ''}`)
  }
  return out
}
