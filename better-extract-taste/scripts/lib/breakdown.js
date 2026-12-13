// The board as a breakdown of the real site: philosophy, palette, type, layout, components, imagery, voice and signature
// moves, each tile a real 2x crop of the page with a designer's redlines over it, captioned "Kind · insight".
// The crops come from capture/<slug>/crops (crops.js); the words are the site's own (t.words). Nothing here is invented.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { esc, tpl, BASE, role, typeRole, host } from './render.js'
import { parse, hueName, chroma } from './color.js'

// redlines: one neutral annotation colour, thin lines, small mono labels
export const ANNOT = '#f24822'
const MONO = 'ui-monospace, Menlo, monospace'

/* ---------- data ---------- */

/** the lead url ref's crops on disk: { list, words, base } or null */
export function cropsOf(dir, t) {
  for (const r of t.refs || []) {
    if (r.kind !== 'url' || !r.slug) continue
    const f = join(dir, 'capture', r.slug, 'crops', 'crops.json')
    if (!existsSync(f)) continue
    try { const j = JSON.parse(readFileSync(f, 'utf8')); return { list: j.crops || [], words: j.words || t.words || null, base: `capture/${r.slug}/crops/`, ref: r } } catch {}
  }
  return null
}
// a page box in a crop's own coordinates (the crop's top left is its element's box minus the element's place in it)
const rel = (c, b) => ({ x: b.x - (c.at.x - c.el.x), y: b.y - (c.at.y - c.el.y), w: b.w, h: b.h })
const by = (C, id) => C?.list.find((c) => c.id === id) || null
const kind = (C, k) => (C?.list || []).filter((c) => c.kind === k)

/** what the board and taste.md keep of the crops (no files): logo, bar, logo wall, icons, motif */
export function cropSummary(crops) {
  if (!crops?.crops?.length) return null
  const L = crops.crops, one = (id) => L.find((c) => c.id === id)
  const nav = one('nav'), logo = one('logo'), wall = one('logowall'), motif = one('motif')
  const icons = L.filter((c) => c.kind === 'icon')
  return {
    nav: nav ? { h: nav.at.h, labels: nav.labels || [] } : null,
    logo: logo ? { w: logo.at.w, h: logo.at.h, x: logo.at.x, y: logo.at.y, label: logo.label || '' } : null,
    logowall: wall ? { cells: wall.cells, opacity: wall.opacity, filter: wall.filter, border: wall.cellBorder, bg: wall.cellBg, r: wall.cellRadius, cell: wall.cell && [wall.cell.w, wall.cell.h] } : null,
    icons: icons.length ? { n: icons.length, stroke: Math.max(...icons.map((i) => i.stroke || 0)), cap: icons.find((i) => i.stroke)?.cap || '', filled: icons.filter((i) => i.filled && !i.stroke).length } : null,
    motif: motif ? { device: !!motif.device, alt: motif.alt || '', video: !!motif.video, count: motif.count || 0, w: motif.at.w, h: motif.at.h, r: motif.style?.radius || 0 } : null,
  }
}

/* ---------- words ---------- */

const pct = (x) => Math.max(1, Math.round((x || 0) * 100))
const hueOf = (hex) => { const c = parse(hex); return c ? hueName(c) : '' }
const alphaOf = (css) => { const m = String(css).match(/rgba\([^)]*,\s*([\d.]+)\)/); return m ? Math.round(+m[1] * 100) : 100 }
const lead = (t) => t.type.find((s) => ['display', 'title', 'heading'].includes(s.role)) || t.type[0]

/**
 * the design philosophy, drafted from the measurements: 5 to 8 principles, each saying what the site does and the number
 * that holds it. The agent keeps the true ones and rewrites what the screenshots contradict.
 */
export function philosophy(t) {
  const g = role(t, 'ground'), acc = role(t, 'accent'), sur = role(t, 'surface'), band = role(t, 'band'), ink = role(t, 'ink')
  if (!g || !t.type.length) return []
  const S = t.crops || {}, sh = t.shape || {}, sp = t.space || {}, m = t.motion || {}, W = t.words || {}
  const out = []
  if (acc) out.push(`One ${hueOf(acc.hex)} accent (${acc.hex}) on about ${pct(acc.share)}% of the page, kept for ${/action|button|link/.test(acc.where || '') ? 'the action' : acc.where || 'a few marks'}`)
  else out.push(`No accent: a ${g.hex} ground, ${ink ? ink.hex + ' ink' : 'one ink'} and greys carry everything, so the content is the colour`)
  const grounds = [g, sur, band].filter(Boolean)
  if (grounds.length >= 2) out.push(`Sections are told apart by ground (${grounds.map((c) => c.hex).join(', ').replace(/, ([^,]*)$/, ' and $1')}), ${sh.shadow ? 'with one soft shadow to lift' : 'never by shadows'}`)
  const fams = [...new Set(t.type.map((s) => t.fonts[s.fam]?.source || s.fam))]
  const ws = [...new Set(t.type.filter((s) => !t.fonts[s.fam] || t.fonts[s.fam].kind !== 'mono').map((s) => s.weight))].sort()
  const sizes = t.type.map((s) => s.size), d = lead(t)
  out.push(`${fams.length === 1 ? 'One face' : fams.length + ' faces'}, ${fams.slice(0, 2).join(' and ')}, at ${ws.length === 1 ? 'a single weight (' + ws[0] + ')' : 'weights ' + ws.join('/')}; size from ${Math.min(...sizes)} to ${Math.max(...sizes)}px makes the hierarchy${d?.lh <= 1.05 ? ', headlines set tight' : ''}`)
  const two = (W.heads || []).find((h) => h.two)
  if (two) out.push(`Two-part headlines: the claim in ink, then the explanation in the same size at ${alphaOf(two.two.tone2)}% ink`)
  if (sh.control != null) out.push(`${sh.control === 999 ? 'Pill' : sh.control + 'px'} corners on controls, ${sh.card}px on cards and pictures${sh.shadow ? '' : ', flat'}${role(t, 'line') ? ', 1px hairlines where boxes need an edge' : ''}`)
  const mo = S.motif, pat = t.profile?.outline?.sections?.[0]?.pattern
  if (mo?.device) out.push(`The product is the picture: ${mo.count > 1 ? mo.count + ' device shots' : 'device shots'} up to ${mo.w}×${mo.h} on plain grounds${mo.r ? `, ${mo.r}px corners` : ''}, no illustration`)
  else if (pat) out.push(`A fine ${pat.kind === 'dots' ? 'dotted grid' : pat.kind} (${pat.tile || 12}px) behind the hero gives the plain ground a texture`)
  else if (t.look?.imagery) out.push(`Imagery: ${t.look.imagery}`)
  if (sp.section || sp.width) out.push(`${sp.section ? sp.section + 'px between sections' : 'Even sections'}${sp.width ? ` inside a ${sp.width}px column` : ''}${sp.gap ? `, ${sp.gap}px between items` : ''}`)
  const hov = parseInt(m.hover?.ms) || 0
  const fx = [m.text?.length && 'text that scrambles or slides into place', m.marquee?.length && 'a sideways ticker', m.smooth && 'smoothed scrolling', m.intro && 'an intro'].filter(Boolean)
  if (hov || fx.length) out.push(`Motion is ${hov && hov <= 160 ? 'quick' : 'unhurried'}${hov ? `: ${hov}ms hovers${m.enter ? `, ${m.enter.duration}ms entrances` : ''}` : ''}${fx.length ? `${hov ? ', ' : ': '}${fx.slice(0, 2).join(' and ')}` : ''}`)
  return out.slice(0, 8)
}

/** how the site uses images, its logo, logo walls, icons and motifs (taste.md's Imagery) */
export function imageryLines(t) {
  const S = t.crops || {}, out = []
  if (S.logo) out.push(`Logo: ${S.logo.w}×${S.logo.h} at the ${S.logo.x < 400 ? 'left' : S.logo.x > 1000 ? 'right' : 'centre'} of a ${S.nav?.h || '?'}px top bar${S.logo.label ? ` ("${S.logo.label.slice(0, 30)}")` : ''}`)
  if (S.logowall) { const w = S.logowall; out.push(`Logo walls: ${w.cells} marks a row${/grayscale/.test(w.filter || '') ? ', greyed' : ''}${w.opacity < 0.95 ? ` at ${Math.round(w.opacity * 100)}% opacity` : ', in their own colours'}${w.bg ? ` on ${hexOf(w.bg)} cells` : ''}${w.border ? ', hairline cells' : ''}${w.r ? `, ${w.r}px corners` : ''}`) }
  if (S.icons) out.push(S.icons.stroke ? `Icons: line glyphs at ${S.icons.stroke}px stroke${S.icons.cap && S.icons.cap !== 'butt' ? `, ${S.icons.cap} caps` : ''}` : `Icons: filled glyphs, one colour`)
  if (S.motif) out.push(S.motif.device ? `Motif: devices and products shown big${S.motif.r ? `, ${S.motif.r}px corners` : ''}, as the hero and in cards` : `Pictures: ${S.motif.video ? 'video' : 'large pictures'} ${S.motif.w}×${S.motif.h} in the first screens${S.motif.r ? `, ${S.motif.r}px corners` : ''}`)
  if (t.look?.imagery) out.push(`Treatment: ${t.look.imagery}`)
  return out
}
const hexOf = (css) => { const c = parse(css); return c ? '#' + c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('') : css }

/* ---------- redlines ---------- */

/**
 * a crop at its css size times k, with marks drawn over it in display pixels:
 * box (dashed outline), v / h (a dimension with end ticks and a label), tag (a label at a point)
 */
function shot(C, c, k, marks = [], extra = '') {
  if (!c) return ''
  const W = Math.round(c.css[0] * k), H = Math.round(c.css[1] * k)
  const px = (v) => Math.round(v * k * 10) / 10
  const parts = marks.map((m) => {
    if (m.box) { const x = Math.max(0, m.box.x), y = Math.max(0, m.box.y), w = Math.min(c.css[0], m.box.x + m.box.w) - x, h = Math.min(c.css[1], m.box.y + m.box.h) - y; return w > 0 && h > 0 ? `<i class="rl-box" style="left:${px(x)}px;top:${px(y)}px;width:${px(w)}px;height:${px(h)}px"></i>` : '' }
    if (m.v) { const [x, y1, y2] = m.v; return `<i class="rl-v" style="left:${px(x)}px;top:${px(y1)}px;height:${px(y2 - y1)}px"></i><b class="rl-t" style="left:${px(x) + 4}px;top:${(px(y1) + px(y2)) / 2 - 7}px">${esc(m.label)}</b>` }
    if (m.h) { const [y, x1, x2] = m.h; return `<i class="rl-h" style="top:${px(y)}px;left:${px(x1)}px;width:${px(x2 - x1)}px"></i><b class="rl-t" style="left:${(px(x1) + px(x2)) / 2}px;top:${px(y) - 15}px;transform:translateX(-50%)">${esc(m.label)}</b>` }
    if (m.tag) return `<b class="rl-t${m.dark ? ' dk' : ''}" style="left:${px(m.tag[0])}px;top:${px(m.tag[1])}px${m.right ? ';transform:translateX(-100%)' : ''}">${esc(m.label)}</b>`
    return ''
  }).join('')
  return `<div class="rl" style="width:${W}px;height:${H}px"${extra}><img src="${C.base}${esc(c.file)}" width="${W}" height="${H}" alt="" loading="lazy" decoding="async" onerror="this.parentNode.classList.add('gone')">${parts}</div>`
}
const RL_CSS = `
  .rl { position: relative; flex: none; }
  .rl img { display: block; width: 100%; height: 100%; border-radius: 2px; box-shadow: 0 0 0 1px color-mix(in oklab, var(--taste-ink) 12%, transparent); }
  .rl i, .rl b { position: absolute; pointer-events: none; }
  .rl-box { border: 1px dashed ${ANNOT}; box-sizing: border-box; opacity: .7; }
  .rl-v { width: 0; border-left: 1px solid ${ANNOT}; }
  .rl-v::before, .rl-v::after { content: ""; position: absolute; left: -4px; width: 7px; border-top: 1px solid ${ANNOT}; }
  .rl-v::before { top: 0; } .rl-v::after { bottom: 0; }
  .rl-h { height: 0; border-top: 1px solid ${ANNOT}; }
  .rl-h::before, .rl-h::after { content: ""; position: absolute; top: -4px; height: 7px; border-left: 1px solid ${ANNOT}; }
  .rl-h::before { left: 0; } .rl-h::after { right: 0; }
  .rl-t { font: 500 10px/14px ${MONO}; color: ${ANNOT}; background: #fff; padding: 0 4px; border-radius: 2px; white-space: nowrap; box-shadow: 0 0 0 1px ${ANNOT}33; }
  .rl-t.dk { background: #111; }
  /* a crop that is not on disk (a shipped example: captures of someone else's site are never committed) */
  .rl.gone { background: repeating-linear-gradient(135deg, color-mix(in oklab, var(--taste-ink) 5%, transparent) 0 6px, transparent 6px 12px); box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--taste-ink) 12%, transparent); max-height: 120px; }
  .rl.gone > * { display: none; }
  .rl.gone::after { content: "crop on the capturing machine only"; position: absolute; left: 10px; top: 8px; font: 500 10px/14px ${MONO}; color: var(--taste-ink-soft, var(--taste-ink)); }`

const radiusLabel = (r, h) => (r >= h / 2 - 0.5 ? 'pill' : `r ${r}`)
/** the redlines a component crop gets: its height, corner radius, inside padding, and its type */
function compMarks(c, opts = {}) {
  const e = c.el, s = c.style || {}
  const m = [{ box: e }]
  m.push({ v: [e.x + e.w + 6, e.y, e.y + e.h], label: `${Math.round(c.at.h)}` })
  if (s.radius) m.push({ tag: [e.x, e.y - 16], label: radiusLabel(s.radius, c.at.h) })
  const pl = s.pad?.[3]
  if (pl >= 6 && !opts.noPad) m.push({ h: [e.y + e.h + 8, e.x, e.x + pl], label: `${pl}` })
  if (opts.font && s.font) m.push({ tag: [e.x + e.w, e.y + e.h + 8], right: true, label: `${s.font.size} · ${s.font.weight}` })
  return m
}

/* ---------- tiles ---------- */

const T = (id, name, w, col, body) => tpl(id, name, w, col, `<style>${BASE}${RL_CSS}
  :host { background: var(--taste-ground); color: var(--taste-ink); }
  .w { padding: 22px; display: grid; gap: 14px; }
  .k { font: 500 10px/14px ${MONO}; color: var(--taste-ink-soft, var(--taste-ink)); opacity: .8; letter-spacing: .02em; text-transform: uppercase; }
  .row { display: flex; gap: 14px; align-items: flex-end; flex-wrap: wrap; }
  .st { display: grid; gap: 6px; justify-items: start; }
  .note { font: 400 12px/1.45 Inter, system-ui, sans-serif; color: var(--taste-ink-soft, var(--taste-ink)); max-width: 60ch; }
</style>
<div class="w">${body}</div>`)

const fitK = (c, max) => (c ? Math.min(1, max / c.css[0]) : 1)

/** which crop shows a principle best: by its words */
function cropFor(C, text, used) {
  const L = C?.list || []
  // an unused crop that fits first, then one already shown elsewhere
  const first = (...ids) => {
    const all = ids.flatMap((id) => (typeof id === 'string' ? L.filter((c) => c.id === id) : L.filter(id)))
    if (!all.length) all.push(...L.filter((c) => c.kind === 'section' || c.kind === 'type' || c.kind === 'paint'))
    return all.find((c) => !used.has(c.id)) || all[0] || null
  }
  const x = text.toLowerCase()
  if (/device|product is the picture|picture|imagery|photo/.test(x)) return first('motif', 'picture', 'section-1')
  if (/logo/.test(x)) return first('logowall', 'logo', 'nav')
  if (/accent|action/.test(x)) return first((c) => c.kind === 'button' && chroma(parse(c.style?.bg) || [0, 0, 0]) > 0.08, 'button-0', 'field')
  if (/two-part|claim/.test(x)) return first((c) => c.kind === 'type' && c.two, 'head-3', 'h1')
  if (/face|weight|hierarchy|type/.test(x)) return first('h1', (c) => c.kind === 'type')
  if (/ground|shadow|section/.test(x) && !/between sections/.test(x)) return first('section-2', 'section-3', 'paint-0')
  if (/corner|pill|hairline/.test(x)) return first('card', 'field', (c) => c.kind === 'button')
  if (/dotted|grid|texture|pattern/.test(x)) return first('section-1')
  if (/between sections|column/.test(x)) return first('section-3', 'section-2')
  if (/motion|hover|scroll|scramble|slide/.test(x)) return first((c) => c.kind === 'section', 'section-1')
  if (/label|caps|eyebrow/.test(x)) return first('label', (c) => c.kind === 'type')
  if (/stat|figure|number/.test(x)) return first('head-4', (c) => c.kind === 'type')
  return first('section-1', (c) => c.kind === 'section', 'h1', (c) => c.kind === 'type', (c) => c.kind === 'paint')
}

function philosophyTiles(t, C, md) {
  const lines = (((md.match(/## Philosophy\n([\s\S]*?)(\n## |\s*$)/) || [])[1] || '').split('\n').filter((l) => /^\s*(-|\d+\.)\s/.test(l)).map((l) => l.replace(/^\s*(-|\d+\.)\s+/, '').trim()))
  const list = (lines.length ? lines : philosophy(t)).filter((l) => !/TODO/.test(l)).slice(0, 8)
  const used = new Set()
  return list.map((p, n) => {
    const c = cropFor(C, p, used)
    if (c) used.add(c.id)
    const k = fitK(c, c?.kind === 'section' ? 600 : 520)
    const marks = !c ? [] : c.kind === 'section' ? [] : c.kind === 'type' ? [{ box: c.el }, { tag: [c.el.x, c.el.y + c.el.h + 6], label: `${c.style?.font?.size}px · ${c.style?.font?.weight}${c.two ? ' · two-tone' : ''}` }] : compMarks(c)
    return T(`philosophy-${n + 1}`, `Philosophy · ${p}`, 640, 2, `${c ? shot(C, c, k, marks) : ''}<div class="note">${esc(p)}</div>`)
  })
}

function paletteTile(t, C) {
  const paints = kind(C, 'paint')
  const near = (hex) => { const a = parse(hex); if (!a) return null; let best = null, bd = 1e9; for (const p of paints) { const b = parse(p.c); if (!b) continue; const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (d < bd) { bd = d; best = p } } return bd < 14 ? best : null }
  const rows = t.palette.slice(0, 8).map((c) => {
    const p = near(c.hex), k = p ? Math.min(1, 150 / p.css[1], 300 / p.css[0]) : 1
    return `<div class="pr"><span class="sw" style="background:${c.css || c.hex}"></span><div class="pm"><b>${esc(c.hex)}${c.a != null && c.a < 1 ? ` at ${Math.round(c.a * 100)}%` : ''}</b><span>${esc(c.role || '')} · ${pct(c.share)}% · ${esc(c.where || '')}</span></div>${p ? shot(C, p, k) : '<span></span>'}</div>`
  }).join('')
  const acc = role(t, 'accent')
  return T('palette-real', `Palette · ${t.palette.length} colours${acc ? `, ${hueOf(acc.hex)} on ${pct(acc.share)}%` : ', no accent'}, each where the site paints it`, 760, 3, `<style>
  .pr { display: grid; grid-template-columns: 44px 210px 1fr; gap: 14px; align-items: center; padding: 8px 0; border-top: 1px solid color-mix(in oklab, var(--taste-ink) 10%, transparent); }
  .sw { width: 44px; height: 44px; border-radius: 4px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.08); }
  .pm b { display: block; font: 500 12px/16px ${MONO}; }
  .pm span { font: 400 11px/15px Inter, system-ui, sans-serif; color: var(--taste-ink-soft, var(--taste-ink)); }
</style>${rows}`)
}

function typeInUse(t, C) {
  const L = kind(C, 'type')
  if (!L.length) return null
  const items = L.map((c) => {
    const f = c.style?.font || {}, k = fitK(c, 600)
    return `<div class="st"><span class="k">${esc(c.role || 'text')} · ${esc(f.family || '')} ${f.size}px / ${Number.isFinite(parseFloat(f.lh)) ? Math.round(parseFloat(f.lh)) : esc(f.lh)} · ${f.weight}${f.upper ? ' · caps' : ''}${f.ls && f.ls !== 'normal' && f.ls !== '0px' ? ' · ' + Math.round(parseFloat(f.ls) * 100) / 100 + 'px' : ''}${c.two ? ' · two-tone' : ''}</span>${shot(C, c, k, [{ box: c.el }])}</div>`
  }).join('')
  const d = L.find((c) => c.role === 'headline')?.style?.font
  return T('type-real', `Type · in use, the site's own lines${d ? `, ${d.size}px ${d.weight} headline` : ''}`, 680, 3, items)
}

function layoutTile(t, C, dir) {
  const r = C?.ref
  const O = t.profile?.outline, sp = t.space || {}
  if (!r || !O?.sections?.length) return null
  const pages = (r.shots?.pages || []).slice(0, 2)
  if (!pages.length) return null
  const k = 0.25, W = 1440 * k
  const H = pages.length * 1800 * k
  const cw = sp.width || O.content?.w || 0, cx = cw ? (1440 - cw) / 2 : 0
  const secs = O.sections.filter((s) => s.y < pages.length * 1800)
  const lines = [
    cw ? `<i class="col" data-cover style="left:${cx * k}px;width:${cw * k}px"></i>` : '',
    ...secs.map((s, n) => `<i class="sec" data-cover style="top:${s.y * k}px"></i><b class="rl-t" style="left:${W + 6}px;top:${s.y * k + 2}px">${n + 1} · ${Math.round(s.h)}</b>`),
  ].join('')
  return T('layout-real', `Layout · ${secs.length} sections in the first ${pages.length * 1800}px${cw ? `, a ${cw}px column` : ''}${sp.section ? `, ${sp.section}px apart` : ''}`, 560, 4, `<style>
  .pg { position: relative; width: ${W}px; height: ${H}px; margin-right: 80px; }
  .pg img { display: block; width: ${W}px; }
  .pg i, .pg b { position: absolute; pointer-events: none; }
  .col { top: 0; bottom: 0; border-left: 1px solid ${ANNOT}aa; border-right: 1px solid ${ANNOT}aa; background: ${ANNOT}0d; }
  .sec { left: -8px; right: -8px; border-top: 1px dashed ${ANNOT}; }
</style><div class="pg">${pages.map((p) => `<img src="capture/${r.slug}/${p}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`).join('')}${lines}</div>`)
}

function sectionTile(t, C) {
  const c = by(C, 'section-2') || by(C, 'section-3')
  if (!c) return null
  const sp = t.space || {}, k = fitK(c, 620)
  const cw = sp.width, x0 = cw ? (1440 - cw) / 2 : 0
  const marks = cw ? [{ h: [24, 0, x0], label: `${Math.round(x0)}` }, { h: [24, x0, x0 + cw], label: `${cw}` }, { box: { x: x0, y: 0, w: cw, h: c.css[1] } }] : []
  return T('layout-section', `Layout · a section as built${cw ? `, ${cw}px content, ${Math.round(x0)}px margins` : ''}`, 680, 4, shot(C, c, k, marks))
}

function navTile(t, C) {
  const c = by(C, 'nav')
  if (!c) return null
  const k = fitK(c, 900), lg = by(C, 'logo')
  const marks = [{ v: [c.css[0] - 30, 0, c.el.h], label: `${c.at.h}` }]
  if (lg) { const b = rel(c, lg.at); marks.push({ box: b }, { tag: [b.x, b.y + b.h + 4], label: `logo ${lg.at.w}×${lg.at.h}` }) }
  const L = c.labels || []
  return T('comp-nav', `Nav · ${c.at.h}px bar, ${L.length} items: ${L.slice(0, 5).join(', ')}`, 940, 5, shot(C, c, k, marks))
}

function buttonsTile(t, C) {
  const B = kind(C, 'button')
  if (!B.length) return null
  const rows = B.map((c) => {
    const k = Math.min(1.4, 220 / c.css[0])
    const st = c.states || {}
    const cell = (file, label, marks) => `<div class="st"><span class="k">${label}</span>${shot(C, { ...c, file }, k, marks)}</div>`
    return `<div class="row">${cell(c.file, 'rest', compMarks(c, { font: true }))}${st.hover ? cell(st.hover, 'hover', []) : ''}${st.press ? cell(st.press, 'press', []) : ''}${st.focus ? cell(st.focus, 'focus', []) : ''}</div><div class="k">"${esc(c.text)}" · ${esc(c.look)} ${esc(hexOf(c.style?.bg || ''))} · ${c.at.h}px · ${radiusLabel(c.style?.radius || 0, c.at.h)} · ${c.style?.pad?.[1]}px sides${c.style?.shadow ? ' · shadow' : ''}</div>`
  }).join('')
  const first = B[0]
  return T('comp-buttons', `Button · ${B.length} looks, "${first.text}" first, rest, hover, press and focus captured live`, 1100, 5, rows)
}

function oneComp(C, id, label, w = 640) {
  const c = by(C, id)
  if (!c) return null
  const k = fitK(c, w - 44 - 60)
  const s = c.style || {}
  const extra = c.states?.focus ? `<div class="st"><span class="k">focus</span>${shot(C, { ...c, file: c.states.focus }, k)}</div>` : ''
  return T('comp-' + id, label(c, s), w, 5, `<div class="st"><span class="k">rest</span>${shot(C, c, k, id === 'footer' || id === 'list' || id === 'chips' ? [{ box: c.el }] : compMarks(c))}</div>${extra}`)
}

function imageryTiles(t, C) {
  const out = []
  const S = t.crops || {}
  const lg = by(C, 'logo'), nav = by(C, 'nav')
  if (lg && nav) {
    const k = fitK(nav, 700)
    out.push(T('img-logo', `Logo · ${lg.at.w}×${lg.at.h}, ${lg.at.x < 400 ? 'left' : 'centred'} in the ${nav.at.h}px bar, ${Math.round(lg.at.x)}px in`, 760, 6,
      shot(C, nav, k, (() => { const b = rel(nav, lg.at); return [{ box: b }, { h: [b.y + b.h / 2, 0, b.x], label: `${Math.round(lg.at.x)}` }] })())))
  }
  const wall = by(C, 'logowall')
  if (wall) {
    const k = fitK(wall, 640), w = { cells: wall.cells, opacity: wall.opacity ?? 1, filter: wall.filter, bg: wall.cellBg, border: wall.cellBorder, r: wall.cellRadius }
    out.push(T('img-logowall', `Logo wall · ${w.cells || ''} marks${w.opacity < 0.95 ? ` at ${Math.round(w.opacity * 100)}%` : ' in their own colours'}${/grayscale/.test(w.filter || '') ? ', greyed' : ''}${w.bg ? ` on ${hexOf(w.bg)} cells` : ''}${w.border ? ', hairline cells' : ''}, one row as the specimen`, 700, 6,
      shot(C, wall, k, wall.cell ? (() => { const b = rel(wall, wall.cell); return [{ box: b }, { tag: [b.x, b.y + b.h + 4], label: `cell ${wall.cell.w}×${wall.cell.h}${w.r ? ' · r ' + w.r : ''}` }] })() : [])))
  }
  const icons = kind(C, 'icon').filter((c) => c.stroke)
  if (icons.length >= 3) {
    out.push(T('img-icons', `Icons · line glyphs at ${Math.max(...icons.map((i) => i.stroke))}px stroke${icons[0].cap && icons[0].cap !== 'butt' ? `, ${icons[0].cap} caps` : ''}`, 520, 6,
      `<div class="row">${icons.slice(0, 4).map((c) => `<div class="st">${shot(C, c, Math.min(2, 90 / c.css[0]), [{ box: c.el }])}<span class="k">${c.at.w}px · ${c.stroke}px</span></div>`).join('')}</div>`))
  }
  const mo = by(C, 'motif')
  if (mo) {
    const k = fitK(mo, 600)
    out.push(T('img-motif', `${mo.device ? 'Motif · the product shown big' : 'Imagery · the first big picture'}${mo.alt ? `, "${mo.alt.slice(0, 50)}"` : ''}, ${mo.at.w}×${mo.at.h}${mo.style?.radius ? `, ${mo.style.radius}px corners` : ''}`, 660, 6,
      shot(C, mo, k, [{ tag: [mo.el.x + 6, mo.el.y + 6], label: `${mo.at.w}×${mo.at.h}${mo.style?.radius ? ' · r ' + mo.style.radius : ''}` }])))
  }
  const pic = by(C, 'picture')
  if (pic && !mo?.device) {
    const k = fitK(pic, 560)
    out.push(T('img-picture', `Imagery · a picture further down, ${pic.at.w}×${pic.at.h}${pic.style?.radius ? `, ${pic.style.radius}px corners` : ''}`, 620, 6, shot(C, pic, k)))
  }
  return out
}

function voiceTile(t, C) {
  const W = C?.words || t.words
  if (!W?.headline && !(W?.heads || []).length) return null
  const words = (s) => s.split(/\s+/).filter(Boolean).length
  const h1two = by(C, 'h1')?.two
  const lines = [W.headline && ['headline', W.headline, h1two], W.sub && ['lead', W.sub], ...(W.heads || []).filter((h) => h.text.length > 12).slice(0, 4).map((h) => ['section', h.text, h.two]), (W.buttons || []).length && ['buttons', W.buttons.slice(0, 5).join(' · ')], (W.nav || []).length && ['nav', W.nav.slice(0, 7).join(' · ')]].filter(Boolean)
  const heads = [W.headline, ...(W.heads || []).map((h) => h.text)].filter(Boolean)
  const avg = heads.length ? Math.round(heads.reduce((s, h) => s + words(h), 0) / heads.length) : 0
  const period = heads.filter((h) => /\.$/.test(h)).length
  const caseOf = heads.filter((h) => /^[A-Z][^A-Z]*$/.test(h.replace(/\b(AI|API|US|UK|EU|[A-Z]{2,})\b/g, 'x'))).length
  const two = (W.heads || []).filter((h) => h.two).length + (h1two ? 1 : 0)
  const pattern = [`${avg} words a headline`, `${period} of ${heads.length} end with a full stop`, caseOf >= heads.length / 2 ? 'sentence case' : 'title case', two && `${two} two-part`].filter(Boolean).join(', ')
  return T('voice-real', `Voice · ${pattern}`, 680, 7, `<style>
  .vl { display: grid; grid-template-columns: 80px 1fr; gap: 10px; padding: 9px 0; border-top: 1px solid color-mix(in oklab, var(--taste-ink) 10%, transparent); }
  .vl q { quotes: none; font: 500 15px/1.35 var(--taste-sans), system-ui, sans-serif; color: var(--taste-ink); }
  .vl q em { font-style: normal; color: var(--taste-ink-soft, var(--taste-ink)); opacity: .75; }
</style>${lines.map(([k, v, two]) => `<div class="vl"><span class="k">${esc(k)}</span><q>${two && v.includes(two.second) ? `${esc(v.replace(two.second, '').trim())} <em>${esc(two.second)}</em>` : esc(v)}</q></div>`).join('')}`)
}

function signatureTiles(t, C, md) {
  const lines = (((md.match(/## Signature moves\n([\s\S]*?)(\n## |\s*$)/) || [])[1] || '').split('\n').filter((l) => /^\d+\.\s/.test(l)).map((l) => l.replace(/^\d+\.\s+/, '').trim())).slice(0, 6)
  if (!lines.length) return []
  const used = new Set(['h1'])
  return lines.map((p, n) => {
    const c = cropFor(C, p, used)
    if (c) used.add(c.id)
    return T(`signature-${n + 1}`, `Signature · ${p}`, 560, 8, `${c ? shot(C, c, fitK(c, 516)) : ''}<div class="note">${esc(p)}</div>`)
  })
}

/** every breakdown tile, in board order */
export function breakdownTiles(t, dir, md) {
  const C = cropsOf(dir, t)
  if (!C) return null
  return [
    ...philosophyTiles(t, C, md),
    paletteTile(t, C), typeInUse(t, C),
    layoutTile(t, C, dir), sectionTile(t, C),
    navTile(t, C), buttonsTile(t, C),
    oneComp(C, 'field', (c, s) => `Field · ${c.placeholder ? `"${c.placeholder}", ` : ''}${c.at.h}px, r ${s.radius}${s.border ? ', ' + s.border.replace(/rgb[^)]*\)|rgba[^)]*\)/, (x) => hexOf(x)) : ''}, rest and focus`),
    oneComp(C, 'card', (c, s) => `Card · ${c.at.w}×${c.at.h}, r ${s.radius}, ${s.pad?.[0]}px inside${s.shadow ? ', a shadow' : s.border ? ', a hairline' : ', flat'}`),
    oneComp(C, 'chips', (c) => `Chips · ${(c.labels || []).slice(0, 4).join(', ')}`),
    oneComp(C, 'list', (c) => `List · ${(c.rows || []).length} rows`),
    oneComp(C, 'footer', (c) => `Footer · the first ${Math.min(700, c.at.h)}px`, 760),
    ...imageryTiles(t, C),
    voiceTile(t, C),
    ...signatureTiles(t, C, md),
  ].filter(Boolean)
}
