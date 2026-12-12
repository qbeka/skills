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
  const vw = document.documentElement.clientWidth || innerWidth, vh = innerHeight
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

  /* ---- content edges: the centred container most of the page's height sits in (64 to 1376 is 1312 wide, 64px gutters) ---- */
  const edgeW = new Map()
  let nEl = 0
  for (const e of document.querySelectorAll('body *')) {
    if (++nEl > 8000) break
    const r = e.getBoundingClientRect()
    if (r.width < vw * 0.5 || r.width > vw - 16 || r.height < 40) continue
    const l = Math.round(r.left), rr = Math.round(vw - r.right)
    if (l < 8 || Math.abs(l - rr) > 2) continue
    const y = r.top + scrollY;
    (edgeW.get(l) || edgeW.set(l, []).get(l)).push([y, y + r.height])
  }
  // each edge by the page height it covers, once however many boxes nest there
  const cover = (iv) => { iv.sort((a, b) => a[0] - b[0]); let t = 0, e = -Infinity; for (const [a, b] of iv) { if (b <= e) continue; t += b - Math.max(a, e); e = b } return t }
  // where headings and paragraphs start: the container is the one the words line up with (a full-width frame 8px in is not it)
  const lefts = new Map()
  for (const e of [...document.querySelectorAll('h1, h2, h3, p')].slice(0, 400)) { const r = e.getBoundingClientRect(); if (r.width < 120 || !seen(e)) continue; const rg = document.createRange(); rg.selectNodeContents(e); const tb = rg.getBoundingClientRect(); const l = Math.round(tb.width ? tb.left : r.left); if (l >= 8 && l <= vw * 0.3 && Math.abs(tb.left + tb.width / 2 - vw / 2) > 24) lefts.set(l, (lefts.get(l) || 0) + 1) }
  const textL = [...lefts].sort((a, b) => b[1] - a[1])[0]?.[0]
  const fits = [...edgeW].map(([l, iv]) => [l, cover(iv)]).filter(([l]) => textL == null || (l <= textL + 2 && textL - l <= 48)).sort((a, b) => b[1] - a[1])
  const edge = fits[0] || (textL != null ? [textL] : null)
  const content = edge ? { l: edge[0], r: vw - edge[0], w: vw - 2 * edge[0] } : null

  // a fine repeating pattern behind something: dots, grid lines, stripes, a tiled svg or a grain, from its own or its ::before/::after background
  const firstColour = (bi) => (bi.match(/rgba?\([^)]+\)|#[0-9a-f]{3,8}\b/i) || [])[0] || ''
  const patOf = (cs) => {
    const bi = cs.backgroundImage
    if (!bi || bi === 'none') return null
    const tile = String(cs.backgroundSize || '').split(',')[0].trim().split(/\s+/).map((v) => (/px$/.test(v) ? parseFloat(v) : NaN))
    const t = tile[0] > 0 ? Math.round(tile[0]) : 0
    const small = t > 0 && t <= 120
    const tiled = !/no-repeat/.test(cs.backgroundRepeat)
    if (/repeating-radial-gradient|radial-gradient/.test(bi) && (small || /repeating-radial/.test(bi)) && tiled) return { kind: 'dots', tile: t, c: firstColour(bi) }
    if (/linear-gradient/.test(bi) && (small || /repeating-linear/.test(bi)) && tiled) return { kind: (bi.match(/linear-gradient/g) || []).length >= 2 ? 'grid lines' : 'stripes', tile: t, c: firstColour(bi) }
    if (/url\(/.test(bi) && tiled && (small || (t > 0 && t <= 480))) return { kind: /svg/i.test(bi) ? 'a tiled svg pattern' : 'a tiled texture', tile: t, c: '' }
    return null
  }
  // a canvas that only draws a fine repeating mark (a dot field, a grid): sampled from its own pixels, period by autocorrelation
  const cvCache = new Map()
  const canvasPattern = (cv) => {
    if (cvCache.has(cv)) return cvCache.get(cv)
    let out = null
    try {
      const w = cv.width, h = cv.height, rr = cv.getBoundingClientRect(), k = w / Math.max(1, rr.width)
      if (w >= 64 && h >= 64) {
        const S = Math.min(160, w, h), c2 = document.createElement('canvas'); c2.width = c2.height = S
        const g = c2.getContext('2d', { willReadFrequently: true })
        g.drawImage(cv, Math.max(0, Math.round(w * 0.5 - S / 2)), Math.max(0, Math.round(h * 0.75 - S / 2)), S, S, 0, 0, S, S)
        const d = g.getImageData(0, 0, S, S).data
        const cnt = new Map(); for (let i = 0; i < d.length; i += 4) { const key = d[i] >> 3 << 15 | d[i + 1] >> 3 << 10 | d[i + 2] >> 3 << 5 | d[i + 3] >> 3; cnt.set(key, (cnt.get(key) || 0) + 1) }
        const bk = [...cnt].sort((a, b) => b[1] - a[1])[0][0], bg = [bk >> 15 & 31, bk >> 10 & 31, bk >> 5 & 31, bk & 31].map((v) => v * 8)
        const mk = new Uint8Array(S * S); let n = 0, cr = 0, cg = 0, cb = 0, ca = 0
        for (let i = 0, j = 0; i < d.length; i += 4, j++) { if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) + Math.abs(d[i + 3] - bg[3]) > 48) { mk[j] = 1; n++; cr += d[i]; cg += d[i + 1]; cb += d[i + 2]; ca += d[i + 3] } }
        const frac = n / (S * S)
        if (frac > 0.004 && frac < 0.4) {
          const ac = (dx, dy) => { let a = 0; for (let y = 0; y < S - dy; y++) for (let x = 0; x < S - dx; x++) if (mk[y * S + x] && mk[(y + dy) * S + x + dx]) a++; return a / n }
          let best = null
          for (let pp = 3; pp <= 64 && pp < S / 2; pp++) { const v = (ac(pp, 0) + ac(0, pp)) / 2; if (v > 0.55 && (!best || v > best.v + 0.05)) { best = { p: pp, v }; if (v > 0.8) break } }
          const half = best ? Math.max(2, best.p >> 1) : 0
          if (best && best.p >= 4 * k && (ac(half, 0) + ac(0, half)) / 2 <= best.v * 0.5) {
            const line = ac(1, 0) > 0.6 && ac(0, 1) > 0.6 ? false : ac(1, 0) > 0.6 || ac(0, 1) > 0.6
            out = { kind: line ? 'grid lines' : 'dots', tile: Math.round(best.p / k), c: `rgba(${Math.round(cr / n)}, ${Math.round(cg / n)}, ${Math.round(cb / n)}, ${+(ca / n / 255).toFixed(2)})`, canvas: true }
          }
        }
      }
    } catch { out = null }
    cvCache.set(cv, out)
    return out
  }
  const patternIn = (box, scope) => {
    const area = box.w * box.h
    const cands = [scope, ...scope.querySelectorAll('*')].slice(0, 1500)
    for (const e of cands) {
      const r = R(e)
      if (r.w * r.h < area * 0.5) continue
      for (const ps of [null, '::before', '::after']) {
        const cs = getComputedStyle(e, ps)
        if (ps && (cs.content === 'none' || cs.content === 'normal')) continue
        const pt = patOf(cs)
        if (pt) return { ...pt, op: +cs.opacity < 0.95 ? +(+cs.opacity).toFixed(2) : 1 }
      }
      if (e.tagName === 'CANVAS') { const cp = canvasPattern(e); if (cp) return { ...cp, op: 1 } }
      if (e.tagName === 'svg' && e.querySelector('pattern')) return { kind: 'an svg pattern', tile: Math.round(parseFloat(e.querySelector('pattern').getAttribute('width')) || 0), c: '' }
    }
    return null
  }

  // thin full-width strips: a ticker of labels with numbers, a logo marquee row (20 to 90px tall, three or more words)
  const strips = []
  for (const e of document.querySelectorAll('body *')) {
    const r = e.getBoundingClientRect()
    if (r.height < 18 || r.height > 90 || r.width < vw * 0.8 || !seen(e)) continue
    if (strips.some((s) => s.e.contains(e))) continue
    if (bar && (bar.contains(e) || e.contains(bar))) continue
    // a number can be drawn in a custom element's shadow root (an odometer), named only by its aria-label
    const said = (x) => own(x) || (x.shadowRoot ? x.shadowRoot.textContent.replace(/\s+/g, '') : '') || (x.tagName.includes('-') ? x.getAttribute('aria-label') || '' : '')
    const ts = [...e.querySelectorAll('*')].filter((x) => said(x).length >= 1 && seen(x)).slice(0, 120)
    const nums = ts.filter((x) => /^[$€£]?[\d.,]+[%kKmMbB+]?$/.test(said(x).trim()))
    const words = ts.filter((x) => /[a-z]{2,}/i.test(own(x)) && !nums.includes(x))
    if (nums.length < 3 || words.length < 3) continue
    const cs = getComputedStyle(e), sbg = P(cs.backgroundColor)
    const chipOf = (x) => { for (let a = x, k = 0; a && a !== e && k < 3; a = a.parentElement, k++) { const c = getComputedStyle(a), b = P(c.backgroundColor); if (b && b[3] > 0.03 && R(a).h < r.height && css(b) !== css(sbg)) return { bg: css(b), r: radius(c) } } return null }
    const chip = chipOf(nums[0])
    const lw = words[0], lcs = getComputedStyle(lw)
    const moving = [e, ...e.querySelectorAll('*')].slice(0, 200).some((x) => { const c = getComputedStyle(x); return (c.animationName && c.animationName !== 'none') || x.scrollWidth > vw * 1.3 })
    strips.push({ e, y: Math.round(r.top + scrollY), h: Math.round(r.height), bg: opaque(sbg) ? css(sbg) : '', pairs: Math.min(nums.length, new Set(words.map((x) => own(x))).size), chip, label: { fs: Math.round(parseFloat(lcs.fontSize)), upper: lcs.textTransform === 'uppercase' || own(lw) === own(lw).toUpperCase(), mono: mono(lcs) }, moving })
    if (strips.length >= 6) break
  }

  /* ---- sections ---- */
  let root = document.querySelector('main') || document.body
  for (let k = 0; k < 6; k++) { const kids = [...root.children].filter((c) => c.getBoundingClientRect().height >= 120 && seen(c)); if (kids.length === 1) root = kids[0]; else break }
  const tall = (c) => { const r = c.getBoundingClientRect(); return r.height >= 120 && r.width >= vw * 0.6 && seen(c) && !/fixed/.test(getComputedStyle(c).position) }
  let secs = [...root.children].filter(tall)
  for (let k = 0; k < 3; k++) secs = secs.flatMap((c) => { const kids = [...c.children].filter(tall); return c.getBoundingClientRect().height > vh * 2.2 && kids.length >= 2 ? kids : [c] })
  if (bar) secs = secs.filter((s) => !s.contains(bar) || s.getBoundingClientRect().height > 200)
  secs = secs.filter((s) => R(s).y < document.documentElement.scrollHeight).slice(0, 9)

  // a fine pattern (dots, grid lines) is part of the ground: the colour under it paints the section
  const behind = (el) => { for (let a = el; a; a = a.parentElement) { const cs = getComputedStyle(a); if (/url\(|gradient/.test(cs.backgroundImage) && !patOf(cs)) return { kind: /url\(/.test(cs.backgroundImage) ? 'picture' : 'gradient', c: css(P(cs.backgroundColor)) }; const b = P(cs.backgroundColor); if (opaque(b)) return { kind: 'colour', c: css(b) } } return { kind: 'colour', c: 'rgb(255, 255, 255)' } }
  const out = []
  for (const s of secs) {
    const sr = R(s)
    if (sr.h < 120) continue
    const all = [...s.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }).slice(0, 2500)
    // what paints it: its own fill, a panel inside covering most of it (inset or full width), or the page behind
    let paint = behind(s), inset = 0, pr = sr
    const scs = getComputedStyle(s)
    if (!opaque(P(scs.backgroundColor)) && !(/url\(|gradient/.test(scs.backgroundImage) && !patOf(scs))) {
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
    const pics = all.filter((e) => media(e) && seen(e) && !patOf(getComputedStyle(e)) && !(e.tagName === 'CANVAS' && canvasPattern(e))).map((e) => ({ e, r: R(e) })).filter((p) => p.r.w >= 120 && p.r.h >= 80)
    const top = pics.filter((p) => !pics.some((q) => q !== p && q.e.contains(p.e)))
    const picArea = top.reduce((a, p) => a + Math.min(p.r.w, vw) * p.r.h, 0) / (sr.w * sr.h)
    // where the pictures sit against the words, and the panel that holds the biggest one (a tinted, rounded box around it)
    const placeOf = (list) => {
      if (!list.length) return null
      const main = [...list].sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h)[0], m = main.r
      const hb = head ? R(head.e.closest('h1, h2, h3, h4, p, div') || head.e) : null
      const rel = !hb ? '' : m.x <= hb.x + 4 && m.x + m.w >= hb.x + hb.w - 4 && m.y <= hb.y + 4 && m.y + m.h >= hb.y + hb.h - 4 ? 'behind the words' : m.y >= hb.y + hb.h - 8 ? 'under the words' : m.y + m.h <= hb.y + 8 ? 'above the words' : m.x >= hb.x + hb.w - 8 ? 'right of the words' : m.x + m.w <= hb.x + 8 ? 'left of the words' : 'overlapping the words'
      let panel = null
      for (let a = main.e.parentElement, k = 0; a && a !== s.parentElement && k < 6; a = a.parentElement, k++) {
        const c = getComputedStyle(a), ar = R(a), b = P(c.backgroundColor)
        if (ar.w * ar.h < m.w * m.h * 1.08 || ar.w >= sr.w * 0.995 && ar.h >= sr.h * 0.9) continue
        const mg = [m.x - ar.x, ar.x + ar.w - m.x - m.w, m.y - ar.y, ar.y + ar.h - m.y - m.h]
        if (mg.some((v) => v < -2) || mg.filter((v) => v >= 8).length < 2 || mg[0] > ar.w * 0.3) continue
        if ((opaque(b) && b.join() !== (P(paint.c) || []).join()) || (radius(c) > 0 && (opaque(b) || border(c)))) { panel = { bg: opaque(b) ? css(b) : '', r: radius(c), border: border(c), x: Math.round(ar.x), w: Math.round(ar.w), h: Math.round(ar.h), pad: Math.round(Math.max(0, m.x - ar.x)), n: list.filter((p) => a.contains(p.e)).length }; break }
      }
      const run = list.length >= 3 && Math.min(...list.map((p) => p.r.x)) <= 2 && Math.max(...list.map((p) => p.r.x + p.r.w)) >= vw - 2
      const mc = getComputedStyle(main.e)
      // where to look at them for colour and material (capture samples a screenshot of each)
      const shots = [...list].sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h).filter((p, i, l) => l.findIndex((q) => Math.abs(q.r.x - p.r.x) < 4 && Math.abs(q.r.y - p.r.y) < 4) === i).slice(0, 6).map((p) => { const x0 = Math.max(0, p.r.x), x1 = Math.min(vw, p.r.x + p.r.w); return { x: Math.round(x0), y: Math.round(p.r.y), w: Math.round(x1 - x0), h: Math.round(p.r.h) } }).filter((r) => r.w >= 40 && r.h >= 40)
      return { shots, n: list.length, rel, run, w: Math.round(m.w), h: Math.round(m.h), x: Math.round(m.x), r: radius(mc), video: main.e.tagName === 'VIDEO', panel, share: +Math.min(1, (m.w * m.h) / (sr.w * sr.h)).toFixed(2) }
    }
    let place = placeOf(top)
    // a big canvas whose pixels cannot be read here (WebGL) may only draw a pattern: capture samples it from a screenshot
    const bigCv = top.filter((p) => p.e.tagName === 'CANVAS' && p.r.w * p.r.h >= pr.w * pr.h * 0.5)
    let cv = bigCv.length ? { x: Math.round(bigCv[0].r.x), y: Math.round(bigCv[0].r.y), w: Math.round(bigCv[0].r.w), h: Math.round(bigCv[0].r.h), without: placeOf(top.filter((p) => !bigCv.includes(p))) } : null
    const pattern = patternIn(pr, pr === sr ? s : all.find((e) => R(e) === pr) || s)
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
    let items = null, items2 = null, cells = null
    const rows = []
    for (const p of all) {
      if (p.children.length < 2) continue
      const kids = [...p.children].filter((k) => { const r = R(k); return r.w >= 140 && r.h >= 90 && seen(k) })
      if (kids.length < 2) continue
      // a carousel deck: five or more like cards scaled and slid by transforms (the front one biggest)
      const cls0 = (k) => (typeof k.className === 'string' && k.className.split(/\s+/)[0]) || k.tagName
      const deck = kids.length >= 5 && kids.every((k) => cls0(k) === cls0(kids[0])) && kids.filter((k) => /matrix/.test(getComputedStyle(k).transform)).length >= 3 && new Set(kids.map((k) => Math.round(R(k).w))).size > 1
      const w0 = R(kids[0]).w, same = deck ? [...kids].sort((a, b) => R(b).w * R(b).h - R(a).w * R(a).h) : kids.filter((k) => Math.abs(R(k).w - w0) < w0 * 0.12)
      if (!deck) {
      // two boxes count when each is a big card with its own face (a 2-up row), never two plain columns
      const faced = (k) => { const c = getComputedStyle(k), f = k.firstElementChild && R(k.firstElementChild).w >= R(k).w * 0.95 ? getComputedStyle(k.firstElementChild) : null; return [c, f].some((x) => x && (opaque(P(x.backgroundColor)) || border(x) || (radius(x) > 0 && x.overflow !== 'visible'))) }
      if (same.length < 3 && !(same.length === 2 && w0 >= vw * 0.28 && R(same[0]).h >= 160 && same.every(faced))) continue
      // boxes side by side: stacked full-width blocks are the section's own rows, not cards
      if (same.filter((k) => Math.abs(R(k).y - R(same[0]).y) < 8).length < 2) continue
      // layers stacked on one spot (a title row over a canvas over an overlay) are one box, not a row
      const row0 = same.filter((k) => Math.abs(R(k).y - R(same[0]).y) < 8).map(R).sort((a, b) => a.x - b.x)
      if (row0.some((r, j) => j && r.x < row0[j - 1].x + row0[j - 1].w * 0.8)) continue
      }
      const area = same.reduce((a, k) => a + R(k).w * R(k).h, 0)
      const k0 = same[0], kc = getComputedStyle(k0), kr = R(k0)
      const row = deck ? same.length : same.filter((k) => Math.abs(R(k).y - kr.y) < 8).length
      // what the box is made of: its own fill and line, or its first child's when it is only a link wrapper
      // (a child covering the whole box with its own fill is what shows: a white cell laid over a grey one)
      const fc = k0.firstElementChild, fr = fc && R(fc), fcs = fc && getComputedStyle(fc)
      const cover = fc && fr.w >= kr.w * 0.95 && fr.h >= kr.h * 0.95
      const face = cover && opaque(P(fcs.backgroundColor)) ? fcs : (opaque(P(kc.backgroundColor)) || border(kc) || radius(kc)) ? kc : cover ? fcs : kc
      const picEls = [...k0.querySelectorAll('*')].filter((m) => /^(IMG|VIDEO|PICTURE|CANVAS)$/.test(m.tagName) || (/url\(/.test(getComputedStyle(m).backgroundImage) && !patOf(getComputedStyle(m))))
      const pic = picEls.some((m) => { const r = R(m); return r.w * r.h >= kr.w * kr.h * 0.5 })
      const over = pic && [...k0.querySelectorAll('*')].some((e) => own(e) && parseFloat(getComputedStyle(e).fontSize) >= 14 && (() => { const m = picEls.map(R).find((r) => r.w * r.h >= kr.w * kr.h * 0.5); const t = R(e); return m && t.y >= m.y && t.y + t.h <= m.y + m.h + 2 })())
      const big = [...k0.querySelectorAll('*')].filter((e) => own(e)).map((e) => parseFloat(getComputedStyle(e).fontSize)).sort((a, b) => b - a)[0] || 0
      const gap = same.length > 1 && !deck ? Math.round(Math.max(0, R(same[1]).x - (kr.x + kr.w))) : 0
      // logo cells: boxes holding one small picture and no words
      // (a logo can be an img, an svg or a box painted through a mask; screen-reader text is not words on the cell)
      const words = (k) => [...k.querySelectorAll('*')].some((e) => own(e) && seen(e) && R(e).w > 2 && R(e).h > 2 && !/rect\(0(px)?,? 0(px)?/.test(getComputedStyle(e).clip))
      const logoIn = (k) => [...k.querySelectorAll('img, svg, *')].find((m) => { const r = R(m), c = getComputedStyle(m); return (/^(IMG|svg)$/.test(m.tagName) || /url\(/.test(c.maskImage || c.webkitMaskImage || '') || (/url\(/.test(c.backgroundImage) && !m.children.length)) && !m.parentElement.closest('svg') && r.h >= 10 && r.h <= 72 && r.w * r.h < kr.w * kr.h * 0.3 })
      const logoCell = same.every((k) => !words(k)) && same.some((k) => logoIn(k))
      const lg = logoCell ? same.map(logoIn).find(Boolean) : null
      // how grey the logos are: their own opacity times every parent's up to the cell, and their colour
      const op = lg ? (() => { let o = 1; for (let a = lg; a && a !== p; a = a.parentElement) o *= +getComputedStyle(a).opacity; return +o.toFixed(2) })() : 1
      const lcs = lg && getComputedStyle(lg), lc = lg && P(/url\(/.test(lcs.maskImage || lcs.webkitMaskImage || '') ? lcs.backgroundColor : lg.tagName === 'svg' ? lcs.fill || lcs.color : lcs.color)
      const greyLogo = !!lg && (op < 0.9 || /grayscale/.test(lcs.filter) || (lc && Math.max(...lc.slice(0, 3)) - Math.min(...lc.slice(0, 3)) < 24))
      if (logoCell && cells && cells.area >= area) continue
      // what one holds: its title (two-tone or not), an arrow or a button, a picture, or product UI (small boxes with words)
      const tx = [...k0.querySelectorAll('*')].filter((e) => own(e).length >= 2 && seen(e))
      const tt = tx.sort((a, b) => parseFloat(getComputedStyle(b).fontSize) - parseFloat(getComputedStyle(a).fontSize))[0]
      let tone2 = false
      if (tt) { const blk = tt.closest('h1, h2, h3, h4, h5, p') || tt; const cols = new Set([blk, ...blk.querySelectorAll('*')].filter((e) => own(e)).map((e) => css(P(getComputedStyle(e).color)))); tone2 = cols.size >= 2 }
      const ctls = [...k0.querySelectorAll('a, button, [role=button]')].filter((e) => seen(e) && e !== k0)
      // an arrow: a small square control or box on the card's right holding an icon (svg, icon font) or an arrow glyph
      const iconish = (e) => e.querySelector('svg, i, [data-icon], [class*=icon]') || /^[→↗›»➔]$/.test((e.textContent || '').trim())
      const arrow = ctls.some((e) => { const r = R(e); return iconish(e) && (e.textContent || '').trim().length <= 2 && r.w <= 64 && r.h <= 64 }) || [...k0.querySelectorAll('*')].some((e) => { const r = R(e), c = getComputedStyle(e); return r.w >= 16 && r.w <= 64 && Math.abs(r.w - r.h) <= 6 && r.x > kr.x + kr.w * 0.5 && (P(c.backgroundColor)?.[3] > 0.05 || border(c)) && iconish(e) && (e.textContent || '').trim().length <= 2 })
      const button = ctls.some((e) => (e.textContent || '').trim().length > 2 && opaque(P(getComputedStyle(e).backgroundColor)))
      const ui = [...k0.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e), r = R(e); return e !== k0 && r.w < kr.w * 0.95 && r.w > 40 && r.h > 16 && (opaque(P(c.backgroundColor)) || border(c)) && own(e) === '' && (e.textContent || '').trim() }).length >= 3
      // (a photo may be bigger than its card, cropped by it: its visible part counts)
      const vis = (r) => { const x0 = Math.max(r.x, kr.x), x1 = Math.min(r.x + r.w, kr.x + kr.w), y0 = Math.max(r.y, kr.y), y1 = Math.min(r.y + r.h, kr.y + kr.h); return Math.max(0, x1 - x0) * Math.max(0, y1 - y0) }
      const bigM = [...k0.querySelectorAll('*')].filter((m) => /^(IMG|VIDEO|PICTURE|CANVAS)$/.test(m.tagName) || (/url\(/.test(getComputedStyle(m).backgroundImage) && !patOf(getComputedStyle(m)))).map((m) => ({ m, r: R(m) })).sort((a, b) => vis(b.r) - vis(a.r))[0]
      const media = bigM && vis(bigM.r) >= kr.w * kr.h * 0.25 ? (bigM.m.tagName === 'CANVAS' ? 'canvas' : bigM.m.tagName === 'VIDEO' ? 'video' : 'picture') : ''
      // a big numeral laid on the card ($1M+, >97%, 50 hrs) and the small logo of whom it is about
      const statEl = tx.find((e) => /^[~<>≈$€£+-]?\s?[\d.,]+\s?(%|\+|x|×|k|m|b|bn|hrs?|hours?|days?|weeks?|min|mins|s|ms)?\+?$/i.test(own(e)) && parseFloat(getComputedStyle(e).fontSize) >= 28)
      const stat = statEl ? Math.round(parseFloat(getComputedStyle(statEl).fontSize)) : 0
      const cardLogo = [...k0.querySelectorAll('img, svg, *')].some((m) => { if (bigM && m === bigM.m) return false; const r = R(m), c = getComputedStyle(m); return (/^(IMG|svg)$/.test(m.tagName) || /url\(/.test(c.maskImage || c.webkitMaskImage || '')) && !m.parentElement.closest('svg') && r.h >= 12 && r.h <= 64 && r.w >= 24 && r.w <= 240 && r.y < kr.y + kr.h * 0.45 && !m.closest('a, button')?.matches('[class*=arrow]') && r.w > r.h * 1.3 })
      // pictures with nothing on them (a carousel's slides) are pictures, not cards
      if (!logoCell && media && !tx.length && !ctls.length) continue
      const inner = { title: tt ? Math.round(parseFloat(getComputedStyle(tt).fontSize)) : 0, tone2, arrow, button, ui, media, stat, logo: cardLogo }
      // cells divided by hairlines: a 1-2px gap that shows the parent's fill is a rule between them
      const pbg = P(getComputedStyle(p).backgroundColor)
      const rules = gap >= 1 && gap <= 2 && opaque(pbg) && css(pbg) !== css(P(face.backgroundColor)) ? css(pbg) : ''
      // each card's photo, as much of it as the card shows (for colour and material)
      const shots = media === 'picture' ? same.slice(0, deck ? 6 : 4).map((k) => { const q = R(k), ms = [...k.querySelectorAll('*')].filter((m) => /^(IMG|PICTURE)$/.test(m.tagName) || /url\(/.test(getComputedStyle(m).backgroundImage)).map(R).sort((a, b) => b.w * b.h - a.w * a.h)[0]; if (!ms) return null; const x0 = Math.max(ms.x, q.x, 0), x1 = Math.min(ms.x + ms.w, q.x + q.w, vw), y0 = Math.max(ms.y, q.y), y1 = Math.min(ms.y + ms.h, q.y + q.h); return x1 - x0 >= 40 && y1 - y0 >= 40 ? { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) } : null }).filter(Boolean) : []
      const rec = { deck, shots, area, logo: logoCell, inner, rules, grey: greyLogo, dim: logoCell && op < 0.9 ? op : 0, n: same.length, row, w: Math.round(kr.w), h: Math.round(kr.h), r: radius(face), bg: css(P(face.backgroundColor)), border: border(face), shadow: face.boxShadow !== 'none' && !/^rgba\(0, 0, 0, 0\) 0px 0px 0px 0px$/.test(face.boxShadow), pic, over, big: Math.round(big), gap }
      if (logoCell) cells = rec; else rows.push({ p, y: kr.y, rec })
    }
    // the biggest row of boxes, and a second one elsewhere in the section (a 2-up row above a 3-up row), in page order
    rows.sort((a, b) => b.rec.area - a.rec.area)
    if (rows[0]) {
      const a = rows[0], b = rows.find((x) => x !== a && !x.p.contains(a.p) && !a.p.contains(x.p) && x.rec.area >= a.rec.area * 0.3 && (x.rec.w !== a.rec.w || x.rec.h !== a.rec.h))
      items = a.rec
      if (b) { if (b.y < a.y) { items = b.rec; items2 = a.rec } else items2 = b.rec }
      // pictures inside the cards are the cards' own, not the section's
      const inRows = (p) => [a, b].some((x) => x && x.p.contains(p.e))
      place = placeOf(top.filter((p) => !inRows(p)))
      if (cv) cv = { ...cv, without: placeOf(top.filter((p) => !inRows(p) && !bigCv.includes(p))) }
    }
    if (items && logos && items.n <= logos.n + 1 && items.h <= 200 && !items.pic) items = null
    if (cells && logos) logos = null
    // split: the heading on one side, a picture or panel on the other
    let split = ''
    if (H && top.length) { const hr = R(head.e.closest('h1, h2, h3, h4, p, div') || head.e), m = top.sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h)[0].r; if (m.w < sr.w * 0.62 && Math.abs(m.y - hr.y) < 400 && (m.x >= hr.x + hr.w - 4 || m.x + m.w <= hr.x + 4)) split = m.x > hr.x ? 'text left, picture right' : 'picture left, text right' }
    out.push({ items2, place, cv, pattern, y: Math.round(sr.y), h: Math.round(sr.h), paint, inset, panelR: pcs ? radius(scs) : radius(getComputedStyle(all.find((e) => R(e) === pr) || s)), H, label, sub, acts, form, pics: top.length, picArea: +Math.min(1, picArea).toFixed(2), bleed: top.some((p) => p.r.w >= vw * 0.95) || (top.length >= 3 && Math.min(...top.map((p) => p.r.x)) <= 2 && Math.max(...top.map((p) => p.r.x + p.r.w)) >= vw - 2), logos, items, cells, split })
  }
  // each strip goes with the section it sits in, else the one above it
  const strip = strips.map(({ e, ...x }) => { let i = out.findIndex((s) => x.y >= s.y && x.y < s.y + s.h); if (i < 0) i = out.reduce((k, s, j) => (s.y <= x.y ? j : k), -1); let at = ''; if (i >= 0) { const S = out[i]; at = x.y >= S.y + S.h - 2 ? 'under' : x.y - S.y < 160 ? 'top' : S.y + S.h - (x.y + x.h) < 160 ? 'bottom' : '' } if (at === 'top' && i > 0) { i--; at = 'under' } return { ...x, i, at } }).filter((x) => x.i >= 0)
  for (const x of strip) (out[x.i].strips ||= []).push(x)
  // does the site sell devices (phones, laptops, headphones)? only a yes or no is kept, never the words
  const said = [...document.querySelectorAll('header a, nav a, h1, h2, h3')].slice(0, 120).map((e) => e.textContent || '').join(' ').toLowerCase()
  const devices = /\b(iphone|ipad|macbook|imac|pixel|galaxy|phones?|smartphones?|laptops?|tablets?|headphones|earbuds|airpods|smartwatch(es)?|apple watch|cameras?|game consoles?|tvs?|synth(esizer)?s?|turntables?|drones?|e-?readers?|vr headsets?)\b/.test(said) && /\b(buy|shop|store|pre-?order|add to bag|add to cart)\b|[$€£]\s?\d/.test(said + ' ' + (document.body.innerText || '').slice(0, 6000).toLowerCase())
  return { vw, nav, content, devices, sections: out }
}

/** In the page: a 160px patch of a big canvas (viewport coordinates, the page scrolled to it) with nothing painted on top of it */
export function CANVAS_SPOT(cv) {
  const S = 96
  const clear = (x, y) => {
    const st = document.elementsFromPoint(x, y), i = st.findIndex((e) => e.tagName === 'CANVAS')
    if (i < 0) return false
    return st.slice(0, i).every((e) => { const cs = getComputedStyle(e); const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); return !own && /rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) && cs.backgroundImage === 'none' && !/^(IMG|VIDEO|svg|CANVAS|INPUT|BUTTON|PICTURE)$/.test(e.tagName) && !(parseFloat(cs.borderTopWidth) > 0) })
  }
  const top = cv.y - scrollY
  // a background canvas usually ignores the pointer, which hides it from hit-testing: it takes the pointer for this look only
  const el = [...document.querySelectorAll('canvas')].find((c) => { const r = c.getBoundingClientRect(); return Math.abs(r.left + scrollX - cv.x) < 3 && Math.abs(r.top + scrollY - cv.y) < 3 })
  const was = el ? el.style.pointerEvents : ''
  if (el) el.style.pointerEvents = 'auto'
  try {
    for (const fy of [0.25, 0.4, 0.15, 0.55, 0.7, 0.85, 0.32, 0.48, 0.62]) for (const fx of [0.9, 0.75, 0.6, 0.1, 0.25, 0.5, 0.97, 0.03]) {
      const x0 = Math.max(0, Math.min(innerWidth - S, Math.round(cv.x + cv.w * fx - S / 2))), y0 = Math.round(top + cv.h * fy - S / 2)
      if (y0 < 0 || y0 + S > innerHeight) continue
      if ([[0, 0], [S - 1, 0], [0, S - 1], [S - 1, S - 1], [S / 2, S / 2], [S / 2, 0], [0, S / 2], [S - 1, S / 2], [S / 2, S - 1]].every(([dx, dy]) => clear(x0 + dx, y0 + dy))) return { x: x0, y: y0, S }
    }
    return null
  } finally { if (el) el.style.pointerEvents = was }
}

/** In the page: a screenshot (base64 PNG) of a picture → its two or three main colours, named, and what it is made of:
 * a photo (many colours, soft texture), a pattern (a mark that repeats), flat colour, or an interface/drawing (few colours, hard edges) */
export async function PICTURE_PIXELS(b64) {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
  const W = 96, H = Math.max(24, Math.round((96 * img.height) / img.width)), c2 = document.createElement('canvas'); c2.width = W; c2.height = H
  const g = c2.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H)
  const d = g.getImageData(0, 0, W, H).data, n = W * H
  // colours: 4-bit bins, merged by weight
  const bins = new Map()
  for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4; const b = bins.get(k) || [0, 0, 0, 0]; b[0] += d[i]; b[1] += d[i + 1]; b[2] += d[i + 2]; b[3]++; bins.set(k, b) }
  const cols = []
  for (const b of [...bins.values()].sort((a, b) => b[3] - a[3])) {
    const c = [b[0] / b[3], b[1] / b[3], b[2] / b[3]]
    const near = cols.find((x) => Math.abs(x.c[0] - c[0]) + Math.abs(x.c[1] - c[1]) + Math.abs(x.c[2] - c[2]) < 70)
    if (near) near.n += b[3]; else cols.push({ c, n: b[3] })
  }
  cols.sort((a, b) => b.n - a.n)
  const name = ([r, g2, b]) => {
    const mx = Math.max(r, g2, b) / 255, mn = Math.min(r, g2, b) / 255, l = (mx + mn) / 2, sat = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1))
    let h = 0
    if (mx !== mn) { const R = r / 255, G = g2 / 255, B = b / 255, dd = mx - mn; h = mx === R ? ((G - B) / dd) % 6 : mx === G ? (B - R) / dd + 2 : (R - G) / dd + 4; h = (h * 60 + 360) % 360 }
    if (l < 0.12) return 'near-black'
    if (l > 0.93) return 'white'
    if (sat < 0.12 || mx - mn < 0.06) return l < 0.35 ? 'dark grey' : l > 0.75 ? 'light grey' : 'grey'
    const dark = l < 0.3 ? 'dark ' : l > 0.78 ? 'pale ' : ''
    if (h < 14 || h >= 345) return dark + (sat > 0.45 ? 'red' : 'brick')
    if (h < 32) return l > 0.62 ? (sat > 0.5 ? 'peach' : 'tan') : sat > 0.35 ? 'terracotta' : 'brown'
    if (h < 48) return l > 0.55 ? (sat > 0.45 ? 'ochre' : 'tan') : sat > 0.4 ? 'amber' : 'brown'
    if (h < 68) return dark + (sat > 0.45 ? 'yellow' : 'khaki')
    if (h < 85) return dark + (sat > 0.45 ? 'lime' : 'olive')
    if (h < 165) return dark + (sat < 0.3 ? 'sage' : 'green')
    if (h < 200) return dark + 'teal'
    if (h < 250) return dark + (sat < 0.3 ? 'slate blue' : 'blue')
    if (h < 290) return dark + 'violet'
    return dark + (sat > 0.45 ? 'pink' : 'mauve')
  }
  const main = cols.filter((x) => x.n >= n * 0.08).slice(0, 3)
  const names = [...new Set(main.map((x) => name(x.c)))]
  // texture: the mean step between neighbouring pixels in luminance; hard edges: steps over 40
  const L = (i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
  let tex = 0, hard = 0, m = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) { const i = (y * W + x) * 4, v = Math.abs(L(i) - L(i + 4)); tex += v; if (v > 40) hard++; m++ }
  tex /= m; hard /= m
  // richness: how many fine colour bins hold a real share (a photo's light and grain spread it over dozens)
  const fine = [...bins.values()].filter((b) => b[3] >= n * 0.002).length
  // mostly one colour with marks on it (a white app screen with text) is an interface, however many shades its text has
  const one = (cols[0]?.n || 0) / n >= 0.7
  const material = tex < 2.5 && (fine <= 6 || one) ? 'flat colour' : one ? 'an interface or drawing' : fine >= 30 || (fine >= 10 && hard < 0.02) ? 'a photo' : hard > 0.02 ? 'an interface or drawing' : 'a texture'
  return { names, material, m: [+tex.toFixed(1), +hard.toFixed(3), fine, +((cols[0]?.n || 0) / n).toFixed(2)], hex: main.map((x) => '#' + x.c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')) }
}

/** In the page: a PNG screenshot (base64) of a patch of a drawn background → { kind, tile, c } when it is a fine repeating mark */
export async function PATTERN_PIXELS(b64) {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
  const S = Math.min(img.width, img.height), c2 = document.createElement('canvas'); c2.width = c2.height = S
  const g = c2.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0)
  const d = g.getImageData(0, 0, S, S).data
  const cnt = new Map(); for (let i = 0; i < d.length; i += 4) { const key = d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3; cnt.set(key, (cnt.get(key) || 0) + 1) }
  const bk = [...cnt].sort((a, b) => b[1] - a[1])[0][0], bg = [bk >> 10 & 31, bk >> 5 & 31, bk & 31].map((v) => v * 8 + 4)
  const mk = new Uint8Array(S * S); let n = 0, far = 0, fc = [0, 0, 0]
  for (let i = 0, j = 0; i < d.length; i += 4, j++) { const df = Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]); if (df > 24) { mk[j] = 1; n++; if (df > far) { far = df; fc = [d[i], d[i + 1], d[i + 2]] } } }
  const frac = n / (S * S)
  if (!(frac > 0.004 && frac < 0.4)) return null
  const ac = (dx, dy) => { let a = 0; for (let y = 0; y < S - dy; y++) for (let x = 0; x < S - dx; x++) if (mk[y * S + x] && mk[(y + dy) * S + x + dx]) a++; return a / n }
  let best = null
  for (let p = 3; p <= 64 && p < S / 2; p++) { const v = (ac(p, 0) + ac(0, p)) / 2; if (v > 0.5 && (!best || v > best.v + 0.05)) { best = { p, v }; if (v > 0.8) break } }
  // a real pattern repeats at its tile and not in between (a dithered gradient correlates everywhere); tiles under 4px are grain
  if (!best || best.p < 4) return null
  const half = Math.max(2, best.p >> 1)
  if ((ac(half, 0) + ac(0, half)) / 2 > best.v * 0.5) return null
  const hx = ac(1, 0) > 0.6, vy = ac(0, 1) > 0.6
  const hex = (v) => Math.round(v).toString(16).padStart(2, '0')
  return { kind: hx !== vy ? 'grid lines' : 'dots', tile: best.p, c: '#' + fc.map(hex).join(''), drawn: true }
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

/** Node side: screenshot the first sections' pictures and card photos and read each one's colours and material into
 * holder.looks (a Playwright page scrolled at will; at most 14 shots) */
export async function pictureLooks(page, outline, dbg = () => {}) {
  let shotsLeft = 14
  for (const s of (outline?.sections || []).slice(0, 5)) {
    for (const holder of [s.place, s.items, s.items2].filter(Boolean)) {
      const looks = []
      for (const r of (holder.shots || []).slice(0, holder === s.place || holder.deck ? 6 : 3)) {
        if (shotsLeft-- <= 0) break
        try {
          const h = Math.min(r.h, 700), top = Math.max(0, r.y + r.h / 2 - 450)
          await page.evaluate((y) => scrollTo(0, y), top)
          await page.waitForTimeout(120)
          const sy = await page.evaluate(() => scrollY)
          const y = Math.max(0, r.y + (r.h - h) / 2 - sy)
          if (y + 8 > 900) continue
          const png = await page.screenshot({ clip: { x: r.x, y, width: Math.min(r.w, 1440 - r.x), height: Math.min(h, 900 - y) } })
          const b64 = png.toString('base64')
          const look = await page.evaluate(PICTURE_PIXELS, b64)
          const pat = await page.evaluate(PATTERN_PIXELS, b64).catch(() => null)
          looks.push({ ...look, pattern: !!pat })
        } catch (e) { dbg('picture look: ' + e.message) }
      }
      if (looks.length) holder.looks = looks
    }
  }
}

/** the pictures' look in a few words: "photos in terracotta, tan and sage; grey patterns" (the same material grouped) */
export function looksOf(looks) {
  if (!looks?.length) return ''
  const by = new Map()
  for (const l of looks) { if (!l) continue; const k = l.pattern ? 'patterned panels' : l.material === 'a photo' ? ((l.names || []).every((n) => /white|grey|black/.test(n)) ? 'greyscale pictures' : 'photos') : l.material === 'a texture' ? 'textures' : l.material === 'flat colour' ? 'flat blocks' : 'drawn interfaces'; const e = by.get(k) || new Set(); for (const nm of l.names || []) e.add(nm); by.set(k, e) }
  const and = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0] || '')
  // the hues lead: whites and greys are named only when a group has no hue (a grey patterned panel, a white app screen)
  const grey = (n) => /white|grey|black/.test(n)
  return [...by].map(([k, cs]) => { const hue = [...cs].filter((n) => !grey(n)); return [k, hue.length ? hue : [...cs]] }).map(([k, cs]) => `${k}${cs.length ? ` in ${and(cs.slice(0, 4))}` : ''}`).join('; ')
}

/** one line a section: what paints it, how its words sit, its actions, its pictures and its repeated boxes */
export function sectionLines(o, palette, ground, type = []) {
  const nm = namer(palette)
  // a size names its type-table row when one is within 7% (the outline uses only the table's steps)
  const step = (fs) => { const r = [...type].map((x) => ({ x, d: Math.abs(x.size - fs) / x.size })).sort((a, b) => a.d - b.d)[0]; return r && r.d <= 0.07 ? `${Math.round(r.x.size)}px${r.x.role === 'label' ? '' : ' ' + r.x.role}` : `${fs}px` }
  const C = o?.content
  const inset = (x, w) => (C && Math.abs(x - C.l) <= 6 && Math.abs(w - C.w) <= 12 ? 'inset to the content width' : x <= 2 && w >= (o.vw || 1440) - 4 ? 'edge to edge' : `${w}px wide${C && Math.abs(x + w / 2 - (o.vw || 1440) / 2) < 8 ? ', centred' : ''}`)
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
    if (s.label) words.push(`${step(s.label.fs)} ${s.label.mono ? 'mono ' : ''}${s.label.upper ? 'caps ' : ''}label${s.label.chip ? ' with a chip beside it' : ''}`)
    if (s.H) words.push(`${step(s.H.fs)} headline (${s.H.w}${s.H.upper ? ', caps' : ''}, ${s.H.words} words)${s.H.tone2 ? `, its second part in ${nm(s.H.tone2)}` : ''}`)
    if (s.sub) words.push(`${step(s.sub.fs)} line in ${nm(s.sub.color)}, ${s.sub.w}px wide`)
    let acts = ''
    if (s.form) acts = `an email field${s.form.inside ? ' with the button inside one' : ' and a button beside it, a'} ${s.form.h}px box (${rad(s.form.r)}${s.form.border ? ', ' + s.form.border.replace(/rgba?\([^)]+\)/, (c) => nm(c)) + ' line' : ''})`
    else {
      const b = s.acts.filter((a) => a.k !== 'field' && a.y < (s.H ? s.y + s.h : Infinity)).slice(0, 3)
      if (b.length) acts = `${b.length === 1 ? 'one button' : b.length + ' buttons'}: ${b.map((a) => (a.k === 'filled' ? nm(a.bg) : 'outlined')).join(' then ')} (${b[0].h}px, ${rad(b[0].r)})`
    }
    if (acts) words.push(acts)
    const head = `${s.H?.align === 'centre' ? 'centred' : s.H ? 'left-aligned' : 'no headline'}${s.split ? `, ${s.split}` : ''}`
    // a fine pattern behind it (dots, grid lines) is part of the ground, not a picture
    const pat = s.pattern ? `${s.pattern.kind === 'dots' ? 'a fine dotted grid' : s.pattern.kind === 'grid lines' ? 'fine grid lines' : s.pattern.kind === 'stripes' ? 'fine stripes' : s.pattern.kind}${s.pattern.tile ? ` (${s.pattern.tile}px tile` : ''}${s.pattern.c ? `${s.pattern.tile ? ', ' : ' ('}${nm(s.pattern.c)}` : ''}${s.pattern.tile || s.pattern.c ? ')' : ''} behind it` : ''
    for (const it of [s.items, s.items2, s.cells].filter(Boolean)) {
      const I = it.inner || {}, lk = looksOf(it.looks)
      const photo = I.media === 'picture' && it.over
      const inn = it.inner && !it.logo ? [I.logo && 'a logo', I.stat && `a ${step(I.stat)} stat numeral`, I.title >= 16 && !(I.stat && I.title === I.stat) && `a ${step(I.title)}${I.tone2 ? ' two-tone' : ''} title`, I.arrow && 'an arrow button', !I.arrow && I.button && 'a button', I.ui ? (it.pic ? `product UI laid over a photo${lk ? ` (${lk})` : ''}` : 'product UI inside') : I.media === 'canvas' ? 'a drawn canvas filling it' : I.media === 'video' ? 'a video inside' : photo ? `a photo behind the words${lk ? ` (${lk})` : ''}` : it.pic && `a picture inside${lk ? ` (${lk})` : ''}`].filter(Boolean) : []
      const kind = it.logo ? 'logo cells' : photo ? 'photo cards' : I.media && I.title ? 'cards' : it.pic ? 'picture cards' : 'boxes'
      const face = `${rad(it.r)}${it.bg && parse(it.bg)?.[3] > 0.05 && !photo ? `, ${nm(it.bg)}` : ''}${it.border ? `, ${it.border.replace(/rgba?\([^)]+\)/, (c) => nm(c))} line` : ''}${it.rules ? `, divided by ${it.gap}px ${nm(it.rules)} rules` : ''}${it.shadow ? ', a shadow' : ''}`
      const logoBit = it.logo ? `; each holds one ${it.grey ? 'grey ' : ''}logo${it.dim ? ` at ${Math.round(it.dim * 100)}% opacity` : ''}` : ''
      if (it.deck) { bits.push(`${it.n} ${kind} stacked in a carousel deck that slides sideways, the front one ${it.w}×${it.h}, ${face}${inn.length ? `; each holds ${inn.join(', ').replace(/, ([^,]*)$/, ' and $1')}` : ''}`); continue }
      bits.push(`${it.n} ${kind}${it.row > 1 && it.row < it.n ? `, ${it.row} a row` : it.row === it.n ? ' in a row' : ''}, ${it.w}×${it.h}${it.rules ? '' : it.gap ? `, ${it.gap}px apart` : it.row > 1 ? ', touching' : ''}, ${face}${it.big >= 32 && !inn.length && !it.logo ? `, ${step(it.big)} figures on them` : ''}${logoBit}${inn.length ? `; each holds ${inn.join(', ').replace(/, ([^,]*)$/, ' and $1')}` : ''}`)
    }
    if (s.logos) bits.push(`${s.logos.n} logos${s.logos.rows > 1 ? ` in ${s.logos.rows} rows` : ' in a row'}${s.logos.cell ? `, each in a cell${s.logos.cell.border ? ` with a ${s.logos.cell.border.replace(/rgba?\([^)]+\)/, (c) => nm(c))} line` : ''}${s.logos.cell.r ? ` and ${s.logos.cell.r}px corners` : ''}` : ''}${s.logos.grey ? ', greyed' : ''}`)
    // pictures by where they sit against the words, never by the share they cover (a share reads as a picture behind everything)
    const pl = s.place
    if (pl) {
      const what = pl?.panel ? `${pl.panel.n <= 1 ? `one ${pl.video ? 'video' : 'picture'}` : pl.panel.n + ' pictures'} inside a ${pl.panel.bg ? nm(pl.panel.bg) + ' ' : ''}panel with ${rad(pl.panel.r)}${pl.panel.border ? `, ${pl.panel.border.replace(/rgba?\([^)]+\)/, (c) => nm(c))} line` : ''}, ${inset(pl.panel.x, pl.panel.w)}${pl.panel.pad ? `, the picture ${pl.panel.pad}px in from its edge` : ''}`
        : pl?.run ? `a row of ${pl.n} pictures running off both edges`
        : `${pl.n === 1 ? `one ${pl?.video ? 'video' : 'picture'}, ` : pl.n + ' pictures, the biggest '}${pl ? `${pl.w}×${pl.h}${pl.r ? ` with ${rad(pl.r)}` : ''}, ${inset(pl.x, pl.w)}` : ''}`
      const lk = looksOf(pl.looks)
      bits.push(`${what}${pl?.rel ? `, ${pl.rel}` : ''}${lk ? ` (${lk})` : ''}`)
    }
    for (const x of s.strips || []) bits.push(`${x.at === 'under' ? 'under it, ' : x.at === 'bottom' ? 'along its bottom, ' : x.at === 'top' ? 'along its top, ' : ''}a ${x.h}px strip${x.bg ? ` on ${nm(x.bg)}` : ''}${x.moving ? ' that moves sideways' : ''}: ${x.label.fs ? step(x.label.fs) + ' ' : ''}${x.label.mono ? 'mono ' : ''}${x.label.upper ? 'caps ' : ''}labels, each with a number${x.chip ? ` in a ${x.chip.bg ? nm(x.chip.bg) + ' ' : ''}chip${x.chip.r ? ` (${rad(x.chip.r)})` : ''}` : ''}, ${x.pairs} of them`)
    out.push(`${i + 1}. ${s.h}px on ${where}${pat ? `, ${pat}` : ''}; ${head}${words.length ? ': ' + words.join(' → ') : ''}${bits.length ? '; ' + bits.join('; ') : ''}`)
  }
  return out
}
