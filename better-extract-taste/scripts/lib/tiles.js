// The board's kit tiles: each one a component set in the measured taste, with the invented brand and lines from ## Copy.
// Nothing here is the source's own (no words, no pictures, no logo): pictures are drawn from the palette, words are Copy.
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

/* ---------- Hero: the first screen's composition, rebuilt with the invented brand ---------- */

export function hero(t) {
  const O = t.profile?.outline, S = O?.sections?.[0], N = O?.nav
  const D = pick(t, 'display', 'heading', 'body'), B = pick(t, 'body', 'small'), K = kicker(t)
  const btn = primaryBtn(t)
  const centred = !S || S.H?.align === 'centre'
  const split = S?.split && /picture right|picture left/.test(S.split) ? (/picture right/.test(S.split) ? 'r' : 'l') : ''
  const paint = S?.paint?.kind === 'colour' && S.paint.c ? asVar(t, S.paint.c) : 'var(--taste-ground)'
  const picture = S ? S.pics > 0 || S.picArea > 0.15 || S.paint?.kind === 'picture' : true
  const acts = S?.form ? 'form' : Math.min(2, Math.max(1, (S?.acts || []).filter((a) => a.k !== 'field').length || 2))
  const actions = copyList('actions')
  const links = copyList('chips').slice(0, Math.min(4, Math.max(2, (N?.items || []).filter((x) => x.k === 'link').length || 4)))
  const navBtn = N ? (N.items || []).some((x) => x.k === 'filled') : true
  // the picture: a product window for an interface taste, a drawn object on a band for a picture-led one
  const scene = (t.motion?.media || []).some((v) => v.y < 900 && !v.video && /canvas/i.test(v.tag || ''))
  // the measured hero first: its ground pattern, an inset panel or a framed product, a deck or run of pictures in their
  // own colours, the strip under it; the drawn stand-ins only when the outline did not see the picture
  const real = heroPicture(t)
  // a wide picture that starts at the top of the hero with the words over it (a product screenshot as the backdrop)
  // is laid as measured rather than framed under the words
  const backdrop = !!(real && S?.place?.rel === 'behind the words' && real.at && real.shown && real.shown[0] >= 900 && real.at[1] - (S.y || 0) < 220)
  const built = backdrop ? null : builtHero(t, S, real)
  const kind = built ? 'built' : real ? 'real' : scene ? 'field' : !dark(t) && (t.imagery ?? 0) >= 0.12 && t.profile?.outline?.devices ? 'object' : 'window'
  // the site's own hero picture, as wide as it was shown (a share of 1440), centred or on the measured side
  const realW = real ? Math.min(100, Math.round((real.shown[0] / 1440) * 100)) : 0
  // a picture the outline saw behind the words (a product screenshot the headline sits over) goes where it was measured,
  // at the tile's scale, with the words on top of it
  const over = kind === 'real' && !split && backdrop
  const k = 880 / 1440, top = S?.y != null ? S.y : 0
  const overCss = over ? `.stage { position: relative; min-height: ${Math.round(Math.min(700, Math.max(420, (S.h || 900) * k)))}px; box-sizing: border-box; padding-bottom: 40px; align-content: start; }
  .copy { align-content: start; }
  .art::after { content: ""; position: absolute; inset: 0; background: linear-gradient(${centred ? '180deg' : '90deg'}, var(--taste-ground) 0%, color-mix(in oklab, var(--taste-ground) 72%, transparent) 42%, transparent 72%); }
  .art { position: absolute; inset: 0; height: auto; margin: 0; overflow: hidden; z-index: 0; }
  .rh { position: absolute; left: ${Math.round(Math.max(0, real.at[0]) * k)}px; top: ${Math.round(Math.max(0, real.at[1] - top) * k)}px; width: ${Math.round(real.shown[0] * k)}px; height: auto; max-width: none; }
  .copy { position: relative; z-index: 1; }` : ''
  const art = built ? built.html : kind === 'real' ? `<img class="rh" src="assets/${encodeURI(real.file)}" alt="">` : kind === 'field' ? fieldArt() : kind === 'object' ? objectArt() : windowArt()
  const head = `<div class="copy">
      ${S?.label || !S ? `<div class="eye" style="${fontCss(t, K)}">${esc(copy('brand'))}</div>` : `<div class="eye brand">${esc(copy('brand'))}</div>`}
      <h1 style="${fs(t, D, split ? 52 : 68)}">${esc(copy('headline'))}</h1>
      <p class="sub" style="${fs(t, B, 18)}">${esc(copy('sentence'))}</p>
      <div class="acts">${acts === 'form' && S?.form?.inside ? `<span class="fbox"><span class="ph">${esc(fit(copy('label'), 22))}</span>${btn.html(fit(copy('action'), 16))}</span>` : acts === 'form' ? `<span class="field">${esc(fit(copy('label'), 22))}</span>${btn.html(fit(copy('action'), 16))}` : btn.html(fit(copy('action'), 16)) + (acts > 1 ? btn.ghost(fit(actions[0] || copy('label'), 16)) : '')}</div>
    </div>`
  const nav = `<nav class="bar"><b class="logo">${esc(copy('brand'))}</b><span class="links">${links.map((l) => `<span>${esc(fit(l, 14))}</span>`).join('')}</span>${navBtn ? `<span class="nb">${esc(fit(copy('action'), 14))}</span>` : ''}</nav>`
  const what = `${centred ? 'centred' : 'left-set'} headline${built ? built.what : split ? `, ${split === 'r' ? 'picture right' : 'picture left'}` : picture ? { real: `, the site's own ${real?.role === 'product render' ? 'product render' : 'picture'} ${over ? 'behind it, placed as measured' : 'under it'} (reference only)`, field: ', a dot-field horizon under it', object: ', the product open under it', window: ', a product window under it' }[kind] : ''}`
  return tpl('hero', `Hero · ${what}`, 880, 2, `<style>${BASE}
  ${btn.css}
  :host { background: ${paint}; }
  ${built ? built.ground : ''}
  .bar { display: flex; align-items: center; gap: 22px; height: 52px; padding: 0 28px; border-bottom: 1px solid ${N?.line ? LINE : 'transparent'}; }
  .logo { font: 600 15px/1 var(--taste-display, var(--taste-sans)); letter-spacing: -0.01em; color: var(--taste-ink); }
  .links { display: flex; gap: 20px; font: 400 13px/1 var(--taste-sans); color: ${SOFT}; ${N?.items?.some((x) => x.side === 'centre') ? 'margin: 0 auto;' : 'margin-right: auto;'} }
  .nb { font: 500 12px/1 var(--taste-sans); padding: 8px 12px; border-radius: ${CTL_R}; background: var(--taste-ink); color: var(--taste-ground); }
  .stage { display: grid; ${split ? `grid-template-columns: ${split === 'r' ? '1fr 1fr' : '1fr 1fr'}; align-items: center; gap: 32px;` : ''} padding: ${split ? '56px 44px 56px' : '52px 44px 0'}; }
  .copy { display: grid; gap: 14px; ${centred && !split ? 'justify-items: center; text-align: center;' : 'justify-items: start;'} ${split === 'l' ? 'order: 2;' : ''} }
  .eye { color: var(--taste-ink); }
  .eye.brand { font: 600 14px/1.2 var(--taste-sans); }
  h1 { margin: 0; color: var(--taste-ink); text-wrap: balance; max-width: 13em; }
  .sub { margin: 0; color: ${SOFT}; max-width: 32em; text-wrap: pretty; }
  .acts { display: flex; gap: 10px; align-items: center; margin-top: 8px; }
  .fbox { display: inline-flex; align-items: center; gap: 8px; padding: 5px 5px 5px 14px; min-width: 300px; box-sizing: border-box; border-radius: ${S?.form?.r ? Math.round(S.form.r * 0.85) + 'px' : CTL_R}; border: ${S?.form?.border ? '1px solid ' + LINE : '0'}; background: color-mix(in oklab, var(--taste-ground) 92%, var(--taste-ink)); }
  .fbox .ph { flex: 1; color: ${SOFT}; font: 400 14px/1.3 var(--taste-sans); white-space: nowrap; }
  .field { display: inline-flex; align-items: center; height: 40px; min-width: 200px; padding: 0 14px; box-sizing: border-box; border-radius: ${CTL_R}; border: 1px solid ${LINE}; background: var(--taste-ground); color: ${SOFT}; font: 400 14px/1 var(--taste-sans); }
  .art { position: relative; ${split ? 'height: 320px;' : 'height: 300px; margin-top: 40px;'} }
  ${built ? built.css : over ? overCss : kind === 'real' ? `.art { display: flex; justify-content: center; align-items: flex-start; overflow: hidden; ${split ? '' : 'margin-left: -44px; margin-right: -44px;'} } .rh { width: ${realW}%; max-width: none; height: auto; object-fit: contain; }` : { field: FIELD_CSS, object: OBJECT_CSS, window: WINDOW_CSS }[kind]}
  ${RM}
</style>
${nav}
<div class="stage">${head}<div class="art" aria-hidden="true">${art}</div></div>`)
}

const WINDOW_CSS = `.win { position: absolute; left: 6%; right: 6%; top: 0; bottom: -1px; border-radius: ${CARD_R} ${CARD_R} 0 0; background: ${TILE}; box-shadow: var(--taste-shadow, 0 0 0 1px ${LINE}); overflow: hidden; display: grid; grid-template-columns: 22% 1fr; }
  .side { border-right: 1px solid ${LINE}; padding: 16px 12px; display: grid; align-content: start; gap: 9px; }
  .side i { display: block; height: 7px; border-radius: 4px; background: color-mix(in oklab, var(--taste-ink) 16%, transparent); }
  .side i:nth-child(1) { width: 60%; background: var(--taste-ink); opacity: .7; } .side i:nth-child(3) { width: 80%; } .side i:nth-child(4) { width: 55%; } .side i:nth-child(5) { width: 70%; background: ${ACC}; opacity: .85; }
  .main { padding: 18px 20px; display: grid; align-content: start; gap: 12px; }
  .row { display: grid; grid-template-columns: 14px 1fr 60px 40px; gap: 12px; align-items: center; height: 26px; border-bottom: 1px solid ${LINE}; }
  .row b { width: 10px; height: 10px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px ${SOFT}; }
  .row:nth-child(2) b { background: ${ACC}; box-shadow: none; }
  .row i { height: 6px; border-radius: 3px; background: color-mix(in oklab, var(--taste-ink) 22%, transparent); }
  .row i + i { background: color-mix(in oklab, var(--taste-ink) 12%, transparent); }
  .row:nth-child(odd) i:first-of-type { width: 70%; } .row:nth-child(3n) i:first-of-type { width: 48%; }
  .head { display: flex; gap: 8px; align-items: center; height: 22px; }
  .head i { height: 8px; width: 120px; border-radius: 4px; background: var(--taste-ink); opacity: .75; }
  .head s { margin-left: auto; height: 18px; width: 54px; border-radius: var(--taste-radius, 6px); background: color-mix(in oklab, var(--taste-ink) 10%, transparent); }`
// a field of dots laid back to a horizon, drifting: the drawn scene a canvas hero would hold, in the accent
const FIELD_CSS = `.art { overflow: hidden; margin-left: -44px; margin-right: -44px; }
  .fd { position: absolute; inset: 0; perspective: 420px; perspective-origin: 50% 0; }
  .pl { position: absolute; left: -40%; right: -40%; top: 18%; height: 190%; transform: rotateX(72deg); transform-origin: 50% 0; background-image: radial-gradient(circle, color-mix(in oklab, ${ACC} 90%, transparent) 0 1.15px, transparent 1.7px); background-size: 10px 10px; animation: drift 9s linear infinite; -webkit-mask-image: radial-gradient(ellipse 60% 55% at 50% 0%, #000 30%, transparent 75%); mask-image: radial-gradient(ellipse 60% 55% at 50% 0%, #000 30%, transparent 75%); }
  .pl + .pl { background-image: radial-gradient(circle, color-mix(in oklab, var(--taste-ink) 55%, transparent) 0 0.9px, transparent 1.4px); background-size: 10px 10px; background-position: 5px 5px; opacity: .55; }
  .hz { position: absolute; left: 0; right: 0; top: 18%; height: 1px; background: linear-gradient(90deg, transparent, color-mix(in oklab, ${ACC} 70%, transparent) 30%, color-mix(in oklab, ${ACC} 70%, transparent) 70%, transparent); }
  @keyframes drift { to { background-position: 0 100px; } }`
/** the hero's picture as the outline measured it: an inset panel (or framed product) holding a product window, a deck or
 * a run of pictures painted in the colours sampled from the real ones (photos get grain, patterned panels their marks),
 * the strip of labelled numbers under it, and the dotted ground behind it all. null when the outline saw no picture. */
export function builtHero(t, S, real = null) {
  if (!S) return null
  const P = S.place, D = S.items?.deck ? S.items : null
  const looks = [...(D?.looks || []), ...(P?.looks || [])]
  if (!P && !D) return null
  const hexes = (pred) => looks.filter(pred).flatMap((l) => l.hex || []).filter((h) => { const c = parse(h); return c && chroma(c) > 0.025 })
  const warm = [...new Set(hexes((l) => l.material === 'a photo'))].map(rgbOf)
  const greys = [...new Set(looks.filter((l) => l.pattern || (l.names || []).every((n) => /grey|white|black/.test(n))).flatMap((l) => l.hex || []))].map(rgbOf)
  const pat = S.pattern
  const ground = pat?.kind === 'dots' ? `.stage { background-image: radial-gradient(circle, ${pat.c} ${Math.max(0.9, (pat.tile || 12) * 0.07).toFixed(2)}px, transparent ${Math.max(1.4, (pat.tile || 12) * 0.12).toFixed(2)}px); background-size: ${Math.round((pat.tile || 12) * 0.62)}px ${Math.round((pat.tile || 12) * 0.62)}px; }`
    : pat?.kind === 'grid lines' ? `.stage { background-image: linear-gradient(${pat.c || LINE} 1px, transparent 1px), linear-gradient(90deg, ${pat.c || LINE} 1px, transparent 1px); background-size: ${Math.round((pat.tile || 24) * 0.62)}px ${Math.round((pat.tile || 24) * 0.62)}px; }` : ''
  const strip = (S.strips || []).find((x) => x.at === 'under' && x.pairs >= 3)
  const stripHtml = strip ? `<div class="tk">${Array.from({ length: 6 }, (_, i) => { const st = stats()[i % Math.max(1, stats().length)]; return `<span>${esc(fit(st?.[1] || copy('label'), 22))}<em>${esc(fit(st?.[0] || String([142, 96, 18][i % 3]), 8))}</em></span>` }).join('')}</div>` : ''
  const stripCss = strip ? `.tk { position: absolute; left: -44px; right: -44px; bottom: 0; height: 30px; display: flex; align-items: center; gap: 22px; padding: 0 20px; border-top: 1px solid ${LINE}; background: var(--taste-ground); overflow: hidden; white-space: nowrap; font: 500 8px/1 var(--taste-sans); letter-spacing: .06em; text-transform: ${strip.label?.upper ? 'uppercase' : 'none'}; color: ${SOFT}; z-index: 3; }
  .tk span { display: inline-flex; align-items: center; gap: 6px; } .tk em { font-style: normal; color: var(--taste-ink); padding: 3px 5px; border-radius: ${strip.chip?.r ?? 4}px; background: ${strip.chip ? 'color-mix(in oklab, var(--taste-ink) 6%, transparent)' : 'none'}; }` : ''
  const grain = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E")`
  // one picture card: a sampled photo colour as a soft-lit texture, or a grey panel with its marks
  // the site's own pictures from the first sections paint the deck's cards when they were saved
  const ownPics = files(t, ['photo', 'illustration', 'product render', 'texture'], (a) => (a.section || 9) <= 2 && a.comp !== 'nav' && a.comp !== 'logo' && (a.w || 0) >= 200)
    .sort((a, b) => (a.section || 9) - (b.section || 9) || area(b) - area(a))
  const paintOf = (i) => {
    if (ownPics.length >= 3 && (D || P?.run)) return `background: url("assets/${encodeURI(ownPics[i % ownPics.length].file)}") center / cover no-repeat;`
    if (warm.length && (i % 3 !== 2 || !greys.length)) { const a = warm[i % warm.length], b = warm[(i + 1) % warm.length]; return `background: ${grain}, radial-gradient(120% 90% at 28% 18%, color-mix(in oklab, ${a} 70%, #fff), transparent 62%), linear-gradient(155deg, ${a}, color-mix(in oklab, ${b} 75%, #000)); background-blend-mode: overlay, normal, normal;` }
    const g = greys[i % Math.max(1, greys.length)] || '#9a9a9a'
    return `background: repeating-linear-gradient(45deg, color-mix(in oklab, ${g} 80%, #fff) 0 2px, transparent 2px 9px), ${g};`
  }
  let html = '', css = '', what = ''
  if (D || P?.run) {
    // a row of picture cards off both edges, the middle one forward, a white UI card laid on the front one
    const n = 7
    // (paints go in the stylesheet: the grain's data URL holds quotes an inline style attribute cannot)
    html = `<div class="dk">${Array.from({ length: n }, (_, i) => `<i${i === 3 ? ' class="f"' : ''}>${i === 3 && (D?.inner?.ui || D) ? `<b><s></s><s></s><s></s></b>` : ''}</i>`).join('')}</div>`
    css = `.art { overflow: hidden; margin-left: -44px; margin-right: -44px; }
  ${Array.from({ length: n }, (_, i) => `.dk i:nth-child(${i + 1}) { ${paintOf(i)} }`).join('\n  ')}
  .dk { position: absolute; left: 50%; top: 18px; display: flex; gap: 14px; align-items: center; translate: -50% 0; }
  .dk i { position: relative; width: 170px; height: 116px; flex: none; border-radius: ${D?.r ? Math.min(D.r, 12) + 'px' : '4px'}; overflow: hidden; scale: .82; box-shadow: 0 10px 24px -16px rgba(0,0,0,.45); }
  .dk i.f { width: 250px; height: 168px; scale: 1; z-index: 1; }
  .dk b { position: absolute; left: 16%; top: 22%; width: 60%; padding: 9px; border-radius: 8px; background: rgba(255,255,255,.95); display: grid; gap: 5px; box-shadow: 0 6px 12px -6px rgba(0,0,0,.3); }
  .dk s { height: 5px; border-radius: 3px; background: color-mix(in oklab, var(--taste-ink) 22%, transparent); } .dk s:first-child { width: 70%; background: color-mix(in oklab, var(--taste-ink) 55%, transparent); } .dk s:last-child { width: 45%; }
  ${stripCss}`
    what = `, ${D ? 'a deck of picture cards' : 'a run of pictures'} under it${ownPics.length >= 3 ? ", the site's own pictures" : warm.length ? ' in the sampled photo colours' : ''}${strip ? ', the number strip below' : ''}`
  } else {
    // an inset panel (or the framed picture itself) holding the product
    const pn = P.panel, r = Math.min(16, Math.round((pn?.r || P.r || 8) * 0.8))
    const fill = pn?.bg ? asVar(t, pn.bg) : TILE
    const photo = warm.length && !looks.some((l) => /interface/.test(l.material))
    html = `<div class="pn">${real ? `<img class="rp" src="assets/${encodeURI(real.file)}" alt="">` : photo ? '' : windowArt()}</div>`
    css = `.pn { position: absolute; left: 0; right: 0; top: 0; bottom: ${strip ? '30px' : '-1px'}; border-radius: ${r}px ${r}px ${strip ? `${r}px ${r}px` : '0 0'}; background: ${fill}; ${pn?.border ? `box-shadow: inset 0 0 0 1px ${LINE};` : ''} overflow: hidden; padding: ${pn ? '20px 20px 0' : '0'}; box-sizing: border-box; }
  ${photo ? `.pn { ${paintOf(0)} }` : ''}
  .pn .rp { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top; border-radius: ${pn ? Math.max(0, r - 6) : 0}px ${pn ? Math.max(0, r - 6) : 0}px 0 0; }
  .pn .win { position: relative; left: auto; right: auto; top: auto; bottom: auto; height: calc(100% + 1px); ${pn ? '' : 'border-radius: 0;'} }
  ${WINDOW_CSS}
  ${stripCss}`
    what = `, ${real ? `the site's own picture ${pn ? 'in an inset panel' : 'framed'}` : pn ? 'the product in an inset panel' : photo ? 'a photo panel' : 'the product framed'} under it${strip ? ', the number strip below' : ''}`
  }
  if (pat) what = `, on a ${pat.kind === 'dots' ? 'dotted' : 'patterned'} ground` + what
  return { html: html + stripHtml, css, ground, what }
}

const fieldArt = () => '<div class="fd"><div class="pl"></div><div class="pl"></div></div><div class="hz"></div>'
const windowArt = () => `<div class="win"><div class="side"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="main"><div class="head"><i></i><s></s></div>${'<div class="row"><b></b><i></i><i></i><i></i></div>'.repeat(7)}</div></div>`

const OBJECT_CSS = `.obj { position: absolute; left: 50%; top: 6px; width: 440px; height: 290px; translate: -50% 0; }
  .lid, .base { position: absolute; top: 0; width: 218px; height: 286px; border-radius: 22px; background: linear-gradient(160deg, color-mix(in oklab, var(--taste-ink) 72%, var(--taste-ground)), var(--taste-ink)); box-shadow: 0 30px 60px -30px color-mix(in oklab, var(--taste-ink) 60%, transparent); }
  .lid { left: 2px; transform: perspective(900px) rotateY(14deg); transform-origin: right center; }
  .base { right: 2px; transform: perspective(900px) rotateY(-14deg); transform-origin: left center; }
  .scr { position: absolute; inset: 7px; border-radius: 16px; overflow: hidden; background: linear-gradient(180deg, color-mix(in oklab, ${ACC} 55%, var(--taste-ground)) 0%, color-mix(in oklab, ${ACC} 20%, var(--taste-ground)) 46%, color-mix(in oklab, var(--taste-ink) 35%, ${ACC}) 47%, color-mix(in oklab, var(--taste-ink) 70%, ${ACC}) 100%); }
  .scr::after { content: ""; position: absolute; left: -10%; right: -10%; top: 44%; height: 30%; border-radius: 50%; background: color-mix(in oklab, var(--taste-ink) 45%, ${ACC}); filter: blur(1px); }
  .apps { position: absolute; right: 16px; top: 22px; display: grid; grid-template-columns: repeat(4, 22px); gap: 9px; z-index: 1; }
  .apps i { width: 22px; height: 22px; border-radius: 6px; background: color-mix(in oklab, var(--taste-ground) 82%, transparent); }
  .apps i:nth-child(3n+1) { background: color-mix(in oklab, ${ACC} 80%, var(--taste-ground)); }
  .apps i:nth-child(5n) { background: color-mix(in oklab, var(--taste-ink) 60%, var(--taste-ground)); }
  .clock { position: absolute; left: 18px; top: 18px; z-index: 1; font: 300 44px/1 var(--taste-display, var(--taste-sans)); color: var(--taste-ground); letter-spacing: -0.02em; }
  .pill { position: absolute; left: 50%; bottom: 14px; translate: -50% 0; z-index: 2; display: flex; align-items: center; gap: 22px; padding: 7px 8px 7px 16px; border-radius: 999px; background: color-mix(in oklab, var(--taste-ground) 88%, transparent); backdrop-filter: blur(10px); box-shadow: 0 0 0 1px ${LINE}; font: 500 11px/1.25 var(--taste-sans); color: var(--taste-ink); white-space: nowrap; }
  .pill em { font-style: normal; color: ${SOFT}; display: block; font-weight: 400; }
  .pill b { font-weight: 500; padding: 5px 11px; border-radius: 999px; background: ${ACC}; color: var(--taste-ground); }`
const objectArt = () => `<div class="obj"><div class="lid"><div class="scr"><span class="clock">9:41</span></div></div><div class="base"><div class="scr"><div class="apps">${'<i></i>'.repeat(16)}</div></div></div></div><div class="pill"><span>${esc(fit(copyList('stats')[0]?.split(':')[0] || copy('label'), 18))}<em>${esc(fit(copy('title'), 30))}</em></span><b>${esc(fit(copy('action'), 10))}</b></div>`

/* ---------- Text: an intro paragraph in the soft ink, a few phrases lifted to the ink ---------- */

export function text(t) {
  const B = pick(t, 'body', 'small')
  const centred = t.profile?.outline?.sections?.[0]?.H?.align === 'centre'
  const soft = role(t, 'ink-soft') || null
  return tpl('text', `Text · ${soft ? word(soft) : 'soft'} intro with lifted phrases`, 560, 2, `<style>${BASE}
  p { margin: 0; padding: 40px 44px; color: ${SOFT}; ${fontCss(t, B, B && B.size < 16 ? 17 / B.size : 1)} line-height: 1.55; ${centred ? 'text-align: center;' : ''} text-wrap: pretty; }
  b { color: var(--taste-ink); font-weight: inherit; }
</style>
<p>${lift(copy('intro'))}</p>`)
}

/* ---------- Section head: an eyebrow, the heading, a rule with the accent's tick ---------- */

export function sectionHead(t) {
  // the site's own arrow when it was saved
  const own = realIcon(t, 'arrow'), ch = () => (own ? iconSvg(own, 'chev ri') : chev())
  const H = pick(t, 'heading', 'display', 'body'), K = kicker(t)
  const more = copyList('actions')[1] || copyList('actions')[0] || copy('label')
  const acc = accentOn(t)
  return tpl('section-head', `Section head · ${acc ? word(role(t, 'accent')) + ' icon' : 'square'} eyebrow, heading, tick rule`, 640, 2, `<style>${BASE}
  .w { padding: 34px 36px 30px; }
  .eye { display: flex; align-items: center; gap: 8px; color: ${SOFT}; ${fontCss(t, K)} }
  .eye i { width: 12px; height: 12px; border-radius: min(3px, ${CTL_R}); background: ${ACC}; display: grid; place-items: center; }
  .eye i::after { content: ""; width: 6px; height: 6px; background: linear-gradient(90deg, var(--taste-ground) 0 2px, transparent 2px 4px, var(--taste-ground) 4px); clip-path: polygon(0 40%, 33% 40%, 33% 0, 66% 0, 66% 20%, 100% 20%, 100% 100%, 0 100%); }
  .row { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-top: 12px; }
  h3 { margin: 0; color: var(--taste-ink); ${fs(t, H, 40)} text-wrap: balance; }
  a { flex: none; display: inline-flex; align-items: center; gap: 5px; padding: 6px 10px; border-radius: ${CTL_R}; background: ${TILE}; color: var(--taste-ink); font: 400 12px/1 var(--taste-sans); text-decoration: none; transition: background-color var(--taste-hover, 150ms ease); }
  a:hover { background: ${TILE2}; }
  a:focus-visible { outline: 2px solid ${ACC}; outline-offset: 2px; }
  .chev { width: 6px; height: 9px; } .chev.ri { width: 12px; height: 12px; }
  .rule { position: relative; height: 1px; margin-top: 20px; background: ${LINE}; }
  .rule i { position: absolute; left: 0; top: 0; width: 10px; height: 1px; background: ${acc ? ACC : 'var(--taste-ink)'}; }
  ${RM}
</style>
<div class="w"><div class="eye"><i></i>${esc(copy('eyebrow'))}</div><div class="row"><h3>${esc(copy('title'))}</h3><a href="#" tabindex="-1">${esc(fit(more, 14))}${ch()}</a></div><div class="rule"><i></i></div></div>`)
}

/* ---------- Cards ---------- */

const stats = () => copyList('stats').slice(0, 4).map((x) => { const i = x.indexOf(':'); return i > 0 ? [x.slice(0, i).trim(), x.slice(i + 1).trim()] : [x, ''] })

export function cardStats(t) {
  const H = pick(t, 'heading', 'display', 'body'), D = pick(t, 'display', 'heading'), S = pick(t, 'small', 'body')
  const tile = role(t, 'surface') || role(t, 'surface-2')
  return tpl('card-stats', `Card · stats on a ${tile ? (isGrey(tile) ? 'grey' : word(tile)) : 'soft'} tile`, 560, 2, `<style>${BASE}
  .w { padding: 26px; }
  .tile { background: ${TILE}; border-radius: ${CARD_R}; padding: 34px 36px 36px; }
  h4 { margin: 0 0 28px; color: var(--taste-ink); ${fs(t, H, 22)} max-width: 17em; text-wrap: balance; }
  .g { display: grid; grid-template-columns: 1fr 1fr; gap: 26px 30px; }
  .v { color: var(--taste-ink); ${fs(t, D, 32)} line-height: 1.1; font-variant-numeric: tabular-nums; }
  .l { margin-top: 6px; color: ${SOFT}; ${fontCss(t, S, S && S.size > 13 ? 13 / S.size : 1)} }
</style>
<div class="w"><div class="tile"><h4>${esc(copy('title'))}</h4><div class="g">${stats().map(([v, l]) => `<div><div class="v">${esc(v)}</div><div class="l">${esc(l)}</div></div>`).join('')}</div></div></div>`)
}

export function cardRow(t) {
  // the site's own arrow when it was saved
  const own = realIcon(t, 'arrow'), ch = () => (own ? iconSvg(own, 'chev ri') : chev())
  const K = kicker(t), B = pick(t, 'small', 'body')
  const prods = copyList('products').slice(0, 3).map((x) => { const i = x.indexOf(':'); return i > 0 ? [x.slice(0, i).trim(), x.slice(i + 1).trim()] : [x, ''] })
  const tags = copyList('chips'), more = copyList('actions').at(-1) || copy('action')
  const btn = primaryBtn(t)
  const surf = role(t, 'surface') || role(t, 'surface-2')
  const caps = !!typeRole(t, 'label')?.upper
  return tpl('card-row', `Card · product row, flush cells on ${surf ? surf.hex : 'the surface'}`, 760, 2, `<style>${BASE}
  ${btn.css}
  .w { padding: 22px; }
  .row { display: grid; grid-template-columns: repeat(${prods.length || 1}, 1fr); background: ${TILE}; border-radius: ${CARD_R}; overflow: hidden; }
  .c { display: grid; grid-template-rows: auto 1fr auto; gap: 14px; min-height: 196px; padding: 22px 22px 20px; box-sizing: border-box; }
  .c + .c { border-left: 1px solid ${LINE}; }
  .n { display: flex; align-items: center; gap: 8px; color: var(--taste-ink); }
  .n i { width: 14px; height: 14px; border-radius: min(3px, ${CTL_R}); background: ${TILE2}; box-shadow: inset 0 0 0 1px ${LINE}; }
  .c:first-child .n i { background: ${ACC}; box-shadow: none; }
  .n b { ${caps ? `font: 700 13px/1 var(--taste-display, var(--taste-sans)); letter-spacing: .06em; text-transform: uppercase;` : `font: 600 14px/1 var(--taste-display, var(--taste-sans)); letter-spacing: -0.01em;`} }
  .n span { padding-left: 8px; border-left: 1px solid ${LINE}; color: ${SOFT}; font: 400 12px/1 var(--taste-sans); }
  p { margin: 0; color: ${SOFT}; ${fontCss(t, B, B && B.size > 14 ? 14 / B.size : 1)} line-height: 1.5; max-width: 26em; }
  .c .b2 { justify-self: start; }
  .chev { width: 6px; height: 9px; } .chev.ri { width: 12px; height: 12px; }
  ${RM}
</style>
<div class="w"><div class="row">${prods.map(([n, d], i) => `<div class="c"><div class="n"><i></i><b>${esc(n)}</b>${tags[i] ? `<span>${esc(fit(tags[i], 14))}</span>` : ''}</div><p>${esc(d)}</p>${btn.ghost(fit(more, 14)).replace('</button>', ch() + '</button>')}</div>`).join('')}</div></div>`)
}

/* ---------- Pill: topic chips in every state, the last one open ---------- */

export function pill(t) {
  const B = pick(t, 'body', 'small'), K = pick(t, 'small', 'label', 'body')
  const chips = copyList('chips'), at = (i) => chips[i % Math.max(1, chips.length)] || ''
  const round = t.shape?.pill || t.shape?.control === 999 ? '999px' : CTL_R
  const plus = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M8 4.8v6.4M4.8 8h6.4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>'
  const cross = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>'
  // the open chip says a line of the intro, its lifted phrase in ink
  const sents = copy('intro').match(/[^.!?]+[.!?]+/g) || [copy('sentence')]
  const said = sents.find((x, i) => i > 0 && /\*\*/.test(x)) || sents.find((x) => /\*\*/.test(x)) || sents[0]
  return tpl('pill', `Pill · ${round === '999px' ? 'round' : 'square-cornered'} topic chips, rest, hover, focus and open`, 520, 3, `<style>${BASE}
  .w { padding: 30px 30px 32px; display: grid; grid-template-columns: 54px 1fr; gap: 16px 14px; align-items: center; }
  .s { color: ${SOFT}; font: 400 11px/1 var(--taste-sans); }
  .p { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; gap: 9px; justify-self: start; padding: 9px 16px 9px 10px; border-radius: ${round}; background: ${TILE}; color: var(--taste-ink); ${fontCss(t, B, B && B.size > 14 ? 14 / B.size : 1)} font-weight: 600; cursor: pointer; transition: background-color var(--taste-hover, 150ms ease); }
  .p svg { width: 18px; height: 18px; flex: none; }
  .p:hover, .p.hv { background: ${TILE2}; }
  .p:focus-visible, .p.fc { outline: 2px solid ${ACC}; outline-offset: 2px; }
  .o { justify-self: stretch; padding: 12px 18px 16px 12px; border-radius: calc(${CARD_R} + 4px); background: ${TILE}; color: var(--taste-ink); }
  .o .p { padding: 0; background: none; }
  .o p { margin: 8px 0 0 27px; color: ${SOFT}; ${fontCss(t, K, K && K.size > 13 ? 13 / K.size : 1)} line-height: 1.5; max-width: 30em; }
  .o p b { color: var(--taste-ink); font-weight: inherit; }
  ${RM}
</style>
<div class="w"><span class="s">rest</span><button class="p" type="button">${plus}${esc(at(0))}</button>
<span class="s">hover</span><button class="p hv" type="button">${plus}${esc(at(1))}</button>
<span class="s">focus</span><button class="p fc" type="button">${plus}${esc(at(2))}</button>
<span class="s">open</span><div class="o"><button class="p" type="button">${cross}${esc(at(3) || at(0))}</button><p>${lift(said.trim())}</p></div></div>`)
}

/* ---------- Swatch: a finish picker, the drawn product in each finish ---------- */

export function swatch(t) {
  const set = finishSet(t)
  if (set) return realSwatch(t, set)
  const names = copyList('names').slice(0, 3)
  const P = t.palette.filter((c) => (c.a ?? 1) > 0.9)
  const g = P.find((c) => c.role === 'ground')
  const darkest = [...P].sort((a, b) => light(a.rgb) - light(b.rgb))[0], lightest = [...P].sort((a, b) => light(b.rgb) - light(a.rgb)).find((c) => c !== g) || P[0]
  const acc = P.find((c) => /accent/.test(c.role)) || P.find((c) => !isGrey(c) && c !== g)
  // finishes: a dark one, a light one, then the accent; each named by Copy
  const finC = [darkest, lightest, acc].filter(Boolean).filter((c, i, a) => a.indexOf(c) === i).slice(0, Math.max(2, names.length))
  const fins = finC.map((c) => `var(--taste-${c.role})`)
  const B = pick(t, 'small', 'body')
  const n = fins.length
  // phones only for a site that sells devices; anyone else gets a picker of the names over a panel in that finish
  if (!t.profile?.outline?.devices) return namePicker(t, names, [darkest, lightest, acc].filter(Boolean).filter((c, i, a) => a.indexOf(c) === i), B)
  return tpl('swatch', `Swatch · ${names.slice(0, 2).join(' and ')} finish picker`, 560, 3, `<style>${BASE}
  .w { padding: 30px 28px 26px; display: grid; justify-items: center; }
  input { position: absolute; opacity: 0; pointer-events: none; }
  .stage { --fin: ${fins[0]}; position: relative; width: 100%; height: 280px; }
  ${fins.map((f, i) => `#f${i}:checked ~ .stage { --fin: ${f}; }`).join('\n  ')}
  .d { position: absolute; top: 16px; border-radius: 30px; background: linear-gradient(150deg, color-mix(in oklab, var(--fin) 70%, #fff) 0%, var(--fin) 38%, color-mix(in oklab, var(--fin) 78%, #000) 100%); box-shadow: 0 1px 0 1px color-mix(in oklab, var(--fin) 60%, #000), 0 26px 40px -26px rgba(0,0,0,.45); transition: background var(--taste-hover, 300ms ease); }
  .m { left: 50%; width: 136px; height: 252px; translate: -50% 0; z-index: 2; }
  .m::before { content: ""; position: absolute; inset: 5px; border-radius: 25px; background: linear-gradient(180deg, color-mix(in oklab, ${ACC} 35%, #222) 0%, color-mix(in oklab, ${ACC} 20%, #000) 50%, color-mix(in oklab, #000 92%, #fff) 51%, color-mix(in oklab, var(--taste-ink) 40%, #111) 100%); }
  .m::after { content: "9:41"; position: absolute; left: 0; right: 0; top: 46px; text-align: center; font: 300 46px/1 var(--taste-display, var(--taste-sans)); letter-spacing: -0.03em; color: rgba(255,255,255,.82); }
  .l, .r { width: 112px; height: 214px; top: 36px; }
  .l { left: calc(50% - 196px); transform: perspective(700px) rotateY(24deg); }
  .r { left: calc(50% + 84px); transform: perspective(700px) rotateY(-24deg); }
  .l::before { content: ""; position: absolute; left: 12px; top: 12px; width: 42px; height: 42px; border-radius: 12px; background: color-mix(in oklab, var(--fin) 80%, #000); box-shadow: inset 0 0 0 2px color-mix(in oklab, var(--fin) 55%, #fff); }
  .r::before { content: ""; position: absolute; inset: 5px; border-radius: 25px; background: linear-gradient(200deg, color-mix(in oklab, ${ACC} 60%, #fff), color-mix(in oklab, ${ACC} 50%, #000)); }
  .dots { display: flex; gap: 12px; margin-top: 18px; }
  label { width: 26px; height: 26px; border-radius: 50%; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(127,127,127,.35); position: relative; }
  ${fins.map((f, i) => `label[for=f${i}] { background: ${f}; }\n  #f${i}:checked ~ .dots label[for=f${i}] { box-shadow: 0 0 0 2px var(--taste-ground), 0 0 0 3.5px var(--taste-ink); }\n  #f${i}:focus-visible ~ .dots label[for=f${i}] { outline: 2px solid ${ACC}; outline-offset: 4px; }\n  #f${i}:checked ~ .nm span:nth-child(${i + 1}) { display: block; }`).join('\n  ')}
  input:focus-visible { outline: none; }
  .nm { margin-top: 10px; height: 18px; color: var(--taste-ink); ${fontCss(t, B, B && B.size > 13 ? 13 / B.size : 1)} font-weight: 600; }
  .nm span { display: none; }
  ${RM}
</style>
<div class="w">${fins.map((_, i) => `<input type="radio" name="fin" id="f${i}"${i ? '' : ' checked'} aria-label="${esc(names[i] || 'finish ' + (i + 1))}">`).join('')}
<div class="stage" aria-hidden="true"><div class="d l"></div><div class="d m"></div><div class="d r"></div></div>
<div class="dots">${fins.map((_, i) => `<label for="f${i}"></label>`).join('')}</div>
<div class="nm">${fins.map((_, i) => `<span>${esc(names[i] || '')}</span>`).join('')}</div></div>`, n ? '' : '')
}

/** the picker for a site that sells no devices: a segmented control of the Copy names, and under it a panel in the
 * picked finish (a stat, three rows, the button), the way a plan or view switch sits on an interface page */
function namePicker(t, names, finC, B) {
  // each name on the finish it says (Ink on the dark one, Paper on the light one), the rest in order
  const by = (c) => light(c.rgb)
  const dark0 = [...finC].sort((a, b) => by(a) - by(b))[0], light0 = [...finC].sort((a, b) => by(b) - by(a))[0]
  const said = (nm) => finC.find((c) => word(c) && new RegExp(`\\b${word(c)}\\b`, 'i').test(nm)) || (/ink|black|night|dark|carbon|graphite|onyx|midnight|charcoal|coal/i.test(nm) ? dark0 : /paper|white|snow|light|chalk|bone|ivory|cloud|linen|plain/i.test(nm) ? light0 : null)
  const count = Math.min(finC.length, Math.max(2, names.length)), fins = [], left = [...finC]
  for (const nm of names.slice(0, count)) { const c = said(nm); if (c && left.includes(c)) { fins.push(c); left.splice(left.indexOf(c), 1) } else fins.push(null) }
  for (let i = 0; i < count; i++) if (!fins[i]) fins[i] = left.shift() || finC[i]
  const on = fins.includes(light0) ? light0 : fins[0]
  const btn = primaryBtn(t), D = pick(t, 'heading', 'title', 'display'), stats = copyList('stats')
  // words on a finish: the darker of ground and ink on a light one, the lighter on a dark one
  const G = t.palette.find((c) => c.role === 'ground'), I = t.palette.find((c) => c.role === 'ink')
  const darkV = G && I && light(G.rgb) < light(I.rgb) ? 'var(--taste-ground)' : 'var(--taste-ink)', lightV = darkV === 'var(--taste-ink)' ? 'var(--taste-ground)' : 'var(--taste-ink)'
  const opts = fins.map((c, i) => ({ f: `var(--taste-${c.role})`, ink: light(c.rgb) < 0.6 ? lightV : darkV, acc: /accent/.test(c.role), name: names[i] || ['One', 'Two', 'Three'][i] }))
  const figure = (i) => (stats[i] || '').split(':')[0].trim() || ['142', '$2.4M', '96%'][i]
  const caption = (i) => (stats[i] || '').split(':').slice(1).join(':').trim() || copy('label')
  return tpl('swatch', `Swatch · ${opts.map((o) => o.name).slice(0, 3).join(', ')} picker`, 560, 3, `<style>${BASE}
  ${btn.css}
  .w { padding: 26px 28px 28px; display: grid; gap: 18px; }
  input { position: absolute; opacity: 0; pointer-events: none; }
  .seg { display: inline-flex; justify-self: start; padding: 3px; gap: 2px; border-radius: calc(${CTL_R} + 3px); background: ${TILE}; box-shadow: inset 0 0 0 1px ${LINE}; }
  .seg label { padding: 7px 14px; border-radius: ${CTL_R}; cursor: pointer; color: ${SOFT}; ${fontCss(t, B, B && B.size > 13 ? 13 / B.size : 1)} line-height: 1.3; font-weight: 500; white-space: nowrap; }
  ${opts.map((o, i) => `#p${i}:checked ~ .seg label[for=p${i}] { background: var(--taste-ground); color: var(--taste-ink); box-shadow: 0 0 0 1px ${LINE}, 0 1px 2px rgba(0,0,0,.06); }
  #p${i}:focus-visible ~ .seg label[for=p${i}] { outline: 2px solid ${ACC}; outline-offset: 2px; }
  #p${i}:checked ~ .pv { --fin: ${o.f}; color: ${o.ink}; }${o.acc ? `\n  #p${i}:checked ~ .pv .b1 { background: var(--taste-ink); color: var(--taste-ground); border-color: transparent; }` : ''}
  #p${i}:checked ~ .pv .v${i} { display: block; }`).join('\n  ')}
  .pv { border-radius: ${CARD_R}; padding: 22px; min-height: 196px; box-sizing: border-box; background: var(--fin); color: var(--taste-ink); box-shadow: inset 0 0 0 1px ${LINE}; transition: background .25s; display: grid; gap: 14px; align-content: start; }
  .pv .k { ${fontCss(t, D, D ? Math.min(1, 34 / D.size) : 1)} line-height: 1.2; color: inherit; display: none; }
  .pv .c { font: 400 12px/1.4 var(--taste-sans); opacity: .7; display: none; margin-top: -8px; }
  .pv .rows { display: grid; gap: 7px; }
  .pv .rows i { height: 7px; border-radius: 4px; background: currentColor; opacity: .16; } .pv .rows i:nth-child(2) { width: 78%; } .pv .rows i:nth-child(3) { width: 56%; }
  ${RM}
</style>
<div class="w">${opts.map((o, i) => `<input type="radio" name="pk" id="p${i}"${fins[i] === on ? ' checked' : ''}>`).join('')}
<div class="seg" role="radiogroup">${opts.map((o, i) => `<label for="p${i}">${esc(fit(o.name, 14))}</label>`).join('')}</div>
<div class="pv">${opts.map((_, i) => `<div class="k v${i}">${esc(figure(i))}</div>`).join('')}${opts.map((_, i) => `<div class="c v${i}">${esc(fit(caption(i), 40))}</div>`).join('')}<div class="rows"><i></i><i></i><i></i></div><div>${btn.html(fit(copy('action'), 16))}</div></div></div>`)
}

/* ---------- List: checked rows ---------- */

export function list(t) {
  const ownTick = realIcon(t, 'check'), tick = ownTick ? iconSvg(ownTick) : `<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.8 5.2 4 7.4 8.4 2.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  const B = pick(t, 'body', 'small'), S = pick(t, 'small', 'body')
  const items = copyList('list').slice(0, 5)
  const sz = B ? `${Math.round(B.size)}/${Math.round(B.size * B.lh)}` : ''
  return tpl('list', `List · checked rows${sz ? ', ' + sz : ''}`, 480, 3, `<style>${BASE}
  .w { padding: 28px 30px 30px; }
  .h { margin: 0 0 14px; color: ${SOFT}; ${fontCss(t, S)} }
  ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 11px; }
  li { display: flex; gap: 11px; align-items: center; color: var(--taste-ink); ${fontCss(t, B, B && B.size > 15 ? 15 / B.size : 1)} }
  li i { flex: none; width: 15px; height: 15px; border-radius: min(4px, ${CTL_R}); background: ${TILE2}; box-shadow: inset 0 0 0 1px ${LINE}; display: grid; place-items: center; }
  li i svg { width: 9px; height: 9px; }
</style>
<div class="w"><p class="h">${esc(copy('eyebrow'))}:</p><ul>${items.map((x) => `<li><i>${tick}</i>${esc(x)}</li>`).join('')}</ul></div>`)
}

/* ---------- Mark: the invented brand as a wordmark, in three cuts ---------- */

export function mark(t) {
  const D = pick(t, 'display', 'heading', 'body'), K = typeRole(t, 'label')
  const name = copy('brand'), mono = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2)
  const logo = files(t, 'logo', (a) => a.comp === 'logo').sort((a, b) => (b.w || 0) * (b.h || 0) - (a.w || 0) * (a.h || 0))[0]
  const caps = !!K?.upper || t.type.every((s) => s.upper)
  return tpl('mark', `Mark · ${name}, three cuts in the ${t.fonts[D?.fam]?.swap || 'display'} face${logo ? ", beside the source's own mark" : ''}`, 560, 3, `<style>${BASE}
  .g { display: grid; grid-template-columns: 1fr 1fr; }
  .c { display: grid; place-items: center; min-height: 128px; padding: 24px; box-sizing: border-box; }
  .big { grid-column: 1 / -1; min-height: 176px; }
  .big b { ${fontCss(t, D, D ? Math.min(D.size < 40 ? 52 / D.size : 1, 60 / D.size, 470 / (name.length * D.size * 0.62)) : 1)} color: var(--taste-ink); white-space: nowrap; }
  .inv { background: var(--taste-ink); color: var(--taste-ground); }
  .inv b { font: 600 ${Math.min(18, Math.floor(200 / (name.length * 0.62)))}px/1.2 var(--taste-display, var(--taste-sans)); letter-spacing: ${caps ? '.12em' : '-0.01em'}; ${caps ? 'text-transform: uppercase;' : ''} white-space: nowrap; }
  .tag { background: ${TILE}; display: flex; justify-content: center; gap: 12px; }
  .tag i { width: 34px; height: 34px; border-radius: ${t.shape?.card >= 16 ? '10px' : CARD_R}; background: ${ACC}; color: var(--taste-ground); display: grid; place-items: center; font: 700 15px/1 var(--taste-display, var(--taste-sans)); font-style: normal; letter-spacing: -0.02em; }
  .own { grid-column: 1 / -1; min-height: 96px; display: flex; gap: 14px; justify-content: center; color: var(--taste-ink); border-top: 1px solid ${LINE}; }
  .own svg, .own img { height: ${logo && logo.w && logo.h && logo.w / logo.h < 2 ? 44 : 30}px; width: auto; max-width: 220px; }
  .own span { font: 400 11px/1.2 var(--taste-sans); color: ${SOFT}; }
  .tag b { font: 500 ${Math.min(16, Math.floor(160 / (name.length * 0.58)))}px/1.2 var(--taste-sans); color: var(--taste-ink); white-space: nowrap; }
</style>
<div class="g"><div class="c big"><b>${esc(name)}</b></div><div class="c inv"><b>${esc(name)}</b></div><div class="c tag"><i>${esc(mono)}</i><b>${esc(name)}</b></div>${logo ? `<div class="c own">${logo.markup ? iconSvg(logo, 'lg') : `<img src="${fileUrl(logo)}" alt="">`}<span>the source's own mark, reference only</span></div>` : ''}</div>`)
}

/* ---------- Application: a form in the same voice ---------- */

export function app(t) {
  const H = pick(t, 'heading', 'display', 'body'), B = pick(t, 'body', 'small'), S = pick(t, 'small', 'body'), K = kicker(t)
  const [title = copy('title'), lab = copy('label'), val = copy('label'), note = copy('sentence')] = copyList('dialog')
  const opts = (copyList('dialog')[4] || '').split('|').map((x) => x.split('=').map((y) => y.trim())).filter(([o]) => o)
  const btn = primaryBtn(t)
  const F = t.profile?.comp?.field
  const fh = F?.h || 40, fr = F?.radius === 'pill' ? '999px' : F?.radius ? F.radius : CTL_R
  const code = /\d/.test(val) && /[-_]/.test(val)
  return tpl('app', `Application · ${plain(title).toLowerCase().replace(/[.!?]$/, '')} dialog in the same voice`, 520, 4, `<style>${BASE}
  ${btn.css}
  .w { padding: 26px; background: color-mix(in oklab, var(--taste-ink) ${dark(t) ? '0%' : '4%'}, var(--taste-ground)); }
  .d { background: ${dark(t) ? TILE : 'var(--taste-ground)'}; border-radius: ${CARD_R}; box-shadow: var(--taste-shadow, 0 0 0 1px ${LINE}); padding: 26px 26px 24px; display: grid; gap: 16px; }
  .eye { display: flex; align-items: center; gap: 7px; color: ${SOFT}; ${fontCss(t, K)} }
  .eye i { width: 12px; height: 12px; border-radius: min(3px, ${CTL_R}); background: ${ACC}; }
  h4 { margin: -6px 0 0; color: var(--taste-ink); ${fs(t, H, 26)} text-wrap: balance; }
  .rule { height: 1px; background: ${LINE}; position: relative; margin-top: -4px; }
  .rule::before { content: ""; position: absolute; left: 0; width: 10px; height: 1px; background: ${ACC}; }
  .f { display: grid; gap: 7px; }
  .f span { color: ${SOFT}; ${fontCss(t, S, S && S.size > 13 ? 13 / S.size : 1)} }
  input { all: unset; box-sizing: border-box; height: ${fh}px; padding: 0 12px; border-radius: ${fr}; border: 1px solid ${LINE}; background: var(--taste-ground); color: var(--taste-ink); ${code ? 'font: 400 14px/1 var(--taste-mono, ui-monospace, monospace);' : fontCss(t, B, B && B.size > 15 ? 15 / B.size : 1)} }
  input:focus-visible { outline: 2px solid ${ACC}; outline-offset: 1px; }
  .o { display: grid; gap: 7px; }
  .o div { display: flex; justify-content: space-between; align-items: center; height: 38px; padding: 0 14px; border-radius: ${fr}; background: ${TILE}; color: var(--taste-ink); ${fontCss(t, S, S && S.size > 13 ? 13 / S.size : 1)} }
  .o div:first-child { background: var(--taste-ground); box-shadow: inset 0 0 0 1.5px ${ACC}; }
  .o em { font-style: normal; color: ${SOFT}; }
  .n { margin: 0; color: ${SOFT}; ${fontCss(t, S, S && S.size > 13 ? 13 / S.size : 1)} line-height: 1.45; }
  .a { display: flex; gap: 10px; align-items: center; }
  ${RM}
</style>
<div class="w"><div class="d"><div class="eye"><i></i>${esc(copy('brand'))}</div><h4>${esc(title)}</h4><div class="rule"></div>
<label class="f"><span>${esc(lab)}</span><input value="${esc(val)}" readonly></label>
${opts.length >= 2 ? `<div class="o">${opts.map(([o, v]) => `<div><span>${esc(o)}</span>${v ? `<em>${esc(v)}</em>` : ''}</div>`).join('')}</div>` : ''}
<p class="n">${esc(note)}</p><div class="a">${btn.html(fit(copy('action'), 16))}${btn.ghost(fit(copyList('actions')[0] || copy('label'), 14))}</div></div></div>`)
}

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
  .items i { flex: 1; height: 72px; border-radius: ${CARD_R}; background: ${TILE}; box-shadow: var(--taste-shadow, none); }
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
    return `<div class="fr"><div class="sc" style="width:${fw}px"><div class="cols" style="gap:${gut.toFixed(1)}px">${'<i></i>'.repeat(n)}</div><div class="nb">${w.menu ? '<s></s>' : `<em>${'<u></u>'.repeat(Math.min(5, w.links || 4))}</em>`}</div><div class="hd" style="font-size:${ds.toFixed(1)}px">${esc(copy('headline'))}</div></div><div class="cap">${w.vw} · ${n} cols${w.gutter ? ` · ${w.gutter}px gutters` : ''}${w.display ? ` · ${w.display}px headline` : ''}</div></div>`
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
  .hd { position: absolute; left: 6%; right: 6%; top: 26%; color: var(--taste-ink); ${D ? `font-family: '${t.fonts[D.fam]?.swap || 'inherit'}', var(--taste-sans); font-weight: ${D.weight}; letter-spacing: ${D.ls}em;` : ''} line-height: 1.05; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; text-overflow: ellipsis; }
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

/* ---------- Signature moves and voice: what makes it recognisable, written down ---------- */

export function moves(t, md) {
  const lines = ((md.match(/## Signature moves\n([\s\S]*?)(\n## |\s*$)/) || [])[1] || '').split('\n').filter((l) => /^\d+\.\s/.test(l)).map((l) => l.replace(/^\d+\.\s*/, ''))
  if (!lines.length) return null
  return tpl('moves', `Signature moves · the ${lines.length} that make it`, 560, 7, `<style>${BASE}
  ol { margin: 0; padding: 26px 30px 28px; list-style: none; display: grid; gap: 14px; counter-reset: m; }
  li { counter-increment: m; display: grid; grid-template-columns: 28px 1fr; font: 400 14px/1.5 var(--taste-sans); color: var(--taste-ink); text-wrap: pretty; }
  li::before { content: counter(m, decimal-leading-zero); font: 400 11px/1.9 var(--taste-mono, ui-monospace, monospace); color: ${SOFT}; }
</style>
<ol>${lines.slice(0, 7).map((l) => `<li>${esc(l)}</li>`).join('')}</ol>`)
}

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

/* ---------- the site's own assets (assets/, reference only): real pictures, icons, the logo ---------- */

const files = (t, role, pred = () => true) => (t.files?.assets || []).filter((a) => (!role || (Array.isArray(role) ? role.includes(a.role) : a.role === role)) && pred(a))
const fileUrl = (a) => `assets/${encodeURI(a.file)}`
const area = (a) => (a.shown ? a.shown[0] * a.shown[1] : (a.w || 0) * (a.h || 0))
/** an SVG of one colour takes the tile's colour; a multi-colour one keeps its own */
const colsOf = (m) => new Set([...m.matchAll(/(?:fill|stroke)="(#[0-9a-f]{3,8}|rgba?\([^)]+\))"/gi)].map((x) => x[1].replace(/\s/g, '')).filter((c) => !/rgba\(0,0,0,0\)/.test(c)))
export function iconSvg(a, cls = 'ri') {
  if (!a?.markup) return ''
  const cols = colsOf(a.markup)
  // ids made unique per file: two files' clip0 in one tile would clip each other away
  const ns = 'a' + (a.file || '').replace(/\W/g, '').slice(-8) + '-'
  let m = a.markup.replace(/\bid="([^"]+)"/g, (x, id) => `id="${ns}${id}"`).replace(/url\(\s*['"]?#([^)'"]+)['"]?\s*\)/g, (x, id) => `url(#${ns}${id})`).replace(/(xlink:)?href="#([^"]+)"/g, (x, k, id) => `${k || ''}href="#${ns}${id}"`)
  // a clip that is one plain rect is the export's frame: dropped (a url(#) clip inside a shadow root can hide the whole mark)
  for (const c of m.matchAll(/<clipPath id="([^"]+)"[^>]*>\s*<rect\b[^>]*\/>\s*<\/clipPath>/g)) m = m.replace(new RegExp(`\\sclip-path="url\\(#${c[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)"`, 'g'), '')
  m = m.replace(/<svg\b/, `<svg class="${cls}" aria-hidden="true" focusable="false"`).replace(/\s(width|height)="[^"]*"/g, '').replace(/\sstyle="[^"]*"/, '')
  if (cols.size <= 1) m = m.replace(/(fill|stroke)="(#[0-9a-f]{3,8}|rgba?\([^)]+\))"/gi, (x, k, c) => (/rgba\(0, 0, 0, 0\)/.test(c) ? x : `${k}="currentColor"`))
  // a many-colour file keeps its colours, as rgb() (a hex on the board is read as a token)
  else m = m.replace(/(fill|stroke|stop-color)="(#[0-9a-f]{3,8})"/gi, (x, k, c) => `${k}="${rgbOf(c)}"`)
  return m
}
/** the site's icon that best fits a job: an arrow for links and buttons, a check for lists */
export function realIcon(t, job) {
  // one-colour icons only (they take the tile's ink; a brand's many-colour mark is not a glyph), named for the job by whole word
  const icons = files(t, 'icon', (a) => a.markup && colsOf(a.markup).size <= 1)
  if (!icons.length) return null
  const want = job === 'arrow' ? /(^|[^a-z])(arrow|chevron|next|right|forward|caret)([^a-z]|$)/i : job === 'check' ? /(^|[^a-z])(check|checkmark|tick|done|success)([^a-z]|$)/i : /./
  return icons.find((a) => want.test(a.file.replace(/-[0-9a-f]{8}\.svg$/, '') + ' ' + (a.desc || ''))) || null
}
/** the hero's own picture: the biggest product render, photo or illustration in the first two sections */
export function heroPicture(t) {
  return files(t, ['product render', 'photo', 'illustration'], (a) => a.at && a.at[1] < 1500 && a.shown && a.shown[0] >= 360).sort((a, b) => area(b) - area(a))[0] || null
}
/** a set of like product shots (one product in several finishes): same shown size, two or more */
export function finishSet(t) {
  const shots = files(t, 'product render', (a) => a.shown && a.shown[0] >= 120)
  const groups = []
  for (const a of shots) { const g = groups.find((x) => Math.abs(x[0].shown[0] - a.shown[0]) <= x[0].shown[0] * 0.1 && Math.abs(x[0].shown[1] - a.shown[1]) <= x[0].shown[1] * 0.1); if (g) g.push(a); else groups.push([a]) }
  // the set that shows the most finishes wins (one product in five colours beats two big shots of one), then the most shots
  const hues = (g) => new Set(g.map((a) => finishName(a).name)).size
  return groups.filter((g) => g.length >= 2 && hues(g) >= 2).sort((a, b) => hues(b) - hues(a) || b.length - a.length || area(b[0]) - area(a[0]))[0] || null
}
/** the colour a product shot is known by: its first colour that is not the plain ground, named */
// (sampled colours go in as rgb(): a hex on the board is read as a token, and these are the pictures' own)
const rgbOf = (h) => { const c = parse(h); return c ? `rgb(${c.slice(0, 3).map(Math.round).join(', ')})` : h }
const finishName = (a) => { const c = (a.colours || []).map((h) => parse(h)).filter(Boolean).find((c) => !(a.ground && hex(c) === a.ground) && chroma(c) > 0.02) || parse(a.colours?.[1] || a.colours?.[0] || '#888'); return { c: rgbOf(hex(c)), name: hueName(c) } }

/** Swatch from the site's own renders: one product in each finish, picked by its colour */
function realSwatch(t, set) {
  const B = pick(t, 'small', 'body')
  const fin = set.slice(0, 6).map((a) => ({ a, ...finishName(a) }))
  const [w, h] = set[0].shown, s = Math.min(1, 300 / h, 480 / w)
  return tpl('swatch', `Swatch · the site's own renders in ${fin.length} finishes, reference only`, 560, 3, `<style>${BASE}
  .w { padding: 26px 28px 24px; display: grid; justify-items: center; }
  input { position: absolute; opacity: 0; pointer-events: none; }
  .stage { position: relative; width: ${Math.round(w * s)}px; height: ${Math.round(h * s)}px; }
  .stage img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; opacity: 0; transition: opacity .35s var(--taste-ease, ease); }
  ${fin.map((_, i) => `#r${i}:checked ~ .stage img:nth-child(${i + 1}) { opacity: 1; }\n  #r${i}:checked ~ .dots label[for=r${i}] { box-shadow: 0 0 0 2px var(--taste-ground), 0 0 0 3.5px var(--taste-ink); }\n  #r${i}:focus-visible ~ .dots label[for=r${i}] { outline: 2px solid ${ACC}; outline-offset: 4px; }\n  #r${i}:checked ~ .nm span:nth-child(${i + 1}) { display: inline; }`).join('\n  ')}
  .dots { display: flex; gap: 12px; margin-top: 18px; }
  label { width: 24px; height: 24px; border-radius: 50%; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(127,127,127,.35); }
  ${fin.map((f, i) => `label[for=r${i}] { background: ${f.c}; }`).join('\n  ')}
  .nm { margin-top: 10px; height: 18px; color: var(--taste-ink); ${fontCss(t, B, B && B.size > 13 ? 13 / B.size : 1)} }
  .nm span { display: none; }
  ${RM}
</style>
<div class="w">${fin.map((_, i) => `<input type="radio" name="rf" id="r${i}"${i ? '' : ' checked'} aria-label="${esc(fin[i].name)}">`).join('')}
<div class="stage">${fin.map((f) => `<img src="${fileUrl(f.a)}" alt="" loading="lazy" decoding="async">`).join('')}</div>
<div class="dots">${fin.map((_, i) => `<label for="r${i}"></label>`).join('')}</div>
<div class="nm">${fin.map((f) => `<span>${esc(f.name)}</span>`).join('')}</div></div>`)
}

/** Card · the site's own card pictures, with the invented brand's words */
export function cardPhotos(t) {
  const pics = files(t, ['photo', 'product render', 'illustration'], (a) => a.comp === 'card' && a.shown)
  if (pics.length < 2) return null
  const groups = []
  for (const a of pics) { const g = groups.find((x) => Math.abs(x[0].shown[0] - a.shown[0]) <= 8 && Math.abs(x[0].shown[1] - a.shown[1]) <= 8); if (g) g.push(a); else groups.push([a]) }
  const set = groups.sort((a, b) => b.length - a.length)[0].slice(0, 3)
  if (set.length < 2) return null
  const S = t.profile?.outline?.sections?.[(set[0].section || 1) - 1], it = S?.items, over = !!(it?.over || it?.inner?.stat)
  const H = pick(t, 'heading', 'title', 'display'), D = pick(t, 'display', 'title'), B = pick(t, 'small', 'body')
  const prods = copyList('products').map((x) => x.split(':').map((y) => y.trim())), st = stats()
  const [w, h] = set[0].shown, ar = (w / h).toFixed(3)
  return tpl('card-photos', `Card · the site's own card pictures${over ? ', words over them' : ''}, reference only`, 760, 2, `<style>${BASE}
  .w { padding: 22px; display: grid; grid-template-columns: repeat(${set.length}, 1fr); gap: ${it?.gap != null && it.gap < 40 ? it.gap : 16}px; }
  .c { position: relative; border-radius: ${it?.r != null ? Math.min(it.r, 28) + 'px' : CARD_R}; overflow: hidden; background: ${TILE}; ${it?.border ? `box-shadow: inset 0 0 0 1px ${LINE};` : ''} }
  .c img { display: block; width: 100%; aspect-ratio: ${ar}; object-fit: cover; }
  .t { padding: 14px 16px 16px; display: grid; gap: 4px; }
  .t b { color: var(--taste-ink); ${fs(t, H, 17)} line-height: 1.25; }
  .t span { color: ${SOFT}; ${fontCss(t, B, B && B.size > 13 ? 13 / B.size : 1)} }
  .o { position: absolute; left: 0; right: 0; bottom: 0; padding: 18px; color: #fff; background: linear-gradient(transparent, rgba(0,0,0,.45)); }
  .o b { display: block; ${fs(t, D, 40)} line-height: 1.05; }
  .o span { font: 400 12px/1.3 var(--taste-sans); opacity: .85; }
</style>
<div class="w">${set.map((a, i) => `<div class="c"><img src="${fileUrl(a)}" alt="" loading="lazy" decoding="async">${over ? `<div class="o"><b>${esc(st[i]?.[0] || '')}</b><span>${esc(fit(st[i]?.[1] || '', 40))}</span></div>` : `<div class="t"><b>${esc(fit(prods[i]?.[0] || copy('title'), 28))}</b><span>${esc(fit(prods[i]?.[1] || copy('label'), 48))}</span></div>`}</div>`).join('')}</div>`)
}

/** the Assets group: the icon sheet, product renders, photos and shapes, each captioned with what it is */
export function assetTiles(t) {
  if (!t.files) return []
  const out = []
  const icons = files(t, 'icon', (a) => a.markup).slice(0, 48)
  if (icons.length >= 4) {
    const st = t.files.icons
    out.push(tpl('asset-icons', `Icons · ${st?.text || icons.length + ' icons'}, the site's own, reference only`, 560, 1, `<style>${BASE}
  .g { padding: 22px; display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px; color: var(--taste-ink); }
  .g div { aspect-ratio: 1; display: grid; place-items: center; border-radius: ${CTL_R}; background: ${TILE}; }
  .g svg { width: 24px; height: 24px; }
</style>
<div class="g">${icons.map((a) => `<div>${iconSvg(a)}</div>`).join('')}</div>`))
  }
  const renders = files(t, 'product render').sort((a, b) => area(b) - area(a)).slice(0, 8)
  if (renders.length) out.push(gallery('asset-renders', `Product renders · ${renders.length} ${renders.some((a) => /cutout/.test(a.desc)) ? 'cutouts and shots' : 'shots'}, the site's own, reference only`, renders, 'contain'))
  const photos = files(t, ['photo', 'texture', 'illustration']).sort((a, b) => area(b) - area(a)).slice(0, 9)
  if (photos.length) out.push(gallery('asset-photos', `Photos · ${photos.length} of the site's own pictures, ${[...new Set(photos.flatMap((a) => (a.desc || '').split(', ').slice(1, 3)).filter((w) => /^[a-z ]+$/.test(w)))].slice(0, 3).join(', ') || 'as shown'}, reference only`, photos, 'cover'))
  const box = (id, name, list, cols) => tpl(id, name, 560, 1, `<style>${BASE}
  .g { padding: 22px; display: grid; grid-template-columns: repeat(${cols}, 1fr); gap: 8px; color: var(--taste-ink); }
  .g div { aspect-ratio: 4 / 3; min-width: 0; overflow: hidden; display: grid; place-items: center; padding: 14px; border-radius: ${CTL_R}; background: ${TILE}; }
  .g svg { width: 100%; height: 100%; }
  .g img { max-width: 100%; max-height: 100%; object-fit: contain; }
</style>
<div class="g">${list.map((a) => `<div>${a.markup ? iconSvg(a, 'sh') : `<img src="${fileUrl(a)}" alt="" loading="lazy">`}</div>`).join('')}</div>`)
  const shapes = files(t, ['shape', 'pattern'], (a) => a.markup || /\.(png|webp|avif)$/.test(a.file)).slice(0, 12)
  if (shapes.length) out.push(box('asset-shapes', `Shapes · ${shapes.length} of the site's own shapes and patterns, reference only`, shapes, 4))
  // the other names' marks the page shows (customers, partners, apps); the site's own logo is in Mark
  // (one per name: a mark shown twice, dark and light, is one mark)
  const named = new Set()
  const wall = files(t, 'logo', (a) => a.comp !== 'logo' && a.comp !== 'nav' && (a.markup || /\.(png|webp|avif|svg)$/.test(a.file))).filter((a) => { const n = a.file.replace(/^logo-|-[0-9a-f]{8}\.\w+$/g, ''); return n === 'svg' || n === 'mask' || (named.has(n) ? false : named.add(n)) }).slice(0, 12)
  if (wall.length >= 3) out.push(box('asset-logos', `Logos · ${wall.length} of the customer and partner marks the page shows, reference only`, wall, 4))
  return out
}
function gallery(id, name, list, fitMode) {
  return tpl(id, name, 640, 1, `<style>${BASE}
  .g { padding: 18px; display: grid; grid-template-columns: repeat(${list.length >= 6 ? 4 : 3}, 1fr); gap: 8px; }
  .g img { display: block; width: 100%; aspect-ratio: 1; object-fit: ${fitMode}; border-radius: ${CTL_R}; background: ${fitMode === 'contain' ? TILE : 'transparent'}; }
</style>
<div class="g">${list.map((a) => `<img src="${fileUrl(a)}" alt="" loading="lazy" decoding="async" title="${esc(a.desc || a.role)}">`).join('')}</div>`)
}
