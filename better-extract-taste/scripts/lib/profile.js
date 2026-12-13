// The fuller profile: capture.profile (PROFILE, RESP, FOCUSED, FIELD, SCHEME in inpage.js) → a structured profile, the drafted
// signature moves, and the taste.md sections that carry them. Everything here is measured; what cannot be measured is left out
// or said to be unmeasured, never guessed.
import { parse, hex, contrast, light, chroma, dist, over, oklab } from './color.js'
import { cleanFamily, shadowNote, roundShadow } from './model.js'
import { navLine, sectionLines } from './outline.js'

const r2 = (v) => Math.round(v * 100) / 100
const pctOf = (a, b) => (b ? Math.round((a / b) * 100) : 0)
const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] }
/** "rgba(255, 255, 255, 0.08)" → "#ffffff14"-free text: a hex, with its alpha as a percentage when it has one */
const VENDOR = /^--(fides|ot|onetrust|osano|didomi|cky|cc|cmp|truste|usercentrics|uc|klaro|iubenda|cookie|consent|intercom|hs|hubspot|drift|zendesk|crisp|grecaptcha|recaptcha|tw)-/i
export const colText = (c) => { const p = parse(c); if (!p) return String(c || ''); const a = p[3] ?? 1; return a < 0.005 ? 'transparent' : a < 0.995 ? `${hex(p)} at ${Math.round(a * 100)}%` : hex(p) }
const solidOn = (c, g) => { const p = parse(c); if (!p) return null; return (p[3] ?? 1) < 1 ? over(p, g) : p.slice(0, 3) }

const VERBS = new Set('get start try sign log book request contact talk see view explore learn read watch download install buy shop order join create build make go open discover find browse compare schedule apply subscribe upgrade claim chat ask call meet register reserve play listen visit use deploy launch ship plan manage sell send save switch continue begin join enter check let take'.split(' '))
const NAMED = [[1.2, 'minor third'], [1.25, 'major third'], [1.333, 'perfect fourth'], [1.414, 'augmented fourth'], [1.5, 'perfect fifth'], [1.618, 'golden ratio']]

/** one URL capture → its profile (null when the capture predates PROFILE) */
export function profileOf(cap, d) {
  const p = cap.profile
  if (!p) return null
  const dg = cap.digest || {}
  const g = d.palette.find((c) => c.role === 'ground'), G = g?.rgb || [255, 255, 255]
  const by = (r) => d.palette.find((c) => c.role === r)
  return { type: typeDetail(p, d), colour: colourRoles(p, d, G, by), scheme: schemeOf(p, G), layout: layoutOf(p, dg, d), comp: componentsOf(p, dg, d, G), voice: voiceOf(p, cap, d), access: accessOf(p), outline: p.outline || null }
}

/* ---------- type ---------- */
function typeDetail(p, d) {
  const T = p.type || {}
  const face = (fam) => d.fonts[fam]?.swap || fam
  // pairing: which face does what (two source names that swap to one face share a row)
  const groups = new Map()
  for (const t of d.type) { const k = face(t.fam); const e = groups.get(k) || { face: k, source: d.fonts[t.fam]?.kept ? null : d.fonts[t.fam]?.source || null, kind: d.fonts[t.fam]?.kind || 'sans', roles: [] }; e.roles.push(t.role); groups.set(k, e) }
  const pairing = [...groups.values()]
  // weights in use per family, by share of its characters; a weight between the hundreds means a variable axis
  const wf = new Map()
  for (const x of T.weights || []) { const [f, w] = String(x.v).split('|'); const k = cleanFamily(f); const e = wf.get(k) || { fam: k, raw: f, total: 0, list: [] }; e.total += x.n; e.list.push({ w: +w, n: x.n }); wf.set(k, e) }
  const weights = [...wf.values()].filter((e) => d.type.some((t) => t.fam === e.fam)).map((e) => ({ fam: e.fam, face: face(e.fam), variable: e.list.some((x) => x.w % 100) || /variable|\bvf\b/i.test(e.raw), list: e.list.filter((x) => x.n / e.total >= 0.01).sort((a, b) => a.w - b.w).map((x) => ({ w: x.w, share: pctOf(x.n, e.total) })) }))
  // OpenType features per role: what the role's own characters mostly carry
  const styleN = new Map((T.styleN || []).map((s) => [s.v, s.n]))
  const feats = d.type.map((t) => {
    const hits = (T.feats || []).map((f) => { const [fa, sz, w, ...rest] = String(f.v).split('|'); return { fam: cleanFamily(fa), size: +sz, w: +w, f: rest.join('|'), n: f.n, key: [fa, sz, w].join('|') } }).filter((f) => f.fam === t.fam && Math.abs(f.size - t.size) < 0.15 && f.w === t.weight)
    const best = hits.sort((a, b) => b.n - a.n)[0]
    return best && best.n / (styleN.get(best.key) || best.n) >= 0.5 ? { role: t.role, f: best.f } : null
  }).filter(Boolean)
  const opszOff = (T.opsz || []).map((x) => cleanFamily(String(x.v).split('|')[0]))
  const opszSet = (T.fvs || []).filter((x) => /opsz/.test(x.v)).map((x) => ({ fam: cleanFamily(String(x.v).split('|')[0]), v: String(x.v).split('|').slice(1).join('|'), size: x.size }))
  const axes = (T.fvs || []).filter((x) => !/opsz/.test(x.v)).map((x) => ({ fam: cleanFamily(String(x.v).split('|')[0]), v: String(x.v).split('|').slice(1).join('|') }))
  // measure: characters a line in running text, weighted by characters
  const ms = (T.measure || []).flatMap((m) => Array(Math.max(1, Math.round(m.n / 40))).fill(m))
  const cpl = ms.length >= 3 ? { ch: median(ms.map((m) => +m.v)), px: median(ms.map((m) => m.px)), lo: ms.map((m) => +m.v).sort((a, b) => a - b)[Math.floor(ms.length * 0.2)], hi: ms.map((m) => +m.v).sort((a, b) => a - b)[Math.floor(ms.length * 0.8)], n: (T.measure || []).reduce((s, m) => s + m.n, 0) } : null
  // the scale: sizes at and above body that carry text, against named ratios
  const body = d.type.find((t) => t.role === 'body')
  const sizes = [...new Set((T.styleN || []).filter((s) => s.n >= 30).map((s) => Math.round(+String(s.v).split('|')[1])))].filter((s) => body && s > body.size).sort((a, b) => a - b)
  let ratio = null
  if (body && sizes.length >= 2) {
    const fit = (r) => sizes.reduce((e, s) => { const k = Math.max(1, Math.round(Math.log(s / body.size) / Math.log(r))); return e + (k > 8 ? 1 : Math.abs(s - body.size * r ** k) / s) }, 0) / sizes.length
    const best = NAMED.map(([r, name]) => ({ r, name, e: fit(r) })).sort((a, b) => a.e - b.e)[0]
    ratio = { steps: [Math.round(body.size), ...sizes], named: best.e < 0.025 && sizes.length >= 3 ? best : null }
  }
  const disp = d.type.find((t) => t.role === 'display') || d.type.find((t) => t.role === 'heading')
  const rhythm = Object.entries(T.rhythm || {}).filter(([, e]) => e.m >= 2 && e.size).map(([tag, e]) => ({ tag, n: e.n, size: Math.round(e.size), above: e.above, below: e.below })).sort((a, b) => a.tag.localeCompare(b.tag))
  return { pairing, weights, feats, opszOff: [...new Set(opszOff)], opszSet, axes, cpl, ratio, jump: body && disp ? r2(disp.size / body.size) : null, rhythm }
}

/* ---------- colour ---------- */
function colourRoles(p, d, G, by) {
  const C = p.colour || {}
  const roles = []
  // each colour against what it mostly sits on (the contrast pairs say), else the ground
  const onOf = (s) => { const hit = (C.pairs || []).map((x) => { const [fg, bg] = String(x.v).split('|'); return { fg: parse(fg), bg: parse(bg), n: x.n } }).filter((x) => x.fg && x.bg && dist(x.fg.slice(0, 3), s) < 0.03).sort((a, b) => b.n - a.n)[0]; return hit ? hit.bg.slice(0, 3) : G }
  const put = (role, css, where, src, bgc) => { const s = solidOn(css, G); if (!s) return; const on = bgc || onOf(s); roles.push({ role, css: colText(css), hex: hex(s), on: hex(on), ratio: r2(contrast(s, on)), where, ...(src && { src }) }) }
  const ink = by('ink'), soft = by('ink-soft')
  if (ink) put('text', ink.css, 'headings, body')
  if (soft) put('muted', soft.css, 'secondary text')
  // links: the colour links in running text carry, else the digest's commonest link colour that is not the ink
  const il = (C.inlineLinks || [])[0]
  const linkC = il ? String(il.v).split('|')[0] : (cap0(d) || null)
  if (linkC) { const [c, deco, , off] = il ? String(il.v).split('|') : [linkC, '', '', '']; put('link', c, il ? `in running text${/underline/.test(deco) ? `, underlined${off && off !== 'auto' ? ' ' + off + ' below' : ''}` : ', no underline'}` : 'links') }
  // action: the filled control that stands out most
  const act = (d.controls || []).filter((c) => c.kind === 'filled').map((c) => ({ c, s: solidOn(c.style.bg, G) })).filter((x) => x.s).sort((a, b) => contrast(b.s, G) - contrast(a.s, G))[0]
  if (act) put('action', act.c.style.bg, `primary button fill, ${colText(act.c.style.color)} text on it (${r2(contrast(solidOn(act.c.style.color, act.s) || [0, 0, 0], act.s))}:1)`, null, onOf(act.s))
  // success, warning, danger, info: only where the CSS names one, and only a real hue
  const SEM = { success: /success|positive|(^|-)valid/i, warning: /warn|caution/i, danger: /danger|error|destructive|critical|negative|invalid/i, info: /(^|-)info($|-)|notice/i }
  const weak = /bg|background|border|subtle|light|muted|hover|active|surface|soft|weak|tint|fill|50\b|100\b|200\b|300\b|alpha|a\d|shadow|ring|focus|outline/i
  for (const [role, re] of Object.entries(SEM)) {
    // a consent manager's or chat widget's variables (--fides-…-error-color) are the vendor's colours, not the site's
    const hit = (C.semantic || []).filter((s) => re.test(s.name) && !VENDOR.test(s.name) && !(role === 'success' && /invalid/i.test(s.name))).map((s) => ({ ...s, p: parse(s.v) })).filter((s) => s.p && (s.p[3] ?? 1) > 0.8 && chroma(s.p) >= 0.05).sort((a, b) => (weak.test(a.name) - weak.test(b.name)) || a.name.length - b.name.length)[0]
    if (hit) put(role, hit.v, 'named in CSS', hit.name)
  }
  // contrast pairs, most text first, and the share of text below WCAG AA
  const pm = new Map()
  for (const x of C.pairs || []) { const [fg, bg] = String(x.v).split('|'); const k = fg + '|' + bg; const e = pm.get(k) || { fg, bg, n: 0, ratio: x.ratio, large: 0 }; e.n += x.n; if (x.large) e.large += x.n; pm.set(k, e) }
  const known = Math.max(1, (C.textChars || 0) - (C.unknownChars || 0))
  const pairs = [...pm.values()].sort((a, b) => b.n - a.n).slice(0, 6).map((e) => ({ fg: colText(e.fg), bg: colText(e.bg), ratio: e.ratio, share: pctOf(e.n, known), level: e.ratio >= 7 ? 'AAA' : e.ratio >= 4.5 ? 'AA' : e.ratio >= 3 ? (e.large >= e.n / 2 ? 'AA large' : 'fails AA') : 'fails' }))
  const fails = (C.fails || []).slice(0, 3).map((e) => { const [fg, bg] = String(e.v).split('|'); return { fg: colText(fg), bg: colText(bg), ratio: e.ratio, size: Math.round(e.size), share: pctOf(e.n, known) } })
  const gradients = gradientsOf(C.gradients || [])
  const sel = C.selection && (C.selection.bg || C.selection.color) ? { bg: C.selection.bg ? colText(C.selection.bg) : '', color: C.selection.color ? colText(C.selection.color) : '' } : null
  return { roles, pairs, fails, failShare: pctOf(C.failChars || 0, known), unknown: pctOf(C.unknownChars || 0, C.textChars || 1), gradients, gradText: (C.gradText || 0) > 0, gradHead: (C.gradHead || 0) >= 3 && (C.gradHead || 0) >= (C.gradText || 0) * 0.25, gradHeadline: (C.gradH12 || 0) >= 3, gradSize: C.gradSize || 0, masks: C.masks || 0, selection: sel }
}
const cap0 = (d) => null

/** "linear-gradient(180deg, rgb(…) 0%, rgba(…) 100%)" → { kind, angle, stops: [{c, at}] } */
export function parseGradient(s) {
  const m = String(s).match(/^(repeating-)?(linear|radial|conic)-gradient\((.*)\)$/s)
  if (!m) return null
  const parts = m[3].split(/,(?![^(]*\))/).map((x) => x.trim())
  let angle = m[2] === 'linear' ? '180deg' : m[2] === 'radial' ? 'ellipse' : 'from 0deg'
  if (parts[0] && !/^(rgba?|#|hsl|color|transparent)/.test(parts[0])) {
    const a = parts.shift()
    const TO = { 'to top': '0deg', 'to right': '90deg', 'to bottom': '180deg', 'to left': '270deg', 'to top right': '45deg', 'to right top': '45deg', 'to bottom right': '135deg', 'to right bottom': '135deg', 'to bottom left': '225deg', 'to left bottom': '225deg', 'to top left': '315deg', 'to left top': '315deg' }
    angle = TO[a] || (/turn$/.test(a) ? Math.round(parseFloat(a) * 360) + 'deg' : /rad$/.test(a) ? Math.round((parseFloat(a) * 180) / Math.PI) + 'deg' : a.replace(/\s+at\s+.*$/, '').trim() || angle)
  }
  const stops = parts.map((x) => { const c = (x.match(/rgba?\([^)]+\)|#[0-9a-f]{3,8}|transparent/i) || [])[0]; const at = (x.replace(c || '', '').match(/-?[\d.]+(%|px)/) || [])[0] || ''; return c ? { c: c === 'transparent' ? 'rgba(0, 0, 0, 0)' : c, at } : null }).filter(Boolean)
  return { kind: (m[1] || '') + m[2], angle, stops }
}
function gradientsOf(list) {
  const out = []
  for (const g of list) {
    // only the first layer of a stack; a gradient whose stops are all clear paints nothing
    const first = String(g.v).split(/,(?![^(]*\))(?=\s*(?:repeating-)?(?:linear|radial|conic)-gradient)/)[0].trim()
    const q = parseGradient(first)
    if (!q || q.stops.length < 2 || q.stops.every((s) => (parse(s.c)?.[3] ?? 1) < 0.03)) continue
    const key = q.kind + q.stops.map((s) => colText(s.c)).join()
    const e = out.find((o) => o.key === key)
    if (e) { e.n += g.n; e.where.add(g.where); continue }
    out.push({ key, ...q, n: g.n, where: new Set([g.where]) })
  }
  // a real colour blend: two opaque stops that differ, not a fade to clear or a hard stop
  const blend = (o) => { const op = o.stops.filter((s) => (parse(s.c)?.[3] ?? 1) >= 0.6); const ps = op.map((s) => parse(s.c)); return op.length >= 2 && new Set(o.stops.map((s) => s.at)).size === o.stops.length && ps.some((a, i) => ps.some((b, j) => j > i && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 60)) }
  return out.sort((a, b) => b.n - a.n).slice(0, 4).map((o) => ({ kind: o.kind, angle: o.angle, blend: blend(o), stops: o.stops.map((s) => ({ c: colText(s.c), at: s.at })), css: `${o.kind}-gradient(${/^(linear|repeating-linear)$/.test(o.kind) ? o.angle + ', ' : ''}${o.stops.map((s) => `${hexA(s.c)}${s.at ? ' ' + s.at : ''}`).join(', ')})`, where: [...o.where] }))
}
const hexA = (c) => { const p = parse(c); if (!p) return c; const a = p[3] ?? 1; return a < 0.995 ? `rgba(${p.slice(0, 3).map(Math.round).join(', ')}, ${r2(a)})` : hex(p) }

/* ---------- the other colour scheme ---------- */
function schemeOf(p, G) {
  const s = p.scheme || {}, sc = p.schemes || {}
  const rules = { dark: s.darkRules || 0, light: s.lightRules || 0, toggles: (s.toggles || []).map((t) => String(t.v).replace(/\|light$/, '')), declared: s.declared || 'normal' }
  if (!sc.alt) return { from: sc.from || (light(G) < 0.5 ? 'dark' : 'light'), alt: null, rules, unreadable: p.unreadable || 0 }
  const a = sc.alt, ag = parse(a.ground)?.slice(0, 3) || [0, 0, 0]
  const inks = (a.ink || []).map((x) => ({ css: x.v, s: solidOn(x.v, ag), n: x.n })).filter((x) => x.s)
  const tot = inks.reduce((t, x) => t + x.n, 0) || 1
  const major = inks.filter((x) => x.n / tot >= 0.1 && contrast(x.s, ag) >= 3)
  const ink = major.sort((x, y) => contrast(y.s, ag) - contrast(x.s, ag))[0] || inks[0]
  const soft = inks.filter((x) => x !== ink && contrast(x.s, ag) >= 2.2 && (!ink || contrast(x.s, ag) < contrast(ink.s, ag)) && (!ink || dist(x.s, ink.s) > 0.04) && chroma(x.s) < 0.06).sort((x, y) => y.n - x.n)[0]
  const surf = (a.fill || []).map((x) => ({ css: x.v, s: parse(x.v) })).find((x) => x.s && (x.s[3] ?? 1) > 0.85 && dist(x.s.slice(0, 3), ag) > 0.012 && Math.abs(light(x.s) - light(ag)) < 0.1 && chroma(x.s) < 0.05)
  const line = (a.line || []).map((x) => x.v).find((v) => { const q = solidOn(v, ag); return q && Math.abs(light(q) - light(ag)) >= 0.02 })
  const pal = [['ground', a.ground], ['surface', surf?.css], ['ink', ink?.css], ['ink-soft', soft?.css], ['line', line]].filter(([, v]) => v).map(([role, v]) => ({ role, css: hexA(v) }))
  return { from: sc.from, to: sc.from === 'dark' ? 'light' : 'dark', via: sc.via, alt: pal, rules, unreadable: p.unreadable || 0 }
}

/* ---------- layout ---------- */
function layoutOf(p, dg, d) {
  const L = p.layout || {}
  const col = (dg.cols || []).map((c) => { const [k, gp] = String(c.v).split('|').map(Number); return { k, g: gp, n: c.n } }).sort((a, b) => b.n - a.n || b.k - a.k)[0]
  const contain = (L.contain || []).map((c) => { const [w, pad] = String(c.v).split('|').map(Number); return { w, pad, n: c.n } }).filter((c) => c.w >= 560).sort((a, b) => b.n - a.n)[0] || null
  // breakpoints: each width once, min and max together, the ones more than one rule uses
  const bm = new Map()
  for (const b of L.bps || []) { const [v, k] = String(b.v).split('|'); const w = +v; const e = bm.get(w) || { w, min: 0, max: 0 }; e[k] += b.n; bm.set(w, e) }
  // 767 and 768 are one breakpoint written two ways
  const merged = []
  for (const e of [...bm.values()].sort((a, b) => a.w - b.w)) { const l = merged.at(-1); if (l && e.w - l.w <= 1) { l.min += e.min; l.max += e.max; if (e.min + e.max > l.min + l.max) l.w = e.w } else merged.push({ ...e }) }
  const total = merged.reduce((s, e) => s + e.min + e.max, 0)
  const bps = merged.filter((e) => e.min + e.max >= Math.max(2, total * 0.02)).sort((a, b) => a.w - b.w)
  const dir = total ? (merged.reduce((s, e) => s + e.min, 0) / total >= 0.6 ? 'mobile-first (min-width)' : merged.reduce((s, e) => s + e.max, 0) / total >= 0.6 ? 'desktop-first (max-width)' : 'both min- and max-width') : ''
  const widths = (p.widths || []).filter((w) => !w.error).sort((a, b) => a.vw - b.vw)
  const secs = L.sections || []
  const sec = secs.length >= 3 ? { n: secs.length, h: median(secs.map((s) => s.h)), pad: median(secs.map((s) => Math.max(s.pt, s.pb)).filter((v) => v > 0)) || null, bands: secs.filter((s) => s.band).length } : null
  const den = L.density || {}
  // the content edges measured on the page win over a max-width tally (a 1090px rule can sit inside a 1312px container)
  const edges = p.outline?.content || null
  return { col: col && col.k >= 2 ? col : null, contain, edges, width: d.space?.width || null, bps, dir, total, widths, sec, density: den.text != null ? { text: Math.round(den.text * 100), media: Math.round(den.media * 100), empty: Math.max(0, 100 - Math.round(den.text * 100) - Math.round(den.media * 100)) } : null, container: L.containerRules || 0, errors: (p.widths || []).filter((w) => w.error).map((w) => w.vw) }
}

/* ---------- components ---------- */
function componentsOf(p, dg, d, G) {
  const C = p.comp || {}
  const sum = (l) => (l || []).reduce((s, x) => s + x.n, 0)
  const inv = { buttons: sum(C.btns), 'button styles': (C.btns || []).length, links: C.links || 0, inputs: sum(C.inputs), cards: sum(C.cards), tags: sum(C.tags), tabs: C.tabs?.tabs || 0, lists: C.lists?.n || 0 }
  const btns = (C.btns || []).slice(0, 4).map((b) => { const [bg, color, border, radius, h, fs, w] = String(b.v).split('|'); return { bg: colText(bg), color: colText(color), border: border === 'none' ? 'none' : border.replace(/rgba?\([^)]+\)/, (m) => colText(m)), radius, h: +h, fs: +fs, w: +w, n: b.n } })
  // states of the controls hovered and pressed on the first screen, with the focus ring the keyboard showed
  const ring = focusRing(p.focus || [])
  const states = (d.controls || []).slice(0, 4).map((c) => ({
    kind: c.kind + (c.nav ? ', nav' : ''),
    rest: c.kind === 'link' ? `${colText(c.style.color)}${c.style.deco === 'underline' ? ', underlined' : ''}` : `${colText(c.style.bg)} fill, ${colText(c.style.color)} text${/^0px/.test(c.style.border) ? '' : ', ' + c.style.border.replace(/rgba?\([^)]+\)/, (m) => colText(m))}`,
    hover: Object.entries(c.hover || {}).map(([k, v]) => `${({ backgroundColor: 'fill', color: 'text', borderTopColor: 'border', boxShadow: 'shadow', textDecorationLine: 'underline', opacity: 'opacity', transform: 'transform', filter: 'filter' })[k] || k} → ${/color/i.test(k) ? colText(v) : k === 'boxShadow' ? (v === 'none' ? 'none' : shadowNote(v)) : String(v).slice(0, 40)}`).join(', ') || 'no change',
    press: Object.keys(c.press || {}).length ? Object.entries(c.press).map(([k, v]) => (k === 'transform' || k === 'scale' ? `scale ${String(v).match(/matrix\(([\d.]+)/)?.[1] ? r2(+String(v).match(/matrix\(([\d.]+)/)[1]) : v}` : `${k === 'backgroundColor' ? 'fill' : k} → ${/color/i.test(k) ? colText(v) : String(v).slice(0, 30)}`)).join(', ') : 'same as hover',
  }))
  const f = p.field
  const field = (C.inputs || [])[0] ? (() => { const [h, radius, border, bg, fs] = String(C.inputs[0].v).split('|'); return { h: +h, radius, border: border === 'none' ? 'none' : border.replace(/rgba?\([^)]+\)/, (m) => colText(m)), bg: colText(bg), fs: +fs, focus: f && f.changed.length ? f.changed.map((k) => `${k} → ${String(f.on[k]).replace(/rgba?\([^)]+\)/g, (m) => colText(m)).slice(0, 60)}`).join(', ') : f ? 'no visible change' : '', placeholder: f?.placeholder ? colText(f.placeholder) : '' } })() : null
  const il = (p.colour?.inlineLinks || [])[0]
  const link = il ? (() => { const [c, deco, thick, off, w] = String(il.v).split('|'); return { color: colText(c), underline: /underline/.test(deco), thick, off, w: +w } })() : null
  const nav = C.nav ? { ...C.nav, bg: colText(C.nav.bg), line: C.nav.line ? C.nav.line.replace(/rgba?\([^)]+\)/, (m) => colText(m)) : '' } : null
  const tabs = C.tabs && C.tabs.tabs ? { n: C.tabs.tabs, selected: Object.entries(C.tabs.selected || {}).map(([k, v]) => `${({ color: 'text', backgroundColor: 'fill', borderBottomColor: 'underline', borderBottomWidth: 'underline width', fontWeight: 'weight', boxShadow: 'shadow' })[k] || k} ${/color/i.test(k) ? colText(v) : String(v).slice(0, 30)}`).join(', ') } : null
  const disabled = (C.disabled || [])[0] ? (() => { const [op, color, bg, cur] = String(C.disabled[0].v).split('|'); return { op: +op, color: colText(color), bg: colText(bg), cursor: cur, n: sum(C.disabled) } })() : null
  // scales: corners, borders and elevation as the page uses them
  const radii = [...new Map((dg.radius || []).map((r) => { const v = parseFloat(String(r.v).split('|').pop()); return [v >= 900 || (r.h && v >= r.h / 2 - 0.5) ? 999 : Math.round(v), 0] })).keys()]
  const rc = new Map()
  for (const r of dg.radius || []) { const v = parseFloat(String(r.v).split('|').pop()); const k = v >= 900 || (r.h && v >= r.h / 2 - 0.5) ? 999 : Math.round(v); rc.set(k, (rc.get(k) || 0) + r.n) }
  const radius = [...rc].filter(([, n]) => n >= 2).sort((a, b) => a[0] - b[0]).map(([v, n]) => ({ v, n }))
  void radii
  const borders = (dg.lines || []).slice(0, 4).map((l) => { const [w, c] = String(l.v).split('|'); return { w, c: colText(c), n: l.n } })
  const blurOf = (s) => Math.max(0, ...String(s).split(/,(?![^(]*\))/).map((x) => (x.replace(/rgba?\([^)]+\)/, '').match(/-?[\d.]+px/g) || []).map(parseFloat)[2] || 0))
  const shadows = (dg.shadow || []).map((x) => ({ ...x, v: String(x.v || '').split(/,(?![^(]*\))/).filter((q) => !/inset/.test(q)).join(',').trim() })).filter((x) => x.v && /\d+px \d+px/.test(x.v)).map((x) => ({ ...x, v: roundShadow(x.v) })).map((x) => ({ css: x.v, note: shadowNote(x.v), blur: blurOf(x.v), n: x.n })).sort((a, b) => a.blur - b.blur).filter((x, i, a) => a.findIndex((y) => y.note === x.note) === i).slice(0, 4)
  return { inv, btns, states, ring, field, link, nav, tabs, lists: C.lists || null, disabled, radius, borders, shadows, icons: iconsOf(p.icons || {}), images: imagesOf(p.images || {}, dg) }
}

/** the commonest visible keyboard focus style */
function focusRing(list) {
  if (!list.length) return null
  const vis = list.filter((f) => f.visible)
  const k = new Map()
  for (const f of vis) { const key = f.on.outline !== 'none' ? `${f.on.outline.replace(/rgba?\([^)]+\)/, (m) => colText(m))}, offset ${f.on.offset}` : f.changed.includes('shadow') ? `ring by box-shadow ${shadowNote(f.on.shadow)}` : f.changed.map((c) => c).join(', ') + ' change'; k.set(key, (k.get(key) || 0) + 1) }
  const top = [...k].sort((a, b) => b[1] - a[1])[0]
  return { seen: list.length, visible: vis.length, style: top ? top[0] : null, skip: list.some((f) => f.skip) }
}

function iconsOf(I) {
  const tot = (I.kind || []).reduce((s, x) => s + x.n, 0)
  if (tot < 3) return null
  const kind = (I.kind || [])[0]
  const st = (I.stroke || [])[0]
  const fams = (I.fam || []).filter((f) => f.v !== 'custom')
  const famTop = fams[0] && fams[0].n / tot >= 0.6 ? fams[0].v : null
  return { n: tot, kind: kind.v, share: pctOf(kind.n, tot), stroke: st ? { w: +String(st.v).split('|')[0], grid: +String(st.v).split('|')[1] } : null, size: (I.size || [])[0]?.v ?? null, sizes: (I.size || []).slice(0, 3).map((s) => s.v), family: famTop || (fams.length ? null : 'custom (no known set)'), mixed: !famTop && fams.length ? fams.map((f) => `${f.v} ${f.n}`).join(', ') : null }
}

function imagesOf(I, dg) {
  if (!I.n) return { n: 0 }
  const picR = (dg.picR || [])[0]
  return { n: I.n, ratios: (I.ratio || []).slice(0, 3).map((r) => `${r.v} (${r.n})`), fit: (I.fit || [])[0]?.v || 'fill', cropped: I.cropped || 0, radius: picR ? (picR.v === 999 ? 'round' : picR.v + 'px') : null, fx: (I.fx || []).map((f) => `${f.v} (${f.n})`), overlays: I.overlays || 0, grain: !!I.grain }
}

/* ---------- voice ---------- */
function voiceOf(p, cap, d) {
  const heads = (p.heads || []).map((h) => h.t)
  const caseOf = (t) => { const w = t.split(/\s+/).filter((x) => /^[A-Za-z]/.test(x)); const caps = w.filter((x) => /^[A-Z]/.test(x)).length; return t === t.toUpperCase() && /[A-Z]/.test(t) ? 'upper' : t === t.toLowerCase() ? 'lower' : w.length > 2 && caps / w.length > 0.7 ? 'title' : 'sentence' }
  const mode = (a) => { const m = new Map(); for (const x of a) m.set(x, (m.get(x) || 0) + 1); return [...m].sort((x, y) => y[1] - x[1])[0]?.[0] }
  const hw = heads.map((h) => h.split(/\s+/).length)
  const headlines = heads.length >= 2 ? { n: heads.length, words: median(hw), lo: Math.min(...hw), hi: Math.max(...hw), casing: mode(heads.map(caseOf)), period: heads.filter((h) => /\.$/.test(h)).length, question: heads.filter((h) => /\?$/.test(h)).length, split: heads.filter((h) => /\.\s+\S/.test(h)).length } : null
  // actions: boxed buttons and nav links
  const ctas = (p.comp?.ctas || []).filter((c) => c.boxed && !c.nav)
  const boxedAll = (p.comp?.ctas || []).filter((c) => c.boxed)
  const all = ctas.length >= 2 ? ctas : boxedAll.length >= 2 ? boxedAll : (p.comp?.ctas || [])
  const cw = all.map((c) => c.t.split(/\s+/).length)
  const first = (t) => t.toLowerCase().replace(/[^a-z\s]/g, '').trim().split(/\s+/)[0]
  const cta = all.length >= 2 ? { n: all.length, verb: all.filter((c) => VERBS.has(first(c.t))).length, words: median(cw), casing: mode(all.map((c) => caseOf(c.t))), arrow: all.filter((c) => c.arrow).length, punct: all.filter((c) => /[.!?]$/.test(c.t)).length } : null
  // tone from the page's sentences (counts only)
  const text = String(cap.text || '').replace(/\s+/g, ' ')
  const sents = text.split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/).map((x) => x.trim()).filter((x) => x.split(' ').length >= 3 && /[.!?]$/.test(x))
  let tone = null
  if (sents.length >= 4) {
    const rate = (re) => Math.round((sents.filter((x) => re.test(x)).length / sents.length) * 100)
    const words = text.split(/\s+/).filter((w) => /^[A-Za-z]+$/.test(w))
    tone = { sentences: sents.length, words: median(sents.map((x) => x.split(' ').length)), you: rate(/\b(you|your|you're)\b/i), we: rate(/\b(we|our|us|we're)\b/i), contractions: rate(/\b\w+'(re|s|t|ll|ve|d|m)\b|\b\w+’(re|s|t|ll|ve|d|m)\b/i), imperative: Math.round((sents.filter((x) => VERBS.has(first(x))).length / sents.length) * 100), bang: rate(/!$/), question: rate(/\?$/), wordLen: words.length ? r2(words.reduce((s, w) => s + w.length, 0) / words.length) : null, numbers: rate(/\d/) }
  }
  // reference only: a headline and two action labels, the source's own words (never built from: check fails five in a row)
  const ref = [heads[0] && heads[0].split(/\s+/).length <= 12 ? heads[0] : null, ...ctas.slice(0, 2).map((c) => c.t)].filter(Boolean)
  return { headlines, cta, tone, ref }
}

/* ---------- accessibility ---------- */
function accessOf(p) {
  const A = p.access || {}
  const phone = (p.widths || []).find((w) => w.vw === 390 && !w.error)
  const lm = Object.entries(A.landmarks || {}).filter(([, n]) => n > 0).map(([k]) => k)
  return { alt: A.alt || null, landmarks: lm, missing: ['header', 'nav', 'main', 'footer'].filter((k) => !lm.includes(k)), h1: A.h1 ?? null, skips: A.skips ?? 0, first: (A.levels || [])[0] ?? null, lang: A.lang || '', reduced: { css: A.reducedCss || 0, js: !!A.reducedJs }, tap: phone?.tap || null, overflow390: phone ? phone.overflow : null }
}

/* ---------- signature moves: what is most distinctive against common defaults ---------- */
export function signatureMoves(t) {
  const P = t.profile, out = []
  const role = (r) => t.palette.find((c) => c.role === r)
  const ty = (r) => t.type.find((x) => x.role === r)
  const face = (x) => (x ? t.fonts[x.fam]?.swap || x.fam : '')
  const kind = (x) => (x ? t.fonts[x.fam]?.kind : '')
  const g = role('ground'), ink = role('ink'), acc = role('accent')
  const disp = ty('display') || ty('heading'), body = ty('body'), label = ty('label')
  const add = (score, text) => { if (score > 0) out.push({ score, text }) }
  if (disp) {
    if (disp.ls <= -0.02) add(Math.min(1.4, Math.abs(disp.ls) * 30), `Display type tracked tight: ${disp.ls}em at ${disp.size}px`)
    if (disp.size >= 72) add(0.6 + (disp.size - 72) / 60, `Very large display type: ${disp.size}px, ${P?.type?.jump ? P.type.jump + '× the body size' : ''}`.replace(/, $/, ''))
    // light is under 400; 400 is regular, still a choice at display sizes where most sites go bold
    if (disp.size >= 40 && disp.weight < 400) add(0.9, `Big type set light: weight ${disp.weight} at ${disp.size}px`)
    else if (disp.size >= 40 && disp.weight <= 400) add(0.7, `Big type at a regular weight: ${disp.weight} at ${disp.size}px`)
    if (disp.weight >= 700 && disp.size >= 40) add(0.6, `Heavy display weight: ${disp.weight} at ${disp.size}px`)
    if (kind(disp) === 'serif' && body && kind(body) !== 'serif') add(1.2, `Serif headlines over a sans body`)
    if (disp.upper) add(1, `All-caps display type at ${disp.size}px`)
    if (disp.italic) add(1, 'Italic display type')
  }
  if (body && kind(body) === 'mono') add(1.3, 'Monospace body text')
  if (label && label.size <= 13 && (label.upper || label.ls >= 0.05)) add(0.7, `Small ${label.upper ? 'all-caps ' : ''}labels${label.ls >= 0.02 ? ` tracked +${label.ls}em` : ''}${kind(label) === 'mono' ? ' in mono' : ''}, ${label.size}px`)
  const bf = P?.type?.feats?.find((f) => f.role === 'body')
  if (bf && /"(ss|cv)\d\d"/.test(bf.f)) add(0.8, `Stylistic alternates on the body face: ${bf.f.match(/"(ss|cv)\d\d"/g).join(', ')}`)
  if (P?.type?.weights?.some((w) => w.list.some((x) => x.w % 100))) { const w = P.type.weights.find((x) => x.list.some((y) => y.w % 100)); add(0.5, `In-between weights from a variable axis: ${w.list.map((x) => x.w).join(', ')}`) }
  if (g && light(g.rgb) < 0.12) add(0.6, `Near-black ground ${g.hex}${ink ? ` with ${ink.hex} text` : ''}`)
  if (ink && g && chroma(ink.rgb) >= 0.04) add(1, `Coloured text: ${ink.hex} instead of black or white`)
  if (g && light(g.rgb) >= 0.5 && chroma(g.rgb) >= 0.02) add(0.9, `A tinted page ground ${g.hex}, not white`)
  if (acc && acc.share < 0.05 && chroma(acc.rgb) >= 0.1) add(0.7, `One saturated accent ${acc.hex} kept to ${Math.max(1, Math.round(acc.share * 100))}% of the page`)
  if (!acc) add(0.5, 'No accent colour: greys only')
  const grad = P?.colour?.gradients || []
  // a gradient on headlines is a signature; one on small product labels is a detail, claimed as one
  if (P?.colour?.gradHead) add(1.1, P.colour.gradHeadline || P.colour.gradHeadline == null ? 'Gradient-filled headline text' : `Gradient-filled display text${P.colour.gradSize ? ` at ${P.colour.gradSize}px` : ''}, not on headlines`)
  else if (P?.colour?.gradText && P.colour.gradSize) add(0.3, `Gradient-filled text on small labels (${P.colour.gradSize}px), never on headlines`)
  if (!P?.colour?.gradHead) { const g = grad.find((x) => x.blend && x.where.some((w) => w === 'sections' || w === 'cards')); if (g) add(0.7, `Colour-blended gradients on ${g.where.includes('sections') ? 'sections' : 'cards'}: ${g.stops.filter((s) => (parse(s.c)?.[3] ?? 1) >= 0.6).slice(0, 4).map((s) => hex(parse(s.c))).join(' → ')}`) }
  const sh = t.shape
  if (sh) {
    if (sh.control === 999) add(0.7, `Pill-shaped controls${sh.card ? `, ${sh.card}px cards` : ''}`)
    if (sh.control === 0 && sh.card === 0) add(0.9, 'Square corners everywhere: 0px on controls and cards')
    if (sh.card >= 20) add(0.7, `Large card corners: ${sh.card}px`)
    if (!sh.shadow && role('line')) add(0.4, 'Hairline 1px borders instead of shadows')
  }
  const nav = P?.comp?.nav
  if (nav?.blur) add(0.5, `Frosted top bar: ${nav.blur} behind it${/sticky|fixed/.test(nav.pos) ? ', stays on scroll' : ''}`)
  const sec = t.space?.section
  if (sec >= 160) add(0.8, `Very open section spacing: ${sec}px`)
  if (P?.type?.cpl?.ch && P.type.cpl.ch <= 55) add(0.6, `A narrow reading measure: ${P.type.cpl.ch} characters a line`)
  const im = P?.comp?.images
  // a treatment is the picture style when it is on a good share of the pictures, not on three textures among 23
  const fxN = (re) => +((im?.fx || []).find((x) => re.test(x))?.match(/\((\d+)\)$/)?.[1] || 0)
  const most = (k) => k >= 2 && k >= (im?.n || 0) * 0.3
  if (most(fxN(/greyscale/))) add(1.1, 'Greyscale pictures')
  if (most(fxN(/duotone/))) add(1, 'Duotone or blended pictures')
  if (im?.grain) add(0.9, 'A grain texture over the page')
  const v = P?.voice
  if (v?.headlines?.casing === 'lower') add(1, 'All-lowercase headlines')
  if (v?.headlines?.split >= 2) add(0.8, `Two-sentence headlines (${v.headlines.split} of ${v.headlines.n}): a statement, then a second line that explains`)
  else if (v?.headlines && v.headlines.period >= Math.max(2, v.headlines.n * 0.5)) add(0.8, `Headlines end with a full stop (${v.headlines.period} of ${v.headlines.n})`)
  const m = t.motion
  // motion that sets a site apart scores high: it is what a model leaves out when it only sees a screenshot
  const fx = m?.hoverFx || []
  const shuf = fx.find((x) => x.text?.kind === 'shuffle')
  if (shuf) add(1.5, `Letters shuffle on hover: ${shuf.text.steps} steps over ${shuf.text.duration}ms`)
  const slot = fx.find((x) => x.slot)
  if (slot) add(1.4, `Hovered rows part to open a ${slot.slot.em}em slot, ${slot.in?.duration}ms in`)
  const roll = fx.flatMap((x) => x.moves || []).find((v) => !v.img && v.props?.ty && Math.abs(v.props.ty[1] - v.props.ty[0]) >= 10)
  if (roll) add(0.8, `Hovered labels roll up out of sight, ${roll.in?.duration}ms ${roll.in?.easing}`)
  if (m?.intro && (m.intro.inner?.length || m.intro.text || m.intro.split || !/fades|cut/.test(m.intro.leave?.how || ''))) add(1.3, `An intro: a ${hex(parse(m.intro.fill) || [0, 0, 0])} curtain ${m.intro.leave?.how || 'leaves'} after ${(m.intro.total / 1000).toFixed(1)}s`)
  if (m?.smooth?.lerp) add(1.1, `Smooth, weighted scroll: lerp ${m.smooth.lerp}`)
  if (m?.cursor && !m.cursor.lagless) add(1.2, `A ${m.cursor.w ? m.cursor.w + 'px ' : ''}cursor follower that trails the pointer${m.cursor.blend ? ` with ${m.cursor.blend} blending` : ''}`)
  if (m?.trail) add(1.4, 'Pictures trail the pointer and fade')
  if ((m?.blend || []).length) { const b = m.blend[0], inv = /difference|exclusion/.test(b.mode); add(inv ? 1.2 : 0.6, `mix-blend-mode: ${b.mode} on the ${b.roles.join(' and ')}, so it ${inv ? 'inverts over' : 'mixes with'} what passes under`) }
  if ((m?.text || []).some((x) => /scramble/.test(x.kind || ''))) add(1, 'Text scrambles before it settles')
  if ((m?.marquee || []).length) add(0.9, 'A marquee that runs on its own')
  if (m?.pageT && (m.pageT.vt || m.pageT.cover || m.pageT.span) && !(m.pageT.duration === 250 && m.pageT.easing === 'ease')) add(0.9, `Animated page transitions${m.pageT.duration ? `: ${m.pageT.duration}ms` : ''}`)
  if ((m?.scrub || []).some((s) => s.horizontal)) add(1, 'Vertical scroll drives a sideways track')
  else if ((m?.pins || []).length) add(0.6, 'Pinned scroll scenes')
  if ((m?.moments || []).some((x) => /overshoot/.test(x.what || ''))) add(0.7, 'Springy moves that overshoot')
  return out.sort((a, b) => b.score - a.score).slice(0, 6).filter((x, i) => i < 3 || x.score >= 0.6).map((x) => x.text)
}

/* ---------- taste.md sections ---------- */
const tbl = (head, rows) => (rows.length ? `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}` : '')
const list = (l) => l.filter(Boolean).map((x) => '- ' + x).join('\n')

/** the profile sections of taste.md, in order; `by` names the ref they come from when the taste is a blend */
export function profileMd(t, keepSig, by = '') {
  const P = t.profile
  if (!P) return { top: '', rest: '' }
  const sig = keepSig || signatureMoves(t).map((x, i) => `${i + 1}. ${x}`).join('\n')
  const top = sig ? `\n## Signature moves\nDrafted from the measurements: keep the ones the screenshots show (6 at most, one line each), cut the rest.\n${sig}\n` : ''
  const T = P.type, C = P.colour, S = P.scheme, L = P.layout, K = P.comp, V = P.voice, A = P.access
  const typeD = list([
    T.pairing.length && `Pairing: ${T.pairing.map((x) => `${x.face}${x.source ? ` (for ${x.source})` : ''} for ${x.roles.join(', ')}`).join('; ')}`,
    T.weights.length && `Weights in use: ${T.weights.map((w) => `${w.face} ${w.list.map((x) => x.w + (T.weights.length === 1 && w.list.length > 1 ? ` (${x.share}%)` : '')).join(', ')}${w.variable ? ' (variable axis)' : ''}`).join('; ')}`,
    T.feats.length ? `OpenType: ${[...new Set(T.feats.map((f) => f.f))].map((f) => { const rs = T.feats.filter((x) => x.f === f).map((x) => x.role); return `${f} on ${rs.length === t.type.length ? 'every role' : rs.join(', ')}` }).join('; ')}` : 'OpenType: no features set beyond the defaults',
    `Optical size: ${T.opszSet.length ? T.opszSet.map((o) => `${o.fam} ${o.v} at ${Math.round(o.size)}px`).join('; ') : T.opszOff.length ? `turned off on ${T.opszOff.join(', ')}` : 'left to the browser (font-optical-sizing auto, no opsz set)'}${T.axes.length ? `; other axes set: ${T.axes.slice(0, 2).map((a) => `${a.fam} ${a.v}`).join('; ')}` : ''}`,
    T.cpl && `Measure: running text sets ${T.cpl.ch} characters a line (${T.cpl.lo}–${T.cpl.hi}), ${T.cpl.px}px wide`,
    T.ratio && `Scale: ${T.ratio.steps.join(' → ')}px${T.ratio.named ? `, close to a ${T.ratio.named.r} (${T.ratio.named.name}) ratio` : ', no single ratio'}${T.jump ? `; display is ${T.jump}× body` : ''}`,
    T.rhythm.length && `Heading space: ${T.rhythm.map((r) => `${r.tag} ${r.size}px with ${r.above ?? '?'}px above, ${r.below ?? '?'}px below`).join('; ')}`,
  ])
  const roles = tbl(['role', 'colour', 'contrast', 'where'], C.roles.map((r) => [r.role, r.css, `${r.ratio}:1 on ${r.on}`, r.where + (r.src ? ` (${r.src})` : '')]))
  const pairs = tbl(['text', 'on', 'ratio', 'share of text', 'WCAG'], C.pairs.map((x) => [x.fg, x.bg, x.ratio + ':1', x.share + '%', x.level]))
  const alt = S.alt ? `\`\`\`css\n/* ${S.to} scheme, measured by switching ${S.via === 'prefers-color-scheme' ? 'prefers-color-scheme' : 'the ' + S.via + ' toggle'} */\n${S.via === 'prefers-color-scheme' ? `@media (prefers-color-scheme: ${S.to}) {\n  :root {\n${S.alt.map((c) => `    --taste-${c.role}: ${c.css};`).join('\n')}\n  }\n}` : `${S.via.replace(/^\[/, ':root[').replace(/^\./, ':root.')} {\n${S.alt.map((c) => `  --taste-${c.role}: ${c.css};`).join('\n')}\n}`}\n\`\`\`` : ''
  const colourD = list([
    C.gradients.length ? `Gradients: ${C.gradients.slice(0, 3).map((x) => `\`${x.css}\` on ${x.where.join(', ')}`).join('; ')}${C.gradHead ? (C.gradHeadline === false ? '; one fills big display text' : '; one fills headline text') : C.gradText ? '; one fills small labels' : ''}` : 'Gradients: none',
    S.alt ? `${S.to[0].toUpperCase() + S.to.slice(1)} scheme: switched by ${S.via === 'prefers-color-scheme' ? 'a prefers-color-scheme rule' : `a ${S.via} toggle`}; tokens below` : `Other scheme: ${S.rules.dark || S.rules.light ? `${S.rules.dark + S.rules.light} prefers-color-scheme rules, but switching changed nothing on the first screen` : S.rules.toggles.length ? `the CSS names ${S.rules.toggles.join(', ')}, but switching changed nothing on the first screen` : `none (no prefers-color-scheme rule, no theme toggle in the CSS)`}${S.unreadable ? ` (${S.unreadable} stylesheet${S.unreadable > 1 ? 's' : ''} could not be read)` : ''}`,
    `Selection: ${C.selection ? `${C.selection.color || 'text unchanged'} on ${C.selection.bg || 'the default'}` : 'browser default'}`,
    K.ring ? `Focus ring: ${K.ring.visible ? `${K.ring.style} (on ${K.ring.visible} of ${K.ring.seen} controls the keyboard reached)` : `none visible on ${K.ring.seen} controls the keyboard reached`}` : null,
  ])
  const W = L.widths
  const navAt = (w) => (w.menu ? `menu button${w.links ? ` + ${w.links} links` : ''}` : `${w.links} links`)
  const widthT = tbl(['width', 'columns', 'display', 'h1 / h2', 'body', 'nav', 'side gutter', 'section padding'], W.map((w) => [`${w.vw}px`, String(w.cols), w.display ? w.display + 'px' : '–', `${w.h1 ?? '–'} / ${w.h2 ?? '–'}`, w.body ? w.body + 'px' : '–', navAt(w), w.vw < 1000 && w.gutter ? w.gutter + 'px' : w.vw >= 1000 && L.edges && Math.abs(w.vw - (P.outline?.vw || 1440)) < 2 ? L.edges.l + 'px' : '–', w.pad ? w.pad + 'px' : '–']).map((r, i) => (W[i].overflow ? [...r.slice(0, -1), r.at(-1) + ', scrolls sideways'] : r)))
  const layoutD = list([
    `Grid: ${L.col ? `${L.col.k} columns${L.col.g ? `, ${L.col.g}px gutters` : ''}` : 'no multi-column grid measured'}${L.edges ? `; content runs ${L.edges.l} to ${L.edges.r}px at 1440 (${L.edges.w}px wide, ${L.edges.l}px gutters)` : L.contain ? `; content max ${L.contain.w}px with ${L.contain.pad}px side padding` : L.width ? `; content max ${L.width}px` : ''}`,
    L.bps.length && `Breakpoints in the CSS: ${L.bps.map((b) => b.w).join(', ')}px, ${L.dir}${L.container ? `; ${L.container} container queries` : ''}`,
    L.sec && `Sections: ${L.sec.n} down the page, median ${L.sec.h}px tall${L.sec.pad ? `, ${L.sec.pad}px padding` : ''}${L.sec.bands ? `, ${L.sec.bands} with their own background` : ', none with their own background'}`,
    L.density && `Density: text covers ${L.density.text}% of the first three screens, pictures ${L.density.media}%, the rest (${L.density.empty}%) is empty`,
    W.length >= 2 && navCollapse(W),
    L.errors.length && `Not measured at ${L.errors.join(', ')}px (the page did not load there)`,
  ])
  const inv = Object.entries(K.inv).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(', ')
  const st = tbl(['control', 'rest', 'hover', 'press'], K.states.map((s) => [s.kind, s.rest, s.hover, s.press]))
  const compD = list([
    inv && `Inventory: ${inv}${K.nav ? `; top bar ${K.nav.pos === 'static' || K.nav.pos === 'relative' ? 'scrolls away' : K.nav.pos}, ${K.nav.h}px tall${K.nav.blur ? `, ${K.nav.blur} behind it` : ''}${K.nav.line ? `, ${K.nav.line} rule under it` : ''}` : ''}`,
    K.btns.length && `Button styles: ${K.btns.map((b) => `${b.bg} / ${b.color}${b.border !== 'none' ? ' / ' + b.border : ''}, ${b.radius === 'pill' ? 'pill' : b.radius + ' corners'}, ${b.h}px tall, ${b.fs}px ${b.w} (${b.n})`).join('; ')}`,
    K.field && `Fields: ${K.field.h}px tall, ${K.field.radius === 'pill' ? 'pill' : K.field.radius + ' corners'}, ${K.field.border === 'none' ? 'no border' : K.field.border + ' border'} on ${K.field.bg}${K.field.placeholder ? `, placeholder ${K.field.placeholder}` : ''}${K.field.focus ? `; focus: ${K.field.focus}` : ''}`,
    K.link && `Links in text: ${K.link.color}, ${K.link.underline ? `underlined${K.link.thick && K.link.thick !== 'auto' ? ' ' + K.link.thick : ''}${K.link.off && K.link.off !== 'auto' ? `, ${K.link.off} below` : ''}` : 'no underline'}, weight ${K.link.w}`,
    K.tabs && `Tabs: ${K.tabs.n}; the selected one has ${K.tabs.selected || 'no measured difference'}`,
    K.disabled && `Disabled: opacity ${K.disabled.op}, ${K.disabled.color} on ${K.disabled.bg}, cursor ${K.disabled.cursor}`,
    K.radius.length && `Corner scale: ${K.radius.map((r) => (r.v === 999 ? 'pill' : r.v + 'px')).join(', ')}`,
    K.borders.length && `Borders: ${K.borders.map((b) => `${b.w} ${b.c}`).join(', ')}`,
    `Elevation: ${K.shadows.length ? K.shadows.map((s, i) => `${i + 1}) ${s.note}`).join(', ') : 'flat, no drop shadows'}`,
    K.icons && `Icons: ${K.icons.kind === 'stroke' ? `outlined${K.icons.stroke ? `, ${K.icons.stroke.w} stroke on a ${K.icons.stroke.grid} grid` : ''}` : K.icons.kind === 'fill' ? 'filled' : K.icons.kind === 'font' ? 'an icon font' : 'SVG sprites'} (${K.icons.share}% of ${K.icons.n}), ${K.icons.sizes.join('/')}px, ${K.icons.family || `mixed sets: ${K.icons.mixed}`}`,
    K.images.n ? `Images: ${K.images.n} pictures, ${K.images.ratios.join(', ')}, ${K.images.fit === 'cover' ? `object-fit cover${K.images.cropped ? ` (${K.images.cropped} cropped)` : ''}` : K.images.fit === 'fill' ? 'shown whole' : 'object-fit ' + K.images.fit}${K.images.radius ? `, ${K.images.radius} corners` : ''}${K.images.fx.length ? `, ${K.images.fx.join(', ')}` : ', no filters'}${K.images.overlays ? `, ${K.images.overlays} with a tinted overlay` : ''}${K.images.grain ? ', grain' : ''}` : 'Images: none big enough to have a treatment',
  ])
  const voiceD = list([
    V.tone && `Tone: ${V.tone.words <= 9 ? 'short' : V.tone.words <= 16 ? 'medium' : 'long'} sentences (median ${V.tone.words} words), ${V.tone.you >= 15 ? `talks to you (${V.tone.you}%)` : V.tone.we >= 15 ? `speaks as we (${V.tone.we}%)` : 'impersonal'}, contractions in ${V.tone.contractions}%, ${V.tone.imperative}% start with a verb, ${V.tone.bang ? `exclamations in ${V.tone.bang}%` : 'no exclamations'}${V.tone.question ? `, questions in ${V.tone.question}%` : ''}, ${V.tone.wordLen} letters a word`,
    V.headlines && `Headlines: ${V.headlines.casing} case, ${V.headlines.lo}–${V.headlines.hi} words (median ${V.headlines.words})${V.headlines.split ? `, ${V.headlines.split} of ${V.headlines.n} are two sentences` : ''}${V.headlines.period ? `, ${V.headlines.period} end${V.headlines.period === 1 ? 's' : ''} with a full stop` : ', no full stops'}${V.headlines.question ? `, ${V.headlines.question} questions` : ''}`,
    V.cta && `Actions: ${V.cta.verb} of ${V.cta.n} start with a verb, ${V.cta.words} word${V.cta.words === 1 ? '' : 's'} typical, ${V.cta.casing} case, ${V.cta.punct ? `${V.cta.punct} end${V.cta.punct === 1 ? 's' : ''} in punctuation` : 'no end punctuation'}${V.cta.arrow ? `, ${V.cta.arrow} carr${V.cta.arrow === 1 ? 'ies' : 'y'} an arrow or icon` : ''}`,
    V.ref.length && `Reference only, the source's own words (never reuse them): ${V.ref.map((x) => `"${x}"`).join(', ')}`,
  ])
  const accD = list([
    C.unknown >= 98 ? 'Contrast: not measured, the text sits on pictures, gradients or layered backgrounds; check it by eye' : `Contrast: ${C.failShare ? `${C.failShare}% of ${C.unknown ? 'the measured ' : ''}text is below WCAG AA${C.fails.length ? `, worst ${C.fails[0].ratio}:1 (${C.fails[0].fg} on ${C.fails[0].bg} at ${C.fails[0].size}px)` : ''}` : 'all measured text passes WCAG AA'}${C.unknown ? `; ${C.unknown}% sits on pictures or gradients, not measured` : ''}`,
    K.ring && `Focus: ${K.ring.visible === K.ring.seen ? 'visible on every' : `visible on ${K.ring.visible} of ${K.ring.seen}`} control${K.ring.visible === K.ring.seen ? '' : 's'} the keyboard reached${K.ring.skip ? ', with a skip link first' : ', no skip link'}`,
    `Reduced motion: ${A.reduced.css ? `${A.reduced.css} rule${A.reduced.css === 1 ? '' : 's'} under prefers-reduced-motion` : 'no prefers-reduced-motion rule in the CSS'}${A.reduced.js ? ', and a script checks it' : ''}`,
    A.alt && A.alt.n ? `Alt text: ${A.alt.text + A.alt.empty} of ${A.alt.n} images have alt (${A.alt.empty} empty, marked decorative)${A.alt.missing ? `; ${A.alt.missing} missing` : ''}` : null,
    A.tap && `Tap targets at 390px: ${A.tap.u24} of ${A.tap.n} under 24px, ${A.tap.u44} under 44px${A.overflow390 ? '; the page scrolls sideways' : ''}`,
    `Structure: ${A.landmarks.length ? A.landmarks.join(', ') : 'no landmarks'}${A.missing.length ? ` (no ${A.missing.join(', ')})` : ''}; ${A.h1 === 1 ? 'one h1' : `${A.h1 ?? 0} h1`}${A.skips ? `, heading levels skip ${A.skips} time${A.skips > 1 ? 's' : ''}` : ', heading levels in order'}${A.lang ? '' : ', no lang attribute'}`,
  ])
  const from = by ? ` (from ${by})` : ''
  // the page's composition: the top bar, then each section as it comes down the page
  const O = P.outline, gnd = t.palette.find((c) => c.role === 'ground')?.hex
  const navL = O && navLine(O, t.palette), secL = O ? sectionLines(O, t.palette, gnd, (t.type || []).map((x) => ({ role: x.role, size: x.size }))) : []
  const outlineD = navL || secL.length ? `${navL ? `Top bar: ${navL}\n` : ''}${secL.length ? `Sections, top to bottom (height, what paints it, how the words sit, then its boxes and pictures):\n${secL.join('\n')}\n` : ''}` : ''
  const rest = [
    outlineD && `\n## Page outline${from}\n${outlineD}`,
    `\n## Type detail${from}\n${typeD}\n`,
    `\n## Colour roles${from}\n${roles}\n\n${pairs ? 'Contrast pairs, most text first:\n' + pairs + '\n\n' : ''}${colourD}\n${alt ? '\n' + alt + '\n' : ''}`,
    `\n## Layout${from}\n${layoutD}\n${widthT ? '\n' + widthT + '\n' : ''}`,
    `\n## Components${from}\n${compD}\n${st ? '\n' + st + '\n' : ''}`,
    voiceD && `\n## Voice${from}\n${voiceD}\n`,
    `\n## Accessibility${from}\n${accD}\n`,
  ].filter(Boolean).join('')
  return { top, rest }
}

function navCollapse(W) {
  const wide = W.at(-1), narrow = W.filter((w) => w.menu && !wide.menu)
  const hidden = W.filter((w) => w !== wide && !w.menu && w.links < wide.links * 0.6)
  if (!narrow.length && hidden.length) return `Nav: ${wide.links} links at ${wide.vw}px, ${hidden.map((w) => `${w.links} at ${w.vw}px`).join(', ')}; the rest hide with no menu button found`
  if (!narrow.length) return wide.menu ? 'Nav: a menu button at every width' : `Nav: ${wide.links} links stay out at every width`
  return `Nav: ${wide.links} links at ${wide.vw}px fold into a menu button at ${narrow.map((w) => w.vw + 'px').join(' and ')}`
}
