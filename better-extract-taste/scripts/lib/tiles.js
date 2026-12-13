// The board's measured tiles: spacing, grid, outline and voice, and the words that caption the palette, fonts and scale.
// The site's own crops live in breakdown.js; the lines these tiles set are the site's own words (render.js realCopy).
// Every tile is a <template data-auto> the canvas mounts in its own shadow root, so its CSS reads the taste's tokens live.
import { esc, tpl, BASE, fontCss, typeRole, role, primaryBtn, fit, copy, copyList, asVar } from './render.js'
import { parse, light, hueName, chroma, hex } from './color.js'
import { shadowNote } from './model.js'

const pick = (t, ...roles) => roles.map((r) => typeRole(t, r)).find(Boolean)
const fs = (t, s, max) => fontCss(t, s, s ? Math.min(1, max / s.size) : 1)
const lift = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
const plain = (s) => String(s).replace(/\*\*/g, '')
const RM = '@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }'
const SOFT = 'var(--taste-ink-soft, color-mix(in oklab, var(--taste-ink) 62%, var(--taste-ground)))'
const LINE = 'var(--taste-line, color-mix(in oklab, var(--taste-ink) 12%, var(--taste-ground)))'
const ACC = 'var(--taste-accent, var(--taste-ink))'
// a grey tile: the surface the taste lays cards on, else a step of ink into the ground
const TILE = 'var(--taste-surface, color-mix(in oklab, var(--taste-ink) 5%, var(--taste-ground)))'
const TILE2 = 'var(--taste-surface-2, color-mix(in oklab, var(--taste-ink) 9%, var(--taste-ground)))'
const CARD_R = 'var(--taste-radius-card, var(--taste-radius, 8px))'
const CTL_R = 'var(--taste-radius, 8px)'
const chev = (dark) => `<svg class="chev" viewBox="0 0 8 12" aria-hidden="true"><path d="M2 1.5 6.5 6 2 10.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const shapeOf = (r, h = 40) => (r >= 999 || r >= h / 2 - 1 ? 'pill' : r <= 1 ? 'square' : `${Math.round(r)}px`)

/* ---------- words for captions: what a designer would say looking at it ---------- */

const word = (c) => (c ? hueName(c.rgb) : '')
const isGrey = (c) => c && (chroma(c.rgb) < 0.03 || hueName(c.rgb) === 'grey' || hueName(c.rgb) === 'white' || hueName(c.rgb) === 'black')

/** "white and grey bands, one blue" */
export function paletteWords(t) {
  const P = t.palette, g = P.find((c) => c.role === 'ground')
  if (!g) return `${P.length} colours`
  const gw = word(g)
  const greys = P.filter((c) => c !== g && !/accent/.test(c.role) && isGrey(c) && (c.a ?? 1) > 0.5)
  const tints = P.filter((c) => c !== g && !/accent/.test(c.role) && !isGrey(c) && (c.a ?? 1) > 0.5)
  const acc = [...new Set(P.filter((c) => /accent/.test(c.role)).map(word))]
  const base = `${gw === 'grey' ? (light(g.rgb) < 0.5 ? 'charcoal' : 'pale grey') : gw}${greys.length ? ` and ${greys.length > 1 ? 'grey' : word(greys[0])} ${greys.some((c) => c.role === 'band') ? 'bands' : 'panels'}` : ''}`
  const tint = tints.length ? `, ${[...new Set(tints.map(word))].slice(0, 2).join(' and ')} ${tints.length > 1 ? 'tones' : 'tone'}` : ''
  return `${base}${tint}, ${acc.length ? (acc.length === 1 ? 'one ' + acc[0] : acc.join(' and ')) : 'no accent'}`
}

/** "one grotesk, display and text" */
export function fontWords(t) {
  const swap = (s) => t.fonts[s.fam]?.swap || s.fam
  const fams = [...new Set(t.type.map(swap))]
  const kind = (f) => { const x = Object.values(t.fonts).find((y) => y.swap === f)?.kind || 'sans'; return x === 'serif' ? 'serif' : x === 'mono' ? 'mono' : 'grotesk' }
  const n = ['', 'one', 'two', 'three', 'four'][fams.length] || fams.length
  const kinds = [...new Set(fams.map(kind))]
  const roles = (f) => t.type.filter((s) => swap(s) === f).map((s) => s.role)
  if (fams.length === 1) { const r = roles(fams[0]); return `one ${kinds[0]}, ${r.includes('display') ? 'display and text' : 'text only'}${t.type.every((s) => s.upper) ? ', caps only' : ''}` }
  return `${n} faces, ${kinds.length === 1 ? kinds[0] + 's' : kinds.join(' and ')}`
}

/** "48 display, 22 heading, 16 everything else" */
export function scaleWords(t) {
  const s = [...t.type].sort((a, b) => b.size - a.size)
  if (s.length <= 3) return s.map((x) => `${Math.round(x.size)} ${x.role}`).join(', ')
  return `${Math.round(s[0].size)} ${s[0].role}, ${Math.round(s[1].size)} ${s[1].role}, ${Math.round(s.at(-1).size)} to ${Math.round(s[2].size)} for the rest`
}

/** "blue pill, outline pill and › link" */
export function buttonWords(t) {
  const out = []
  for (const c of t.controls) {
    const s = c.style, r = parseFloat(s.radius) || 0, sh = shapeOf(r, c.h)
    const bg = parse(s.bg)
    if (c.kind === 'filled' && bg) out.push(`${hueName(bg)} ${sh === 'square' ? 'slab' : sh === 'pill' ? 'pill' : 'button'}`)
    else if (c.kind === 'outlined') out.push(`outline ${sh === 'pill' ? 'pill' : 'button'}`)
    else out.push(c.nav ? 'nav link' : '› link')
  }
  const u = [...new Set(out)]
  return u.length > 1 ? `${u.slice(0, -1).join(', ')} and ${u.at(-1)}` : u[0] || 'controls'
}

/* ---------- small parts every tile shares ---------- */

const dark = (t) => !!t.dark
const accentOn = (t) => !!role(t, 'accent')
/** the label style a kicker takes: the taste's caps label, else its small text */
const kicker = (t) => pick(t, 'label', 'small', 'body')

/* ---------- Spacing: the rhythm between sections, between items, and the measure ---------- */

export function spacing(t) {
  const sp = t.space || {}
  if (!sp.section && !sp.gap && !sp.width) return null
  const k = 0.32
  const mono = 'font: 400 11px/1.2 var(--taste-mono, ui-monospace, monospace); color: ' + SOFT
  return tpl('spacing', `Spacing · ${[sp.section && `${sp.section}px between sections`, sp.gap && `${sp.gap}px between items`, sp.width && `${sp.width}px measure`].filter(Boolean).join(', ')}`, 560, 6, `<style>${BASE}
  .w { padding: 28px; display: grid; grid-template-columns: 1fr 1fr; gap: 26px 28px; }
  h5 { margin: 0 0 12px; font: 500 12px/1 var(--taste-sans); color: var(--taste-ink); }
  .stack { display: grid; }
  .band { height: 58px; border-radius: min(6px, ${CARD_R}); background: ${TILE}; display: grid; align-content: center; gap: 6px; padding: 0 12px; }
  .band i { height: 5px; width: 55%; border-radius: 3px; background: var(--taste-ink); opacity: .55; } .band i + i { width: 80%; opacity: .2; }
  .gap { position: relative; height: calc(var(--taste-section, ${sp.section || 64}px) * ${k}); }
  .gap::before { content: ""; position: absolute; left: 50%; top: 2px; bottom: 2px; border-left: 1px solid ${ACC}; }
  .gap span { position: absolute; left: calc(50% + 8px); top: 50%; translate: 0 -50%; ${mono}; }
  .items { display: flex; gap: var(--taste-gap, ${sp.gap || 8}px); }
  .items i { flex: 1; height: 72px; box-sizing: border-box; border: 1px solid ${LINE}; border-radius: ${CARD_R}; background: ${TILE}; box-shadow: var(--taste-shadow, none); }
  .note { margin-top: 10px; ${mono}; }
  .ms { grid-column: 1 / -1; }
  .fr { position: relative; height: 36px; border-radius: 4px; background: repeating-linear-gradient(135deg, transparent 0 6px, color-mix(in oklab, var(--taste-ink) 7%, transparent) 6px 7px); box-shadow: inset 0 0 0 1px ${LINE}; }
  .fr b { position: absolute; top: 0; bottom: 0; left: 50%; translate: -50% 0; width: calc(var(--taste-measure, ${sp.width || 1200}px) / 1440 * 100%); background: ${TILE}; box-shadow: inset 1px 0 0 ${ACC}, inset -1px 0 0 ${ACC}; display: grid; place-items: center; ${mono}; font-weight: 400; }
</style>
<div class="w">
  <div><h5>Sections</h5><div class="stack"><div class="band"><i></i><i></i></div><div class="gap"><span>${sp.section || '–'}px</span></div><div class="band"><i></i><i></i></div></div><div class="note">shown at ${Math.round(k * 100)}%</div></div>
  <div><h5>Items</h5><div class="items"><i></i><i></i><i></i></div><div class="note">${sp.gap || '–'}px apart, at 1:1</div></div>
  ${sp.width ? `<div class="ms"><h5>Measure</h5><div class="fr"><b>${sp.width}px of 1440</b></div></div>` : ''}
</div>`)
}

/* ---------- Grid and breakpoints: the page at 390, 768 and 1440 ---------- */

export function grid(t) {
  const W = (t.profile?.layout?.widths || []).filter((w) => !w.error).sort((a, b) => a.vw - b.vw)
  const lay = (t.look?.layout || '').match(/(\d+)-column grid(?:, (\d+)px gutters)?/)
  const list = W.length ? W : lay ? [{ vw: 1440, cols: +lay[1], gutter: +(lay[2] || 24), display: typeRole(t, 'display')?.size }] : []
  if (!list.length) return null
  const H = 190, D = pick(t, 'display', 'heading')
  const cols = (w) => Math.max(1, Math.min(12, w.cols || (w.vw >= 1200 ? 12 : w.vw >= 700 ? 8 : 4)))
  const bps = (t.profile?.layout?.bps || []).map((b) => b.w)
  const frame = (w) => {
    const k = H / 900, fw = Math.round(w.vw * k * 0.62), n = cols(w), gut = Math.max(1, (w.gutter || 16) * k * 0.62)
    const ds = Math.max(5, (w.display || D?.size || 40) * k * 0.62)
    return `<div class="fr"><div class="sc" style="width:${fw}px"><div class="cols" style="gap:${gut.toFixed(1)}px">${'<i></i>'.repeat(n)}</div><div class="nb">${w.menu ? '<s></s>' : `<em>${'<u></u>'.repeat(Math.min(5, w.links || 4))}</em>`}</div><div class="hd" style="font-size:${ds.toFixed(1)}px">${esc(fit(copy('headline'), 22))}</div></div><div class="cap">${w.vw} · ${n} cols${w.gutter ? ` · ${w.gutter}px gutters` : ''}${w.display ? ` · ${w.display}px headline` : ''}</div></div>`
  }
  return tpl('grid', `Grid · ${list.map((w) => `${cols(w)} columns at ${w.vw}`).join(', ')}`, 760, 6, `<style>${BASE}
  .w { padding: 26px 26px 22px; display: flex; gap: 22px; align-items: flex-end; overflow: hidden; }
  .fr { display: grid; gap: 8px; flex: none; }
  .sc { position: relative; height: ${Math.round(H * 0.62 * 1.1)}px; border-radius: 4px; background: var(--taste-ground); box-shadow: inset 0 0 0 1px ${LINE}; overflow: hidden; }
  .cols { position: absolute; inset: 0 6%; display: flex; }
  .cols i { flex: 1; background: color-mix(in oklab, ${ACC} 10%, transparent); }
  .nb { position: absolute; left: 6%; right: 6%; top: 6px; display: flex; justify-content: flex-end; }
  .nb s { width: 10px; height: 6px; border-top: 1.5px solid var(--taste-ink); border-bottom: 1.5px solid var(--taste-ink); }
  .nb em { display: flex; gap: 4px; } .nb u { width: 9px; height: 3px; border-radius: 2px; background: color-mix(in oklab, var(--taste-ink) 35%, transparent); }
  .hd { position: absolute; left: 6%; right: 6%; top: 26%; color: var(--taste-ink); ${D ? `font-family: '${t.fonts[D.fam]?.swap || 'inherit'}', var(--taste-sans); font-weight: ${D.weight}; letter-spacing: ${D.ls}em;` : ''} line-height: 1.2; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; text-overflow: ellipsis; }
  .cap { font: 400 11px/1.3 var(--taste-sans); color: ${SOFT}; }
  .bp { margin: 0 26px 22px; font: 400 11px/1.3 var(--taste-mono, ui-monospace, monospace); color: ${SOFT}; }
</style>
<div class="w">${list.map(frame).join('')}</div>${bps.length ? `<div class="bp">breakpoints in the CSS: ${bps.join(', ')}px</div>` : ''}`)
}

/* ---------- Page outline: the top bar and each section, as a wireframe ---------- */

export function outline(t) {
  const O = t.profile?.outline
  if (!O?.sections?.length) return null
  const k = 260 / 1440
  const fill = (s) => s.paint?.kind === 'picture' ? `repeating-linear-gradient(135deg, ${TILE2} 0 5px, ${TILE} 5px 10px)` : s.paint?.kind === 'gradient' ? `linear-gradient(120deg, ${TILE}, color-mix(in oklab, ${ACC} 30%, var(--taste-ground)))` : asVar(t, s.paint?.c || 'var(--taste-ground)')
  const sec = (s, i) => {
    const h = Math.round(Math.max(30, Math.min(150, s.h * k)))
    const al = s.H?.align === 'centre' ? 'center' : 'flex-start'
    const parts = []
    if (s.label) parts.push('<u class="lb"></u>')
    if (s.H) parts.push(`<b style="width:${Math.min(86, 14 + s.H.words * 7)}%;height:${Math.max(3, Math.min(10, s.H.fs * k)).toFixed(1)}px"></b>`)
    if (s.sub) parts.push('<u class="sb"></u>')
    const acts = (s.acts || []).filter((a) => a.k !== 'field').slice(0, 2)
    if (s.form) parts.push('<span class="fm"><i></i></span>')
    else if (acts.length) parts.push(`<span class="ac">${acts.map((a) => `<i class="${a.k}"></i>`).join('')}</span>`)
    const it = s.items || s.cells
    if (it) parts.push(`<span class="it">${'<i></i>'.repeat(Math.min(6, it.row || it.n))}</span>`)
    if (s.logos) parts.push(`<span class="lg">${'<i></i>'.repeat(Math.min(8, s.logos.n))}</span>`)
    const why = [s.H ? (s.H.align === 'centre' ? 'centred' : 'left') : 'no headline', s.split, it && `${it.n} ${it.logo ? 'logo cells' : it.pic ? 'picture cards' : 'boxes'}`, s.logos && `${s.logos.n} logos`, s.form && 'a form', s.paint?.kind === 'picture' && 'on a picture'].filter(Boolean).join(', ')
    return `<div class="sec"><div class="s" style="height:${h}px;background:${fill(s)};align-items:${al}">${parts.join('')}</div><div class="cap"><b>${i + 1}</b> ${s.h}px<br>${esc(why)}</div></div>`
  }
  const N = O.nav
  return tpl('outline', `Outline · top bar and ${O.sections.length} sections, top to bottom`, 520, 6, `<style>${BASE}
  .w { padding: 24px 26px; display: grid; gap: 4px; }
  .sec { display: grid; grid-template-columns: 260px 1fr; gap: 16px; align-items: start; }
  .s { display: flex; flex-direction: column; justify-content: center; gap: 4px; padding: 6px 14px; box-sizing: border-box; overflow: hidden; box-shadow: inset 0 0 0 1px ${LINE}; }
  .s b { display: block; border-radius: 2px; background: var(--taste-ink); }
  .s u { display: block; height: 3px; border-radius: 2px; background: color-mix(in oklab, var(--taste-ink) 35%, transparent); }
  .s .lb { width: 18%; } .s .sb { width: 48%; }
  .ac, .it, .lg, .fm { display: flex; gap: 4px; }
  .ac i { width: 22px; height: 7px; border-radius: ${t.shape?.control === 999 ? '9px' : '2px'}; box-shadow: inset 0 0 0 1px var(--taste-ink); }
  .ac i.filled { background: ${ACC}; box-shadow: none; }
  .fm i { width: 64px; height: 8px; border-radius: 2px; box-shadow: inset 0 0 0 1px var(--taste-ink); }
  .it i { flex: 1; max-width: 40px; height: 16px; border-radius: 2px; background: ${TILE2}; box-shadow: inset 0 0 0 1px ${LINE}; }
  .lg i { width: 14px; height: 4px; border-radius: 1px; background: color-mix(in oklab, var(--taste-ink) 30%, transparent); }
  .cap { font: 400 11px/1.35 var(--taste-sans); color: ${SOFT}; padding-top: 4px; }
  .cap b { font-weight: 500; color: var(--taste-ink); margin-right: 4px; }
  .nav { height: ${Math.max(10, Math.round((N?.h || 56) * k))}px; display: flex; align-items: center; gap: 4px; padding: 0 10px; box-shadow: inset 0 0 0 1px ${LINE}; background: ${N?.bg && parse(N.bg)?.[3] > 0.05 ? asVar(t, N.bg) : 'var(--taste-ground)'}; }
  .nav b { width: 18px; height: 4px; border-radius: 1px; background: var(--taste-ink); margin-right: auto; }
  .nav u { width: 10px; height: 3px; border-radius: 1px; background: color-mix(in oklab, var(--taste-ink) 35%, transparent); }
  .nav i { width: 16px; height: 6px; border-radius: 3px; background: ${ACC}; margin-left: 4px; }
</style>
<div class="w">${N ? `<div class="sec"><div class="nav"><b></b>${'<u></u>'.repeat(Math.min(6, (N.items || []).filter((x) => x.k === 'link').length))}${(N.items || []).some((x) => x.k === 'filled') ? '<i></i>' : ''}</div><div class="cap">top bar ${N.h}px, ${/fixed|sticky/.test(N.pos) ? N.pos : 'scrolls away'}</div></div>` : ''}${O.sections.map(sec).join('')}</div>`)
}

/* ---------- voice: how the site writes, with its own lines ---------- */

export function voice(t) {
  const V = t.profile?.voice
  const D = pick(t, 'display', 'heading'), B = pick(t, 'body')
  const btn = primaryBtn(t)
  const wc = (s) => plain(s).split(/\s+/).filter(Boolean).length
  const figs = V ? [
    V.tone && [V.tone.words, 'words a sentence'],
    V.tone && [`${V.tone.you >= V.tone.we ? V.tone.you : V.tone.we}%`, V.tone.you >= V.tone.we ? 'talk to you' : 'speak as we'],
    V.headlines && [V.headlines.casing, 'case headlines'],
    V.cta && [`${V.cta.verb}/${V.cta.n}`, 'actions start with a verb'],
  ].filter(Boolean) : []
  const tone = V?.tone ? `${V.tone.words <= 9 ? 'short' : V.tone.words <= 16 ? 'medium' : 'long'} sentences, ${V.headlines?.casing || 'sentence'} case${V.tone.you >= 15 ? ', talks to you' : V.tone.we >= 15 ? ', speaks as we' : ''}` : 'the Copy lines, set in their roles'
  return tpl('voice', `Voice · ${tone}`, 600, 7, `<style>${BASE}
  ${btn.css}
  .w { padding: 28px 30px; display: grid; gap: 22px; }
  .f { display: grid; grid-template-columns: repeat(${Math.max(1, figs.length)}, 1fr); gap: 14px; padding-bottom: 20px; border-bottom: 1px solid ${LINE}; }
  .f b { display: block; font: 500 24px/1.1 var(--taste-display, var(--taste-sans)); letter-spacing: -0.02em; color: var(--taste-ink); }
  .f span, .n { font: 400 11px/1.35 var(--taste-sans); color: ${SOFT}; }
  .r { display: grid; grid-template-columns: 1fr 150px; gap: 16px; align-items: baseline; }
  .h { ${fs(t, D, 30)} color: var(--taste-ink); text-wrap: balance; }
  .p { ${fontCss(t, B, B && B.size > 16 ? 16 / B.size : 1)} color: ${SOFT}; }
  .n { text-align: right; }
  ${RM}
</style>
<div class="w">${figs.length ? `<div class="f">${figs.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>` : ''}
<div class="r"><div class="h">${esc(copy('headline'))}</div><div class="n">headline · ${wc(copy('headline'))} words${/\.$/.test(copy('headline')) ? ', full stop' : ''}</div></div>
<div class="r"><div class="p">${esc(copy('sentence'))}</div><div class="n">sentence · ${wc(copy('sentence'))} words</div></div>
<div class="r"><div>${btn.html(fit(copy('action'), 18))}</div><div class="n">action · ${wc(copy('action'))} word${wc(copy('action')) > 1 ? 's' : ''}${/^[a-z]/i.test(copy('action')) ? ', a verb first' : ''}</div></div></div>`)
}

/** the source caption: what it is and that it is for reference only */
export function sourceNote(r) {
  const [w, h] = r.size || [1440, 900]
  return r.kind === 'url' ? `${w} × ${h} desktop capture of ${String(r.ref)}${r.at ? ', ' + r.at : ''} · reference only` : `${r.kind} · ${w}×${h}px · reference only`
}

export { shadowNote, hex }
