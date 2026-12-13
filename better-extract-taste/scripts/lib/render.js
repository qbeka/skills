// taste.json → taste.md, index.html (generated pieces + kept agent pieces) and a proof.html stub.
import { existsSync, readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tokens, shadowNote } from './model.js'
import { animName } from './motion.js'
import { assign } from './assign.js'
import { easingFn } from './fit.js'
import { parse, light, contrast, over, hueName } from './color.js'
import { profileMd } from './profile.js'
import * as K from './tiles.js'
import { breakdownTiles, philosophy, imageryLines } from './breakdown.js'

const HERE = dirname(fileURLToPath(import.meta.url))
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const attr = (o) => esc(JSON.stringify(o))
const pct = (v) => Math.round(v * 100) + '%'
export const host = (ref) => (/^file:/.test(ref) ? String(ref).split('/').slice(-2, -1)[0] : (/^https?:\/\//.test(String(ref)) ? String(ref).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : String(ref).replace(/\/$/, '').replace(/\/index\.html?$/i, '').split('/').pop()))
export const TODO = 'TODO'
// the board's lines are the site's own words (headline, buttons, section titles, stats), read from the live page by crops.js.
// A ref with no words (an image, a video) gets the roles' names, never an invented line.
export const FALLBACK = { brand: '', headline: 'Display', title: 'Heading', sentence: 'Body text', action: 'Action', label: 'Label', actions: 'Action; Secondary', eyebrow: 'Label', intro: 'Body text', chips: '', stats: '', list: '', names: '', products: '', dialog: '' }
let COPY = { ...FALLBACK }
/** the copy lines from the site's own words */
export function realCopy(W, t = {}) {
  if (!W) return {}
  const heads = (W.heads || []).map((h) => h.text).filter((x) => x && x.length >= 8 && x !== W.headline)
  const btns = (W.buttons || []).filter((b) => b && b.length <= 28)
  const site = (t.refs || []).find((r) => r.kind === 'url')
  return {
    brand: site ? host(site.ref).replace(/^www\./, '').split('.')[0].replace(/^./, (c) => c.toUpperCase()) : '',
    headline: W.headline || heads[0] || '', title: heads.find((h) => h.length <= 60) || heads[0] || '', sentence: W.sub || W.body || heads[1] || '',
    action: btns[0] || '', label: (W.labels || [])[0] || (W.nav || [])[0] || '', actions: btns.slice(1, 3).join('; '), eyebrow: (W.labels || [])[0] || '',
    intro: W.body || W.sub || '', chips: (W.nav || []).slice(0, 5).join('; '), stats: (W.stats || []).slice(0, 4).map((s) => `${s.value}: ${s.label}`).join('; '),
    list: heads.slice(1, 5).join('; '), names: '', products: '', dialog: '',
  }
}
const useCopy = (c = {}) => { COPY = { ...FALLBACK }; for (const [k, v] of Object.entries(c)) if (v) COPY[k] = v; COPY.display = COPY.headline; COPY.heading = COPY.title; COPY.body = COPY.sentence; COPY.small = COPY.label; COPY.mono = (c.stats || '').split(';')[0].replace(/:.*/, '').trim() || COPY.label }
/** one copy line, or a list line split on ; */
export const copy = (k) => COPY[k] ?? ''
export const copyList = (k) => String(COPY[k] ?? '').split(/\s*;\s*/).filter(Boolean)
useCopy()
const plainIntro = () => (String(COPY.intro).match(/^[^.!?]+[.!?]/) || [COPY.sentence])[0]
const BTN = new Proxy([], { get: (_, k) => (k === 'length' ? 4 : COPY.action) })

/* ---------- taste.md ---------- */

/** ref letters: taste.md names refs A, B, C so no source name reaches the agent that builds from it */
export const letter = (t, i) => String.fromCharCode(65 + Math.max(0, (t.refs || []).findIndex((r) => r.i === i)))
const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
// a button or a field in a generated piece holds a few words: long Copy (an editorial voice) is cut at a word, never at the frame
export const fit = (s, n) => { if (s.length <= n) return s; let o = ''; for (const w of s.split(' ')) { if ((o + ' ' + w).trim().length > n) break; o = (o + ' ' + w).trim() } return o || s.slice(0, n) }

export function tasteMd(t, name, keep = {}) {
  const multi = t.refs.length > 1
  // notes name refs by letter in taste.md (the canvas maps letters to sources)
  const tok = tokens(t).map(([k, v, n]) => [k, v, multi && n ? t.refs.reduce((x, r) => x.replace(', ' + host(r.ref), ', from ' + letter(t, r.i)), n) : n])
  // values the agent added to :root (a face picked by eye for a picture, a row radius) survive a rebuild
  // (a generated name with its generated note is stale, not hand-made, and is dropped)
  const GEN = /^--taste-(ground|surface(-2)?|band|ink(-soft)?|line|accent(-2)?|accent-face|tone(-\d)?|sans|display|mono|features|radius(-card)?|shadow|hover|ease|spring|enter|stagger|rise|moment-\d|measure|section|gap|scroll-lerp|scroll|intro-in|intro-out|slot|slot-in|slot-out|shuffle|shuffle-steps|scramble|cursor-lerp|blend|marquee-speed|bar)$/
  for (const [k, v, note] of keep.vars || []) if (!tok.some(([x]) => x === k) && (!GEN.test(k) || !note || note === 'added by hand')) tok.push([k, v, note || 'added by hand'])
  // one space between name, value and note: column padding costs a tenth of the file and an agent reads it the same
  const css = tok.map(([k, v, note]) => `  ${k}: ${v};${note ? ' /* ' + note + ' */' : ''}`).join('\n')
  const type = t.type.map((s) => { const f = t.fonts[s.fam]; return `| ${s.role} | ${f ? (f.kept ? f.swap : `${f.swap} (for ${f.source}${f.system ? ', a system face' : ''})`) : s.fam} | ${s.weight}${s.italic ? ' italic' : ''} | ${s.size}/${Math.round(s.size * s.lh)} | ${s.ls ? (s.ls > 0 ? '' : '−') + Math.abs(s.ls) + 'em' : '0'}${s.upper ? ', caps' : ''} |` }).join('\n')
  const sh = t.shape, sp = t.space
  const shape = [
    sh && `- Radius ${sh.control === 999 ? 'pill' : sh.control + 'px'} on controls${sh.card !== sh.control ? `, ${sh.card}px on cards and media` : ''}${sh.pill && sh.control !== 999 ? '; some controls are pills' : ''}`,
    sh && `- ${sh.shadow ? 'Raised: ' + shadowNote(sh.shadow) + ' (--taste-shadow)' : 'No drop shadows'}${sh.blur ? '; ' + sh.blur + ' on overlays' : ''}`,
    sp && (sp.section || sp.gap || sp.width) && `- ${[sp.section && `Sections ${sp.section}px apart`, sp.gap && `gaps ${sp.gap}px`, sp.width && `content ${sp.width}px wide`].filter(Boolean).join(', ')}`,
  ].filter(Boolean).join('\n')
  const motion = motionLines(t, multi).map((l) => '- ' + l).join('\n')
  const srcs = t.refs.map((r) => `${multi ? letter(t, r.i) + ' ' : ''}${r.kind === 'url' ? 'site' : r.kind}${multi ? ' ' + r.w + '%' : ''}`).join(' · ')
  const map = multi && t.blendMap ? blendLine(t) : ''
  const philo = keep.philosophy || (multi ? '' : philosophy(t).map((l) => '- ' + l).join('\n'))
  const imagery = imageryLines(t).map((l) => '- ' + l).join('\n')
  const lk = t.look || {}
  const look = [lk.layout && `- Layout: ${lk.layout}`, lk.imagery && `- Imagery: ${lk.imagery}`, lk.components && `- Components: ${lk.components}`, lk.voice && `- Voice: ${lk.voice}`].filter(Boolean).join('\n')
  // Feels, Rules and Avoid start as drafts written from the numbers; the agent checks them against the screenshots
  const dr = multi ? {} : drafts(t)
  keep = { ...keep, feels: keep.feels || dr.feels, rules: keep.rules || dr.rules, avoid: keep.avoid || dr.avoid }
  // the fuller profile: signature moves up top (kept once written), the measured detail after Look
  const prof = profileMd(t, keep.signature, multi && t.profileFrom != null ? letter(t, t.profileFrom) : '')
  return `# Taste · ${name}
${srcs} · captured ${localDate()}
${map ? `\nBlend map: ${map}\n` : ''}
Feels: ${keep.feels || TODO + ' one line, plain words, under 120 characters'}
${philo ? `\n## Philosophy\nWhy it looks the way it does, each with the number that holds it.\n${philo}\n` : ''}${prof.top}
## Tokens
\`\`\`css
:root {
${css}
}
\`\`\`
${type ? `\n## Type\n| role | face | weight | size/line | tracking |\n|---|---|---|---|---|\n${type}\n\nLoad: \`${fontLink({ ...t, facetVars: null }).split('\n').pop()}\`\n` : keep.load ? `\nLoad: \`${keep.load}\`\n` : ''}${shape ? `\n## Shape and space\n${shape}\n` : ''}${look ? `\n## Look\n${look}\n` : ''}${prof.rest}${motion ? `\n## Motion\n${motion}\n` : ''}
${imagery ? `## Imagery
How the site uses pictures, its logo, icons and motifs.
${imagery}

` : ''}## Rules
${keep.rules || `- ${TODO} 3 to 6 rules, one line each under 130 characters, each with a number${multi ? '; one per ref at 30% or more saying what it brings' : ''}`}

## Avoid
${keep.avoid || TODO}
`
}

/** a first Feels line, Rules and Avoid written from the measurements alone (the agent rewrites what the screenshots contradict) */
export function drafts(t) {
  const role = (r) => t.palette.find((c) => c.role === r)
  const ty = (r) => t.type.find((x) => x.role === r)
  const face = (x) => (x ? t.fonts[x.fam]?.swap || x.fam : '')
  const pct = (c) => Math.max(1, Math.round((c?.share || 0) * 100))
  const g = role('ground'), ink = role('ink'), soft = role('ink-soft'), acc = role('accent'), band = role('band')
  if (!g || !t.type.length) return {}
  const hue = (c) => hueName(c.rgb)
  // a see-through ink is named with its alpha: rgba(12, 10, 8, 0.6) is "#0c0a08 at 60%", not the ink again
  const nm = (c) => (c.a != null && c.a < 1 ? `${c.hex} at ${Math.round(c.a * 100)}%` : c.hex)
  const disp = ty('display') || ty('heading'), body = ty('body'), sh = t.shape, sp = t.space || {}, m = t.motion || {}
  const serif = Object.values(t.fonts).some((f) => f.kind === 'serif')
  const hoverMs = parseInt(m.hover?.ms) || null
  const words = [
    `${t.dark ? 'dark' : 'light'}${sp.section >= 120 ? ' and airy' : sp.section && sp.section <= 64 ? ' and dense' : ''}`,
    acc ? `one ${hue(acc)} accent` : 'no colour beyond greys',
    `${disp?.size >= 56 ? 'big ' : ''}${disp?.weight >= 600 ? 'heavy ' : disp?.weight < 400 ? 'light ' : disp?.weight <= 400 ? 'regular-weight ' : ''}${disp && t.fonts[disp.fam]?.kind === 'serif' ? 'serif' : disp && t.fonts[disp.fam]?.kind === 'mono' ? 'mono' : 'sans'} headlines`,
    sh && (sh.control === 999 ? 'pill buttons' : sh.control === 0 && sh.card === 0 ? 'square edges' : `${sh.card || sh.control}px corners`),
    hoverMs ? (hoverMs <= 150 ? 'quick hovers' : 'unhurried hovers') : 'almost no motion',
  ].filter(Boolean)
  const feels = `${words[0]}, ${words.slice(1, -1).join(', ')} and ${words.at(-1)}`
  const tr = (x) => (x.ls ? `, ${x.ls > 0 ? '+' : '−'}${Math.abs(x.ls)}em` : '')
  const rules = [
    disp && body && `Headlines ${face(disp)} ${disp.weight} at ${disp.size}/${Math.round(disp.size * disp.lh)}${tr(disp)}; body ${body.size}/${Math.round(body.size * body.lh)}; only the sizes in the type table`,
    acc ? `${acc.hex} ${/art|imagery/.test(acc.where || '') ? 'in the hero art and a few marks' : 'only on links and actions'}, under ${Math.max(2, pct(acc))}% of a screen; the rest is ${[g, ink, soft].filter(Boolean).map(nm).filter((x, i, a) => a.indexOf(x) === i).join(', ').replace(/, ([^,]*)$/, ' and $1')}`
      : `Greys only: ${g.hex} ground on ${pct(g)}% of a screen, ${ink ? nm(ink) : 'ink'} for text${soft ? ', ' + nm(soft) + ' for secondary text' : ''}`,
    sh && `Corners ${sh.control === 999 ? 'fully round' : sh.control + 'px'} on controls, ${sh.card}px on cards; ${sh.shadow ? 'raise things with --taste-shadow only' : role('line') ? 'separate with 1px lines, never shadows' : 'no shadows'}`,
    (sp.section || sp.gap) && [sp.section && `Sections ${sp.section}px apart`, sp.gap && `items ${sp.gap}px apart`, sp.width && `content ${sp.width}px wide`].filter(Boolean).join(', '),
    hoverMs && `Hover ${m.hover.ms}ms ${m.hover.ease}${m.enter ? `; entrances ${m.enter.duration}ms ${m.enter.easing.length > 40 ? 'on --taste-ease' : m.enter.easing}` : (m.intro || m.loops?.length || m.marquee?.length || m.smooth || m.cursor || m.text?.length || m.media?.length || m.ambient ? '' : '; nothing else moves on its own')}`,
    /(\d+)-column grid(, (\d+)px gutters)?/.test(t.look?.layout || '') && `Lay pages on a ${t.look.layout.match(/\d+-column grid(, \d+px gutters)?/)[0].replace(', ', ' with ')}`,
  ].filter(Boolean).slice(0, 6).map((r) => '- ' + (r.length > 128 ? r.slice(0, 127).replace(/[ ,;]+\S*$/, '') : r)).join('\n')
  const faces = [...new Set(Object.values(t.fonts).map((f) => f.swap))]
  const avoid = [
    !acc && 'colour', sh?.control === 0 && sh?.card === 0 && 'rounded corners', sh && !sh.shadow && 'drop shadows', 'glows',
    !(t.look?.imagery || '').includes('no gradients') ? null : 'gradients',
    !band && (t.dark ? 'white sections' : 'dark sections'), !serif && 'serif type', faces.length && `faces other than ${faces.join(' and ')}`,
    !hoverMs && !m.enter && 'motion beyond a colour change',
  ].filter(Boolean)
  return { feels, rules, avoid: avoid.join(', ').replace(/^./, (c) => c.toUpperCase()) }
}

/** "structure, type, shape: A · accent, motion, scroll: B" */
export function blendLine(t) {
  const groups = {}
  const shared = t.shared || []
  for (const [f, h] of Object.entries(t.blendMap || {})) if (h && !shared.includes(f)) { const r = t.refs.find((x) => host(x.ref) === h); const L = letter(t, r?.i); (groups[L] = groups[L] || []).push(f) }
  return Object.entries(groups).map(([L, fs]) => `${fs.join(', ')} from ${L}`).join(' · ') + (shared.length ? ` · ${shared.join(', ')} alike in both` : '')
}

export function motionLines(t, multi = false) {
  const m = t.motion
  if (!m) return []
  const out = []
  const by = (h) => (multi && h ? `, from ${letter(t, t.refs.find((r) => host(r.ref) === h)?.i)}` : '')
  const e = m.enter
  if (m.intro) out.push(`Intro: ${introText(m.intro)}${by(m.from)}`)
  if (e) out.push(`Enter: ${e.duration}ms ${e.easing.length > 80 ? 'spring (--taste-spring)' : e.easing}${[e.split && `split into ${e.masked ? 'masked ' : ''}${e.split}`, e.fade && 'fade', e.rise > 0 && `${e.rise}px rise`, e.rise < 0 && `${-e.rise}px drop`, e.slide && `${Math.abs(e.slide)}px slide`, e.blur && `${e.blur}px blur`, e.scale && e.scale !== 1 && `scale ${e.scale}`].filter(Boolean).map((x) => ', ' + x).join('')}${e.stagger ? `, ${e.stagger}ms stagger` : ''} (${e.exact ? 'exact' : `fitted, rmse ${e.rmse ?? '?'}`})${by(m.from)}`)
  ;(m.moments || []).forEach((mo, k) => out.push(`Moment ${k + 1}: ${mo.what}, ${mo.duration}ms ${compactCss(mo.easing.css)} (${mo.exact ? 'exact' : `fitted, rmse ${mo.easing.rmse}`}) → --taste-moment-${k + 1}${by(m.from)}`))
  if (m.hover) out.push(`Hover: ${m.hover.ms}ms ${m.hover.ease}${m.press ? `; press scales to ${m.press}` : ''}${by(m.from)}`)
  for (const fx of m.hoverFx || []) out.push(`Hover, ${fx.kinds.map((k) => KINDS[k] || k).join(' and ')}: ${hoverText(fx)}${by(m.from)}`)
  for (const x of m.text || []) out.push(`Text: ${x.trigger === 'load' ? 'on load' : x.trigger === 'scroll' ? 'as it scrolls in' : 'in the intro'}, ${x.els > 1 && x.kind !== 'count' ? x.els + ' pieces of ' : ''}${x.kind === 'count' ? (x.els > 1 ? 'numbers count' : 'a number counts') + ' up' : 'text ' + (x.els > 1 ? (x.kind === 'type' ? 'type out' : x.kind === 'shuffle' ? 'shuffle' : 'scramble') : x.kind === 'type' ? 'types itself out' : x.kind === 'shuffle' ? 'shuffles its letters' : 'scrambles')}${x.kind === 'count' ? ` over ${x.duration}ms` : ` in ${x.steps} steps over ${x.duration}ms (${x.interval}ms a step)`}${x.stagger ? `, ${x.stagger}ms apart` : ''}${x.kind === 'scramble' ? ' → --taste-scramble' : ''}${by(m.from)}`)
  if (m.smooth?.measured && !m.smooth.native) out.push(`Smooth scroll: ${m.smooth.lib !== 'custom' ? m.smooth.lib + ', ' : ''}${m.smooth.kind === 'lerp' ? `lerp ${m.smooth.lerp} (each frame closes ${Math.round((1 - Math.exp(-m.smooth.lerp)) * 100)}% of the gap; half of a wheel turn lands in ${m.smooth.halfLife}ms, all of it in ${m.smooth.settle}ms) → --taste-scroll-lerp` : `${m.smooth.duration}ms ${m.smooth.easing.css} per wheel turn (fitted, rmse ${m.smooth.easing.rmse}) → --taste-scroll`}${m.smooth.follows === 'transform' ? '; the content is a transformed wrapper, the window scrolls at once' : ''}${by(m.scrollFrom)}`)
  else if (m.smooth?.lib) out.push(`Smooth scroll: ${m.smooth.lib} is on the page, but a wheel turn landed ${m.smooth.native ? 'at once' : 'unmeasured'}${by(m.scrollFrom)}`)
  if (m.header?.show) out.push(`Scroll: the fixed ${m.header.h ? m.header.h + 'px ' : ''}header ${barText(m.header)} → --taste-bar${by(m.from)}`)
  if (m.trail) out.push(`Cursor trail: ${m.trail.n} pictures (about ${m.trail.w}×${m.trail.h}px) appear where the pointer passes${m.trail.life ? ` and each fades after about ${m.trail.life}ms → --taste-trail-life` : ''}`)
  if (m.cursor) out.push(`Cursor: ${m.cursor.lagless ? `a custom ${m.cursor.w ? `${m.cursor.w}×${m.cursor.h}px ` : ''}cursor sits on the pointer with no lag` : `a ${m.cursor.w ? `${m.cursor.w}×${m.cursor.h}px ` : ''}follower trails the pointer, lerp ${m.cursor.lerp} a frame (half the gap closes every ${m.cursor.halfLife}ms, settled in ${m.cursor.settle}ms) → --taste-cursor-lerp`}${m.cursor.blend ? `, mix-blend-mode: ${m.cursor.blend}` : ''}${by(m.from)}`)
  for (const b of m.blend || []) out.push(`Blend: mix-blend-mode: ${b.mode} on the ${b.roles.map((r) => ({ header: 'header', title: 'hero title', text: 'text', cursor: 'cursor' })[r] || r).join(' and ')}, so ${b.roles.length > 1 ? 'they' : 'it'} ${/difference|exclusion/.test(b.mode) ? (b.roles.length > 1 ? 'invert' : 'inverts') : (b.roles.length > 1 ? 'mix' : 'mixes')} with whatever passes under${b === m.blend[0] ? ' → --taste-blend' : ''}${by(m.from)}`)
  for (const q of m.marquee || []) out.push(`Marquee: a ${q.w}px track slides ${q.dir} at ${q.speed}px/s${q.loop ? `, ${q.loop}ms a loop (${q.px}px)` : ''}${q === m.marquee[0] ? ' → --taste-marquee-speed' : ''}${by(m.from)}`)
  if (m.router) {
    const p = m.pageT
    out.push(`Page transitions: ${/view transitions/i.test(m.router) ? m.router.replace(/^CSS /, '') : m.router + ' swaps pages in place'}${p?.vt ? (p.duration === 250 && p.easing === 'ease' ? ', the browser\'s default 250ms cross-fade (exact)' : `, ${p.duration}ms ${compactCss(p.easing)} across ${p.n} view-transition layers (exact) → --taste-page`) : p?.cover ? `; a ${hexOf(parse(p.cover) || [0, 0, 0])} overlay covers the screen from ${p.from}ms to ${p.to}ms after the click (from frames) → --taste-page` : p?.span ? `; the old page leaves and the new one arrives from ${p.from}ms to ${p.to}ms after the click (${p.to - p.from}ms, from frames) → --taste-page`: p?.swap ? `; the new page is in place ${p.url}ms after the click` : p?.reload ? '; the link reloaded the page, so it was not timed' : ' (not timed: no internal link to follow on the first screen)'}${by(m.from)}`)
  }
  for (const s of m.scrub || []) out.push(`Scroll: ${scrubText(s)}${by(m.scrollFrom)}`)
  for (const p of m.pins || []) out.push(`Scroll: a ${p.h || ''}px scene pins for ${p.span}px of scroll${p.sticky ? ' (position: sticky)' : ''}${by(m.scrollFrom)}`)
  for (const l of m.loops || []) out.push(`Loop: ${(l.ambient ? l.name : animName(l.name)) || 'animation'}${l.ambient ? ',' : ''} ${l.duration}ms ${String(l.easing).length > 80 ? 'on a linear() curve' : l.easing}${l.dom ? ` on ${chName(l.dom)}` : ''}${l.ambient ? ', runs on its own' : ''}${by(m.from)}`)
  for (const v of m.media || []) {
    if (v.video || v.tag === 'video') { out.push(`Video: a <video> plays at y ${v.y}${v.pinned ? ', pinned' : ''}; footage, not motion to copy${by(v.from || m.from)}`); continue }
    const at = `<${v.tag}> scene at y ${v.y}`
    // the page slices are 1800px tall: point at the one that shows it
    const see = v.y < 7200 ? `, see page-${Math.floor(v.y / 1800) + 1}.jpg` : ''
    if (v.measured) out.push(`Moment from frames: ${at} settles over ${v.duration}ms${v.easing ? `, ${compactCss(v.easing.css)} (fitted from the screencast, rmse ${v.easing.rmse})` : ' (timed from the screencast; curve not fitted)'}${see}${by(v.from || m.from)}`)
    else out.push(`Unmeasured: ${at}, ${v.pinned ? 'drawn by scroll inside a pinned scene' : v.scrolling ? 'changes while the page scrolls' : v.keeps ? 'keeps moving' : 'changes'}; pixels only${see}${by(v.from || m.from)}`)
  }
  // a video on the first screen moves by itself: that is its footage, not an ambient motion of the page
  if (m.ambient && !m.loops?.length && !(m.media || []).some((v) => (v.video || v.tag === 'video') && v.y < 900)) out.push(`Ambient: ${Math.round(m.ambient.moved * 100)}% of the first screen keeps moving after load`)
  return out
}
const KINDS = { nav: 'nav links', button: 'buttons', row: 'list rows', card: 'cards', image: 'image links', link: 'links' }
const msEase = (x) => (x ? `${x.duration}ms ${compactCss(x.easing)}${x.exact ? '' : ' (fitted)'}` : '')
const PART = { o: 'opacity', tx: 'x', ty: 'y', s: 'scale', r: 'rotation' }
function hoverText(fx) {
  const out = []
  if (fx.slot) {
    const io = fx.in && fx.out && fx.in.easing === fx.out.easing ? `${fx.in.duration}ms in, ${fx.out.duration}ms out, ${compactCss(fx.in.easing)}${fx.in.exact ? ' (exact)' : ' (fitted)'}` : [fx.in && 'in ' + msEase(fx.in), fx.out && 'out ' + msEase(fx.out)].filter(Boolean).join(', ')
    out.push(`${fx.pushed ? `the words part ${fx.pushed.px}px each way to open` : 'opens'} a ${fx.slot.px}px (${fx.slot.em}em) ${fx.slot.axis === 'x' ? 'wide' : 'tall'} slot${io ? ', ' + io : ''} → --taste-slot, --taste-slot-in, --taste-slot-out`)
  }
  for (const mv of fx.moves || []) out.push(`the ${mv.img ? 'image' : mv.part} ${Object.entries(mv.props).map(([k, [a, b]]) => `${PART[k] || k} ${a} → ${b}${/t[xy]/.test(k) ? 'px' : k === 'r' ? '°' : ''}`).join(', ')}${mv.in ? ', ' + msEase(mv.in) : ''}`)
  if (fx.text) out.push(`letters ${fx.text.kind === 'shuffle' ? 'shuffle' : fx.text.kind === 'type' ? 'type out' : 'scramble'} ${fx.text.steps} times over ${fx.text.duration}ms (${fx.text.interval}ms a step)${fx.text.restored ? ', then the word returns' : ''}${fx.text.kind === 'shuffle' ? ' → --taste-shuffle' : ''}`)
  if (fx.style && !out.length) out.push(Object.keys(fx.style).map((k) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())).join(', ') + ' change')
  return out.join('; ')
}
function introText(it) {
  const hex = (c) => { const m = String(c).match(/\d+(\.\d+)?/g); return m ? '#' + m.slice(0, 3).map((x) => Math.round(+x).toString(16).padStart(2, '0')).join('') : c }
  const parts = [`a ${hex(it.fill)} curtain covers the first screen for ${(it.total / 1000).toFixed(1)}s`]
  for (const a of it.inner || []) parts.push(`its mark ${[a.props.s && `scales ${a.props.s[0]} → ${a.props.s[1]}`, a.props.o && (a.props.o[0] < a.props.o[1] ? 'fades in' : 'fades out'), a.props.ty && `moves ${a.props.ty[0]} → ${a.props.ty[1]}px`].filter(Boolean).join(' and ')} over ${a.duration}ms ${compactCss(a.easing)}${a.delay ? ` after ${a.delay}ms` : ''} (${a.name || 'animation'}, exact) → --taste-intro-in`)
  if (it.text) parts.push(`${it.text.els > 1 ? it.text.els + ' pieces of text ' + (it.text.kind === 'type' ? 'type out' : it.text.kind === 'shuffle' ? 'shuffle' : 'scramble') : 'text ' + (it.text.kind === 'type' ? 'types out' : it.text.kind === 'shuffle' ? 'shuffles' : 'scrambles')} on it, ${it.text.steps} steps over ${it.text.duration}ms`)
  const l = it.leave
  if (l) parts.push(`then it ${l.how}${l.px ? ` ${l.px}px` : ''}${l.duration && l.how !== 'cut' ? ` over ${l.duration}ms ${compactCss(l.easing?.css || 'linear')} (${l.exact ? 'exact' : 'fitted'})` : ''}, starting at ${(l.start / 1000).toFixed(1)}s${l.duration ? ' → --taste-intro-out' : ''}`)
  return parts.join('; ')
}
function barText(h) {
  const d = h.show, x = h.dom
  const what = x === 'o' ? 'fades in once the page leaves the top and out again back at the top' : x === 'ty' ? `slides ${Math.abs((h.hide || d).props.ty[1] - (h.hide || d).props.ty[0])}px away scrolling down and back scrolling up` : 'changes as the page scrolls'
  return `${what}, ${d.duration}ms ${compactCss(d.easing)}${d.exact ? ' (exact)' : ''}`
}
const compactCss = (c) => (String(c).length > 80 ? 'spring as linear()' : c)
const chName = (c) => ({ o: 'opacity', tx: 'x', ty: 'y', s: 'scale', r: 'rotation', blur: 'blur', clip: 'clip' })[c] || c
function scrubText(s) {
  if (s.horizontal) return `horizontal scroll: vertical scroll drives a sideways track ${s.track}px long at ${Math.abs(s.rate)}× while its section is pinned for ${s.pinSpan}px`
  if (s.css) return `${chName(s.ch)} ${s.from} → ${s.to} on a CSS ${s.timeline === 'ViewTimeline' ? 'view' : 'scroll'} timeline`
  if (s.ch === 'ty' || s.ch === 'tx') return `${s.img ? 'media' : 'a block'} drifts at ${s.rate > 0 ? '+' : ''}${s.rate}× scroll (${s.from} → ${s.to}px over ${s.syTo - s.syFrom}px)`
  return `${chName(s.ch)} ${s.from} → ${s.to} over ${s.syTo - s.syFrom}px of scroll`
}

/** read Feels/Rules/Avoid back from an existing taste.md */
export function readKeep(md) {
  if (!md) return {}
  const feels = (md.match(/^Feels:\s*(.+)$/m) || [])[1]
  const rules = (md.match(/## Rules\n([\s\S]*?)(\n## |\s*$)/) || [])[1]
  const avoid = (md.match(/## Avoid\n([\s\S]*?)(\n## |\s*$)/) || [])[1]
  // signature moves: the numbered lines, once an agent has kept or rewritten them
  const sig = ((md.match(/## Signature moves\n([\s\S]*?)(\n## |\s*$)/) || [])[1] || '').split('\n').filter((l) => /^\d+\.\s/.test(l)).join('\n')
  const ok = (s) => (s && !s.includes(TODO) ? s.trim() : undefined)
  const vars = [...rootFromMd(md).matchAll(/^\s*(--[\w-]+):\s*([^;]+);\s*(?:\/\*\s*(.*?)\s*\*\/)?/gm)].map((m) => [m[1], m[2].trim(), m[3]])
  const load = (md.match(/^Load: `(.+)`$/m) || [])[1]
  const philosophy = ((md.match(/## Philosophy\n([\s\S]*?)(\n## |\s*$)/) || [])[1] || '').split('\n').filter((l) => /^- /.test(l)).join('\n')
  return { feels: ok(feels), rules: ok(rules), avoid: ok(avoid), signature: ok(sig), vars, load, philosophy: ok(philosophy) }
}

export function rootFromMd(md) {
  const m = md.match(/```css\n([\s\S]*?:root\s*\{[\s\S]*?\})\s*\n```/)
  return m ? m[1] : ':root {}'
}

/* ---------- index.html ---------- */

const KEEP_OPEN = '<!-- your pieces: kept when the canvas is rebuilt -->'
const KEEP_CLOSE = '<!-- end of your pieces -->'

// the board's groups, in reading order: the source and the brief, the philosophy, palette and type, layout, components,
// motion, imagery, voice, then the signature moves
const GROUPS = [[/^(source-|brief)/, 1], [/^philosophy-/, 2], [/^(palette|fonts|type)/, 3], [/^(layout-|spacing|grid|outline|surfaces)/, 4], [/^(comp-|controls)/, 5], [/^(motion|moment|scroll|loop)/, 6], [/^img-/, 7], [/^voice/, 8], [/^signature-/, 9]]
const regroup = (p) => p.replace(/^<template id="([^"]+)"([^>]*?) data-col="\d+"/, (m, id, mid) => { const g = GROUPS.find(([re]) => re.test(id)); return g ? `<template id="${id}"${mid} data-col="${g[1]}"` : m })

export function renderCanvas(dir, t0, name) {
  const md = readFileSync(join(dir, 'taste.md'), 'utf8')
  const t = fromMd(t0, md)
  t.files = filesOf(dir)
  t.capturedAt = (md.match(/(?:captured|estimated) (\d{4}-\d\d-\d\d)/) || [])[1] || ''
  useCopy(realCopy(t.words, t))
  const old = existsSync(join(dir, 'index.html')) ? readFileSync(join(dir, 'index.html'), 'utf8') : ''
  // pieces an agent adds by hand survive a rebuild (an old invented Signature stub does not)
  const kept0 = old.includes(KEEP_OPEN) ? old.slice(old.indexOf(KEEP_OPEN) + KEEP_OPEN.length, old.indexOf(KEEP_CLOSE)) : '\n'
  const kept = /data-taste-stub|<!--\s*TODO/.test(kept0) ? '\n' : kept0
  const mdLoad = (md.match(/^Load: `(.+)`$/m) || [, ''])[1]
  const fonts = fontLink(t, kept) + (mdLoad && !fontLink(t, kept).includes(mdLoad.match(/href="([^"]+)"/)?.[1]) ? '\n' + mdLoad : '')
  // the board, in reading order: the source and its foundations, the hero and its parts, the components, the application,
  // motion, the system (space, corners, grid, outline), then what makes it recognisable
  // the board is a breakdown of the real site: its philosophy, palette, type, layout, components, motion, imagery, voice and
  // signature moves, each a real 2x crop with redlines (breakdown.js). A ref with no crops (an image, a video) keeps the
  // measured tiles alone.
  const real = breakdownTiles(t, dir, md) || []
  const has = (p) => real.some((x) => x.includes(`id="${p}`))
  const pieces = [...sources(t), ...real.filter((x) => /id="philosophy-/.test(x)),
    has('palette-real') ? real.find((x) => x.includes('id="palette-real"')) : palette(t), fontsPiece(t), typeScale(t),
    ...real.filter((x) => /id="(type-real|layout-|comp-)/.test(x)),
    has('comp-buttons') ? null : controls(t),
    ...motionPieces(t),
    K.spacing(t), surfaces(t), K.grid(t), K.outline(t),
    ...real.filter((x) => /id="(img-|voice-real|signature-)/.test(x)),
    has('voice-real') ? null : K.voice(t), brief(t, md, name)].filter(Boolean).map(regroup)
  const data = { name, refs: t.refs, dark: t.dark, film: null, owner: t.owner || null, diff: t.diff || null, shared: t.shared || [], facets: t.facetVars || null }
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Taste · ${esc(name)}</title>
<link rel="icon" href="data:,">
${fonts}
${srcFaces(t)}<style id="taste-tokens">
${rootFromMd(md)}
</style>
<script src="canvas.js"></script>${t.facetVars ? `\n<script>window.tasteAssign = ${assign.toString()}</script>` : ''}
</head>
<body data-theme="${t.dark ? 'dark' : 'light'}">
<script type="application/json" id="taste-data">${JSON.stringify(data)}</script>
<!-- generated from taste.json and taste.md by taste.mjs: edit taste.md, not these -->
${pieces.join('\n')}
${KEEP_OPEN}${kept}${KEEP_CLOSE}
</body>
</html>
`
  writeFileSync(join(dir, 'index.html'), html)
  copyFileSync(join(HERE, '..', 'canvas', 'canvas.js'), join(dir, 'canvas.js'))
}

/**
 * the run's own assets (assets.json, files under assets/) that are on disk: the board shows the real pictures, icons, logo
 * and faces. SVGs small enough are read in, so icons can take the tile's colour.
 */
export function filesOf(dir) {
  const f = join(dir, 'assets.json')
  if (!existsSync(f)) return null
  let man
  try { man = JSON.parse(readFileSync(f, 'utf8')) } catch { return null }
  const assets = (man.assets || []).filter((a) => existsSync(join(dir, 'assets', a.file))).map((a) => {
    if (!/\.svg$/.test(a.file) || a.bytes > 60000) return a
    const markup = readFileSync(join(dir, 'assets', a.file), 'utf8').replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+="[^"]*"/gi, '').trim()
    return { ...a, markup }
  })
  return assets.length ? { ...man, assets } : null
}

/** @font-face rules for the site's own faces, so the Fonts tile can set them (named "src <family>": never the token faces) */
export function srcFaces(t) {
  const fonts = (t.files?.assets || []).filter((a) => a.role === 'font')
  if (!fonts.length) return ''
  return `<style id="taste-src-faces">\n${fonts.map((f) => `@font-face { font-family: "src ${f.family}"; src: url("assets/${f.file}"); font-weight: ${f.weight}; font-style: ${f.style}; font-display: swap; }`).join('\n')}\n</style>\n`
}

/** the canvas follows taste.md: colours, radii and the shadow are read back from its :root, so a hand edit shows up and nothing stale stays */
export function fromMd(t, md) {
  const v = Object.fromEntries((readKeep(md).vars || []).map(([k, val, note]) => [k, { val, note }]))
  const palette = []
  for (const c of t.palette) {
    const x = v['--taste-' + c.role]
    if (!x) continue
    const rgb = parse(x.val)
    if (!rgb) continue
    const share = parseFloat((x.note || '').match(/^(\d+(?:\.\d+)?)%/)?.[1] ?? c.share * 100) / 100
    const a = rgb[3] ?? 1
    palette.push({ ...c, css: x.val, rgb, a, hex: hexOf(rgb), share })
  }
  for (const [k, x] of Object.entries(v)) {
    const r = k.replace('--taste-', '')
    if (palette.some((c) => c.role === r) || !/^(accent|tone|ink|surface|band|line|ground)/.test(r)) continue
    const rgb = parse(x.val); if (rgb) palette.push({ role: r, css: x.val, rgb, a: rgb[3] ?? 1, hex: hexOf(rgb), share: parseFloat(x.note) / 100 || 0.01, where: 'added by hand', from: [] })
  }
  const px = (k) => (v[k] ? parseFloat(v[k].val) : null)
  // a hand fix to the Type table reaches the canvas too: size, line, weight and tracking are read back by role
  const fonts = { ...(t.fonts || {}) }
  const rows = Object.fromEntries([...md.matchAll(/^\| ([a-z][a-z0-9-]*) \| ([^|]*?) \| (\d+)( italic)? \| ([\d.]+)\/([\d.]+) \| ([−\d.-]+)(em)?(, caps)?/gm)].map((m) => {
    // a face written in the table is the face: "Host Grotesk (for Labil Grotesk)" reads as Host Grotesk
    const fam = m[2].replace(/\s*\(for [^)]*\)\s*$/, '').trim()
    if (fam && !Object.values(fonts).some((f) => f.swap === fam) && !fonts[fam]) fonts[fam] = { swap: fam, kept: true, source: fam, kind: /serif|garamond|caslon|spectral|fraunces|lora|newsreader/i.test(fam) && !/sans/i.test(fam) ? 'serif' : /mono|code/i.test(fam) ? 'mono' : 'sans' }
    const key = Object.entries(fonts).find(([k, f]) => f.swap === fam || k === fam)?.[0] || fam
    return [m[1], { role: m[1], fam: key, weight: +m[3], italic: !!m[4], size: +m[5], lh: +(+m[6] / +m[5]).toFixed(2), ls: parseFloat(m[7].replace('−', '-')) || 0, upper: !!m[9] }]
  }))
  // edited rows replace the measured ones; rows an agent added join the scale
  const type = [...(t.type || []).map((x) => (rows[x.role] ? { ...x, ...rows[x.role] } : x)), ...Object.values(rows).filter((r) => !(t.type || []).some((x) => x.role === r.role))]
  const shape = t.shape || v['--taste-radius'] ? { ...(t.shape || { pill: false }), control: px('--taste-radius') ?? t.shape?.control ?? 8, card: px('--taste-radius-card') ?? px('--taste-radius') ?? t.shape?.card ?? 8, shadow: v['--taste-shadow']?.val ?? null } : null
  return { ...t, palette, shape, type, fonts }
}
export const hexOf = (rgb) => '#' + rgb.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')

/** a captured colour that matches a token is written as that token, so the piece follows taste.md */
export function asVar(t, css) {
  const c = parse(css)
  if (!c || (c[3] ?? 1) === 0) return css
  const hit = t.palette.find((p) => p.rgb && Math.abs(p.rgb[0] - c[0]) + Math.abs(p.rgb[1] - c[1]) + Math.abs(p.rgb[2] - c[2]) < 9 && Math.abs((p.a ?? 1) - (c[3] ?? 1)) < 0.05)
  return hit ? `var(--taste-${hit.role})` : css
}

function fontLink(t, extra = '') {
  const fams = new Map(), ital = new Set()
  for (const s of t.type) { const f = t.fonts[s.fam]; if (!f) continue; const k = f.swap; const set = fams.get(k) || new Set(); set.add(s.weight); (f.weights || []).forEach((w) => set.add(w)); fams.set(k, set); if (s.italic) ital.add(k) }
  // every ref's faces, so the weight slider can hand type to another ref
  for (const fv of t.facetVars || []) for (const [k, val] of Object.entries(fv.type || {})) { if (k === '--taste-features') continue; const n = String(val).match(/^"([^"]+)"/)?.[1]; if (n && !fams.has(n)) fams.set(n, new Set([400, 500, 600])) }
  // faces the agent's pieces name in font-family that are open
  const named = [...extra.matchAll(/font-family(?::\s*|=)["']([^"',]+)/g)].map((m) => m[1].trim()).filter((n) => !/^(Georgia|serif|sans-serif|monospace|system-ui|inherit)$/i.test(n))
  for (const n of named) if (!fams.has(n)) fams.set(n, new Set([400, 500]))
  if (!fams.size) fams.set('Inter', new Set([400, 500]))
  // in-between weights (510, 590) need the variable axis; ranges fail on static-only faces, so only then
  const wq = (ws) => { const all = [...ws, 400, 500]; return all.some((w) => w % 100) ? `${Math.max(100, Math.floor(Math.min(...all) / 100) * 100)}..${Math.min(900, Math.ceil(Math.max(...all) / 100) * 100)}` : [...new Set(all)].sort().join(';') }
  // italic faces ask for both styles: ital,wght@0,400;1,400 (ranges: 0,300..700;1,300..700)
  const iq = (ws) => { const w = wq(ws); return w.includes('..') ? `0,${w};1,${w}` : w.split(';').map((x) => '0,' + x).concat(w.split(';').map((x) => '1,' + x)).join(';') }
  const q = [...fams].map(([f, ws]) => `family=${f.replace(/ /g, '+')}:${ital.has(f) ? `ital,wght@${iq(ws)}` : `wght@${wq(ws)}`}`).join('&')
  return `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${q}&display=swap">`
}

export const tpl = (id, name, w, col, body, extra = '') => `<template id="${id}" data-auto data-name="${esc(name)}" data-w="${w}" data-col="${col}"${extra}>\n${body}\n</template>`
export const BASE = `:host { display: block; background: var(--taste-ground); color: var(--taste-ink); font-family: var(--taste-sans); -webkit-font-smoothing: antialiased; }
  .cap { font: 500 11px/14px var(--taste-sans); letter-spacing: .01em; color: var(--taste-ink-soft, var(--taste-ink)); opacity: .9; font-variant-numeric: tabular-nums; }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }`

export function role(t, r) { return t.palette.find((c) => c.role === r) }
export function typeRole(t, r) { return t.type.find((x) => x.role === r) }
// only faces the taste loads: a family without a resolved swap falls back to the token, never the source's own name
export const face = (t, s) => (s && t.fonts[s.fam]?.swap ? `'${t.fonts[s.fam].swap}'` : 'var(--taste-sans)')
// a size is written against --taste-k-<role> (1 unless a page around the board tunes it), so a tuned type size reaches every tile live
export const fontCss = (t, s, scale = 1) => (s ? `font: ${s.italic ? 'italic ' : ''}${s.weight} calc(var(--taste-k-${s.role || 'body'}, 1) * ${Math.round(s.size * scale * 10) / 10}px)/${s.lh} ${face(t, s)}, system-ui, sans-serif; letter-spacing: ${s.ls}em;${s.upper ? ' text-transform: uppercase;' : ''}` : '')

function brief(t, md, name) {
  const feels = (md.match(/^Feels:\s*(.+)$/m) || [])[1] || ''
  const rules = ((md.match(/## Rules\n([\s\S]*?)(\n## |\s*$)/) || [])[1] || '').split('\n').filter((l) => /^\s*-\s/.test(l)).map((l) => l.replace(/^\s*-\s*/, ''))
  const avoid = ((md.match(/## Avoid\n([\s\S]*?)(\n## |\s*$)/) || [])[1] || '').trim()
  const d = typeRole(t, 'display') || typeRole(t, 'heading') || typeRole(t, 'body')
  const size = d ? Math.max(36, Math.min(52, d.size)) : 44
  const bar = t.refs.length > 1 ? `<div class="w">${t.refs.map((r, i) => `<span style="flex:${r.w}"><i style="background:${i ? 'var(--taste-accent, var(--taste-ink-soft))' : 'var(--taste-ink)'}"></i><b>${esc(host(r.ref))}</b> ${r.w}%</span>`).join('')}</div>` : `<div class="cap one">${esc(host(t.refs[0].ref))}</div>`
  return tpl('brief', `Taste · ${name}`, 560, 7, `<style>${BASE}
  .wrap { padding: 36px 36px 32px; }
  h1 { margin: 0 0 18px; ${fontCss(t, d)} font-size: ${size}px; line-height: 1.02; text-wrap: balance; }
  .feels { margin: 0 0 26px; font-size: 17px; line-height: 1.45; color: var(--taste-ink); text-wrap: pretty; max-width: 30em; }
  ol { margin: 0; padding: 18px 0 0; list-style: none; border-top: 1px solid var(--taste-line, rgba(127,127,127,.2)); display: grid; gap: 9px; counter-reset: r; }
  li { counter-increment: r; display: grid; grid-template-columns: 22px 1fr; font-size: 13px; line-height: 1.45; color: var(--taste-ink-soft, var(--taste-ink)); }
  li::before { content: counter(r, decimal-leading-zero); font-variant-numeric: tabular-nums; opacity: .55; font-size: 11px; padding-top: 1px; }
  .avoid { margin-top: 16px; font-size: 13px; color: var(--taste-ink-soft, var(--taste-ink)); }
  .avoid b { font-weight: 500; color: var(--taste-ink); }
  .w { display: flex; gap: 6px; margin-top: 26px; }
  .w span { display: grid; gap: 7px; font-size: 12px; color: var(--taste-ink-soft, var(--taste-ink)); font-variant-numeric: tabular-nums; }
  .w i { display: block; height: 3px; border-radius: 2px; }
  .w b { font-weight: 500; color: var(--taste-ink); }
  .one { margin-top: 24px; }
</style>
<div class="wrap">
  <h1>${esc(name)}</h1>
  <p class="feels">${esc(feels.includes(TODO) ? '' : feels)}</p>
  ${rules.length && !rules.join('').includes(TODO) ? `<ol>${rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>` : ''}
  ${avoid && !avoid.includes(TODO) ? `<div class="avoid"><b>Avoid</b> ${esc(avoid)}</div>` : ''}
  ${bar}
</div>`)
}

function sources(t) {
  return t.refs.map((r, i) => {
    const [w, h] = r.size || [1440, 900]
    const W = 720, H = Math.round((W * h) / w)
    const shots = r.shots || {}
    const media = shots.video ? `<video src="capture/${r.slug}/${shots.video}" poster="capture/${r.slug}/${shots.source}" autoplay muted loop playsinline></video>` : `<img src="capture/${r.slug}/${shots.source}" alt="">`
    const dk = r.dark ?? t.dark
    return tpl(`source-${i + 1}`, `Source · ${host(r.ref)}${t.refs.length > 1 ? ` · ${r.w}%` : ''}, reference only`, W, 1, `<style>
  :host { display: block; background: ${dk ? '#000' : '#fff'}; }
  .p { padding: 18px 18px 14px; }
  .m { position: relative; width: 100%; aspect-ratio: ${w} / ${h}; overflow: hidden; background: ${r.ground || '#fff'}; box-shadow: 0 0 0 1px ${dk ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.06)'}; }
  img, video { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top; background: #fff0; }
  .missing { position: absolute; inset: 0; display: grid; place-items: center; font: 12px system-ui; color: #888; background: #f4f4f2; }
  .missing[hidden] { display: none; }
  .note { margin-top: 10px; font: 400 11px/1.35 Inter, system-ui, sans-serif; color: ${dk ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.5)'}; }
</style>
<div class="p"><div class="m">${media}<div class="missing" hidden>source not on disk</div></div><div class="note">${esc(K.sourceNote({ ...r, at: t.capturedAt }))}</div></div>`)
  })
}

function palette(t) {
  const P = t.palette
  const keys = P.map((c) => {
    const solid = c.a < 1 ? `background: linear-gradient(${c.css}, ${c.css}), var(--taste-ground)` : `background: var(--taste-${c.role})`
    return `<div class="k"><i style="${solid}"></i><div><b>${c.a < 1 ? esc(c.css.replace(/\s/g, '')) : c.hex}</b><span>${esc(c.role)} · ${esc(c.where || '')}</span><span class="sh">${c.share < 0.01 ? '<1%' : pct(c.share)} of the page${t.refs.length > 1 && c.from?.length ? ` · ${esc(host(t.refs.find((r) => r.i === c.from[0])?.ref || ''))}` : ''}</span></div></div>`
  }).join('')
  // band widths follow pixel share, 6px at least so a rare accent stays visible
  const W = 584 - 3 * (P.length - 1), tot = P.reduce((x, c) => x + c.share, 0) || 1
  const raw = P.map((c) => Math.max(6, (c.share / tot) * W)), over6 = raw.reduce((x, y) => x + y, 0) - W
  const big = raw.filter((x) => x > 6).reduce((x, y) => x + y, 0)
  const ws = raw.map((x) => (x > 6 ? x - (over6 * x) / big : x))
  const strip = P.map((c, i) => `<div data-share="${c.share}" style="width:${ws[i].toFixed(1)}px;${c.a < 1 ? `background: linear-gradient(${c.css}, ${c.css}), var(--taste-ground)` : `background:var(--taste-${c.role})`}"></div>`).join('')
  const accents = P.filter((c) => /accent/.test(c.role)).length
  void accents
  return tpl('palette', `Palette · ${K.paletteWords(t)}`, 640, 1, `<style>${BASE}
  .wrap { padding: 28px; }
  .strip { display: flex; gap: 3px; height: 148px; }
  .strip div { flex: none; border-radius: 4px; box-shadow: inset 0 0 0 1px rgba(127,127,127,.2); }
  .keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px 16px; margin-top: 22px; }
  .k { display: grid; grid-template-columns: 30px 1fr; gap: 10px; align-items: start; }
  .k i { width: 30px; height: 30px; border-radius: 8px; box-shadow: inset 0 0 0 1px rgba(127,127,127,.22); }
  .k b { display: block; font: 500 13px/16px var(--taste-mono, var(--taste-sans)); letter-spacing: 0; color: var(--taste-ink); }
  .k span { display: block; font-size: 12px; line-height: 16px; color: var(--taste-ink-soft, var(--taste-ink)); }
  .k .sh { opacity: .7; }
</style>
<div class="wrap"><div class="strip">${strip}</div><div class="keys">${keys}</div></div>`)
}

function fontsPiece(t) {
  // one block per face loaded (two source names that swap to one face share it)
  const swapOf = (s) => t.fonts[s.fam]?.swap || s.fam
  const fams = [...new Set(t.type.map(swapOf))]
  if (!fams.length) return null
  const blocks = fams.map((sw) => {
    const uses = t.type.filter((s) => swapOf(s) === sw)
    const srcs = [...new Map(uses.map((s) => t.fonts[s.fam]?.source || s.fam).map((n) => [n.toLowerCase(), n])).values()]
    const f = { ...(t.fonts[uses[0].fam] || { swap: sw, kept: true }), source: srcs.join(', ') }
    const ws = [...new Set(uses.map((s) => s.weight))].sort()
    const isMono = f.kind === 'mono', it = uses.some((s) => s.italic)
    // the site's own file when it was saved: its Aa beside the swap's
    // (names match loosely: sohne-var is Sohne, Inter Variable is Inter, TWK Lausanne is Lausanne)
    const key = (n) => n.toLowerCase().replace(/[-_\s]*(var(iable)?|vf)\b/g, '').replace(/[^a-z0-9]/g, '')
    const own = (t.files?.assets || []).find((a) => a.role === 'font' && srcs.some((n) => { const x = key(n), y = key(a.family); return x === y || (y.length >= 4 && x.endsWith(y)) || (x.length >= 4 && y.endsWith(x)) }))
    return `<div class="f" style="font-family:'${esc(f.swap)}', system-ui${it ? '; font-style: italic' : ''}">
  <div class="aa" style="font-weight:${ws.at(-1)}">Aa${own ? `<em class="own" style="font-family:'src ${esc(own.family)}'" title="${esc(own.family)}, the site's own file">Aa</em>` : ''}</div>
  <div class="meta"><b>${esc(f.swap)}</b><span>${f.kept ? 'open, used as is' : `swap for ${esc(f.source)} (${f.system ? 'a system face' : 'licensed'}) · ${f.system ? 'by name' : f.unmeasured ? 'did not load, by kind' : 'nearest in x-height and width'}`}</span><div class="set">${isMono ? '0123456789 {}[]()=&gt; abcdefghijklm' : 'ABCDEFGHIJKLM abcdefghijklm 0123456789'}</div></div>
  <div class="ws">${ws.map((w) => `<div style="font-weight:${w}"><em>${esc(isMono ? COPY.mono : COPY.title)}</em><span>${w} · ${uses.filter((s) => s.weight === w).map((s) => s.role).join(', ')}</span></div>`).join('')}</div>
</div>`
  }).join('')
  return tpl('fonts', `Fonts · ${K.fontWords(t)}`, 640, 1, `<style>${BASE}
  .f { padding: 28px; display: grid; grid-template-columns: auto 1fr; gap: 4px 26px; align-items: end; }
  .f + .f { border-top: 1px solid var(--taste-line, rgba(127,127,127,.2)); }
  .aa { font-size: 112px; line-height: 1; letter-spacing: -0.03em; margin-bottom: -.12em; display: flex; gap: 22px; align-items: baseline; }
  .aa .own { font-style: normal; color: var(--taste-ink-soft, var(--taste-ink)); }
  .aa .own::after { content: "own file"; display: block; font: 400 11px/1 var(--taste-sans); letter-spacing: 0; margin-top: -4px; }
  .meta b { display: block; font-weight: 500; font-size: 15px; font-family: var(--taste-sans); }
  .meta span { font: 12px/16px var(--taste-sans); color: var(--taste-ink-soft, var(--taste-ink)); }
  .set { margin-top: 10px; font-size: 15px; line-height: 22px; padding-bottom: 2px; color: var(--taste-ink-soft, var(--taste-ink)); word-break: break-all; }
  .ws { grid-column: 1 / -1; margin-top: 20px; border-top: 1px solid var(--taste-line, rgba(127,127,127,.2)); }
  .ws div { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding: 10px 0; border-bottom: 1px solid var(--taste-line, rgba(127,127,127,.2)); font-size: 21px; letter-spacing: -0.01em; }
  .ws div:last-child { border-bottom: 0; padding-bottom: 0; }
  .ws em { font-style: inherit; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.3; padding-bottom: .15em; }
  .ws span { font: 400 12px var(--taste-sans); letter-spacing: 0; color: var(--taste-ink-soft, var(--taste-ink)); white-space: nowrap; }
</style>
${blocks}`)
}

function typeScale(t) {
  if (!t.type.length) return null
  const rows = [...t.type].sort((a, b) => b.size - a.size).map((s) => {
    // each step says its own line, as it would on a page
    const txt = { display: COPY.headline, heading: COPY.title, body: COPY.sentence, small: copyList('list')[0] || COPY.label, label: COPY.eyebrow, mono: COPY.mono, 'accent-face': plainIntro() }[s.role] || COPY.body
    // big styles shrink to fit; styles under 12px are shown at 12 so they can be read (the caption says so)
    const k = s.size < 12 ? 12 / s.size : Math.min(1, 64 / s.size, 470 / (txt.length * 0.5 * s.size))
    const ls = s.ls ? (s.ls > 0 ? '' : '−') + Math.abs(s.ls) + 'em' : '0'
    return `<div class="row"><span class="s" style="${fontCss(t, s, k)}">${esc(txt)}</span><span class="cap">${s.role} · ${s.weight} · ${s.size}/${Math.round(s.size * s.lh)} · ${ls}${k !== 1 ? ` · shown ${Math.round(k * 100)}%` : ''}</span></div>`
  }).join('')
  return tpl('type', `Type scale · ${K.scaleWords(t)}`, 720, 1, `<style>${BASE}
  .row { display: grid; grid-template-columns: 1fr 170px; align-items: baseline; gap: 20px; padding: 16px 28px; border-top: 1px solid var(--taste-line, rgba(127,127,127,.2)); }
  .row:first-child { border-top: 0; padding-top: 28px; }
  .row:last-child { padding-bottom: 28px; }
  .s { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--taste-ink); padding: .06em 0 .16em; line-height: 1.3 !important; }
  .cap { text-align: right; }
</style>
${rows}`)
}

/* motion replay: every animated element carries data-anim, canvas.js turns it into a WAAPI loop */
function plot(samples, easing, w = 132, h = 84) {
  const f = easingFn(easing)
  const X = (x) => 8 + x * (w - 16), Y = (y) => h - 10 - y * (h - 22)
  let d = ''
  for (let i = 0; i <= 48; i++) { const x = i / 48; d += (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(f(x)).toFixed(1) }
  const dots = (samples || []).map(([x, y]) => `<circle cx="${X(Math.max(0, Math.min(1.08, x))).toFixed(1)}" cy="${Y(y).toFixed(1)}" r="1.6"/>`).join('')
  return `<svg class="plot" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path class="ax" d="M8 ${Y(0)}H${w - 8}M8 ${Y(1)}H${w - 8}"/><path class="cv" d="${d}"/><g class="dots">${dots}</g></svg>`
}
const MOTION_CSS = `.stage { position: relative; height: 280px; overflow: hidden; background: var(--taste-ground); }
  .foot { display: grid; grid-template-columns: auto 1fr; gap: 20px; align-items: center; padding: 16px 20px; border-top: 1px solid var(--taste-line, rgba(127,127,127,.2)); background: var(--taste-ground); }
  .plot .ax { stroke: var(--taste-line, rgba(127,127,127,.3)); stroke-width: 1; fill: none; stroke-dasharray: 2 3; }
  .plot .cv { stroke: var(--taste-ink); stroke-opacity: .35; stroke-width: 2; fill: none; }
  .plot .dots { fill: var(--taste-ink); }
  .nums { display: flex; gap: 22px; }
  .nums div { display: grid; gap: 2px; }
  .nums b { font-weight: 500; font-size: 22px; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; color: var(--taste-ink); line-height: 1.1; }
  .ease { margin-top: 6px; font: 11px/14px var(--taste-mono, ui-monospace, monospace); color: var(--taste-ink-soft, var(--taste-ink)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 330px; }
  .pause { position: absolute; right: 10px; top: 10px; z-index: 2; font: 500 11px var(--taste-sans); color: var(--taste-ink-soft, var(--taste-ink)); background: var(--taste-ground); border: 1px solid var(--taste-line, rgba(127,127,127,.25)); border-radius: 999px; padding: 4px 9px; cursor: pointer; opacity: 0; transition: opacity 160ms; }
  .replay { position: absolute; right: 66px; top: 10px; z-index: 2; font: 500 11px var(--taste-sans); color: var(--taste-ink-soft, var(--taste-ink)); background: var(--taste-ground); border: 1px solid var(--taste-line, rgba(127,127,127,.25)); border-radius: 999px; padding: 4px 9px; cursor: pointer; opacity: 0; transition: opacity 160ms; }
  :host(:hover) .pause, .pause:focus-visible, :host(:hover) .replay, .replay:focus-visible { opacity: 1; }
  .pause:focus-visible, .replay:focus-visible { outline: 2px solid var(--taste-ink); outline-offset: 2px; }`
const nums = (list) => `<div class="nums">${list.filter(Boolean).map(([v, l]) => `<div><b>${esc(v)}</b><span class="cap">${esc(l)}</span></div>`).join('')}</div>`
const easeShort = (e) => (e && e.length > 60 ? 'spring, as linear()' : e)

function enterFrames(e) {
  const from = { opacity: e.fade ? 0 : 1, transform: `translate(${e.slide || 0}px, ${e.rise || 0}px) scale(${e.scale || 1})`, filter: e.blur ? `blur(${e.blur}px)` : 'blur(0px)' }
  const to = { opacity: 1, transform: 'translate(0px, 0px) scale(1)', filter: 'blur(0px)' }
  if (!e.fade && !e.rise && !e.slide && !e.blur && (!e.scale || e.scale === 1)) from.opacity = 0
  return { from, to }
}

function motionPieces(t) {
  const m = t.motion
  const out = []
  const btn = primaryBtn(t)
  const L = typeRole(t, 'label'), D = typeRole(t, 'display') || typeRole(t, 'heading'), B = typeRole(t, 'body')
  if (m?.enter) {
    const e = m.enter, { from, to } = enterFrames(e)
    const st = e.stagger || 70
    const items = [L && `<div class="it lab" style="${fontCss(t, L)}">${esc(COPY.label)}</div>`, `<div class="it h" style="${fontCss(t, D, D ? Math.min(1, 40 / D.size) : 1)}">${esc(COPY.title)}</div>`, `<div class="it p" style="${fontCss(t, B)}">${esc(COPY.body)}</div>`, `<div class="it row">${btn.html(fit(COPY.action, 18))}${btn.ghost(fit(COPY.title, 18))}</div>`].filter(Boolean)
    const n = items.length
    const cycle = 700 + (n - 1) * st + e.duration + 1900
    const html = items.map((h, i) => h.replace('class="it', `data-anim="${attr({ from, to, d: e.duration, e: e.easing, delay: 500 + i * st, cycle, tok: 'enter' })}" class="it`)).join('\n    ')
    out.push(tpl('motion-enter', `Motion · enter, ${e.stagger ? `${e.stagger}ms stagger` : 'one move'}`, 560, 5, `<style>${BASE}
  ${MOTION_CSS}
  ${btn.css}
  .hero { position: absolute; inset: 0; padding: 40px 36px; display: flex; flex-direction: column; gap: 14px; justify-content: center; }
  .it { will-change: transform, opacity; }
  .h { color: var(--taste-ink); text-wrap: balance; max-width: 11em; }
  .p { color: var(--taste-ink-soft, var(--taste-ink)); max-width: 30em; font-size: min(16px, 1em); }
  .lab { color: var(--taste-ink-soft, var(--taste-ink)); }
  .row { display: flex; gap: 10px; margin-top: 6px; }
</style>
<div class="stage"><button class="pause" type="button">Pause</button><button class="replay" type="button">Replay</button><div class="hero">
    ${html}
</div></div>
<div class="foot">${plot(e.samples, e.easing)}<div>${nums([[e.duration + 'ms', 'duration'], e.stagger && [e.stagger + 'ms', 'stagger'], e.rise && [e.rise + 'px', 'rise'], e.blur && [e.blur + 'px', 'blur']])}<div class="ease">${esc(easeShort(e.easing))} · ${e.exact ? 'exact' : 'fitted from samples'}</div></div></div>`))
  }
  if (m?.alt) {
    const e = { ...m.alt, fade: !!m.alt.props.o, rise: m.alt.props.ty ? m.alt.props.ty[0] : 0, blur: m.alt.props.blur ? m.alt.props.blur[0] : 0, scale: m.alt.props.s ? m.alt.props.s[0] : 1, easing: m.alt.easing.css, samples: m.alt.easing.samples }
    const { from, to } = enterFrames(e)
    const H = typeRole(t, 'display') || typeRole(t, 'heading')
    const words = COPY.display.split(' ')
    const st = e.stagger || 0
    const cycle = 600 + (words.length - 1) * st + e.duration + 1800
    const html = `<div class="h" style="${fontCss(t, H, H ? Math.min(1, 52 / H.size) : 1)}" data-anim="${attr({ from, to, d: e.duration, e: e.easing, delay: 500, cycle })}">${esc(COPY.display)}</div>`
    out.push(tpl('motion-alt', `Motion · ${e.blur ? 'blur and rise' : e.rise ? 'rise' : e.scale !== 1 ? 'scale in' : 'fade'}, ${e.duration}ms`, 560, 5, `<style>${BASE}
  ${MOTION_CSS}
  .center { position: absolute; inset: 0; display: grid; place-items: center; padding: 0 40px; text-align: center; }
  .h { color: var(--taste-ink); text-wrap: balance; }
</style>
<div class="stage"><button class="pause" type="button">Pause</button><button class="replay" type="button">Replay</button><div class="center">${html}</div></div>
<div class="foot">${plot(e.samples, e.easing)}<div>${nums([[e.duration + 'ms', 'duration'], e.rise && [e.rise + 'px', 'rise'], e.blur && [e.blur + 'px', 'blur'], e.scale !== 1 && [e.scale, 'from scale']])}<div class="ease">${esc(easeShort(e.easing))} · ${e.exact ? 'exact' : 'fitted from samples'}</div></div></div>`))
  }
  // hover: the primary control, rest → hover → press → rest, with the measured timing
  const c = primaryOf(t) || t.controls[0]
  if (c && (Object.keys(c.hover).length || m?.press)) {
    const hv = m?.hover || { ms: 150, ease: 'ease' }
    const rest = { backgroundColor: c.style.bg, color: c.style.color, boxShadow: c.style.shadow === 'none' ? 'none' : c.style.shadow, transform: 'scale(1)' }
    const hov = { ...rest, ...(c.hover.backgroundColor && { backgroundColor: c.hover.backgroundColor }), ...(c.hover.color && { color: c.hover.color }), ...(c.hover.boxShadow && { boxShadow: c.hover.boxShadow }) }
    const press = { ...hov, transform: `scale(${m?.press || 0.97})` }
    const cycle = 3600, a = 900 / cycle, b = (900 + hv.ms) / cycle, p0 = 1900 / cycle, p1 = 2020 / cycle, p2 = 2200 / cycle, u0 = 2800 / cycle, u1 = (2800 + hv.ms) / cycle
    const kf = [{ ...rest, offset: 0 }, { ...rest, offset: a, easing: hv.ease }, { ...hov, offset: b }, { ...hov, offset: p0, easing: 'cubic-bezier(.2,.8,.2,1)' }, { ...press, offset: p1, easing: 'cubic-bezier(.2,.8,.2,1)' }, { ...hov, offset: p2 }, { ...hov, offset: u0, easing: hv.ease }, { ...rest, offset: u1 }, { ...rest, offset: 1 }]
    const cur = [{ transform: 'translate(150px, 90px)', offset: 0 }, { transform: 'translate(150px, 90px)', offset: 0.08, easing: 'cubic-bezier(.32,.72,0,1)' }, { transform: 'translate(8px, 6px)', offset: 0.25 }, { transform: 'translate(8px, 6px) scale(1)', offset: p0 }, { transform: 'translate(8px, 6px) scale(.86)', offset: p1 }, { transform: 'translate(8px, 6px) scale(1)', offset: p2 }, { transform: 'translate(8px, 6px)', offset: 0.74, easing: 'cubic-bezier(.32,.72,0,1)' }, { transform: 'translate(150px, 90px)', offset: 0.92 }, { transform: 'translate(150px, 90px)', offset: 1 }]
    out.push(tpl('motion-hover', `Motion · hover and press, ${hv.ms}ms`, 560, 5, `<style>${BASE}
  ${MOTION_CSS}
  ${btn.css}
  .stage { height: 200px; }
  .center { position: absolute; inset: 0; display: grid; place-items: center; }
  .wrap { position: relative; }
  .cursor { position: absolute; left: 50%; top: 50%; width: 18px; height: 22px; pointer-events: none; filter: drop-shadow(0 1px 1px rgba(0,0,0,.25)); }
</style>
<div class="stage"><button class="pause" type="button">Pause</button><button class="replay" type="button">Replay</button><div class="center"><div class="wrap">${btn.html(BTN[0], `data-anim="${attr({ kf, cycle })}"`)}
  <svg class="cursor" viewBox="0 0 18 22" data-anim="${attr({ kf: cur, cycle })}"><path d="M1 1v17l4.5-4.2 3 6.7 3-1.3-3-6.6H15z" fill="#111" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg></div></div></div>
<div class="foot">${plot(null, hv.ease)}<div>${nums([[hv.ms + 'ms', 'hover'], m?.press && [m.press, 'press scale']])}<div class="ease">${esc(hv.ease)} · ${esc(Object.keys(c.hover).map((k) => k.replace(/[A-Z]/g, (x) => '-' + x.toLowerCase())).join(', ') || 'transform')} · exact</div></div></div>`))
  }
  ;(m?.moments || []).forEach((mo, k) => out.push(momentPiece(t, mo, k)))
  // scroll: drawn from measured samples only
  const s = [...(m?.scrub || [])].filter((x) => x.samples?.length > 2).sort((a, b) => (b.horizontal ? 1 : 0) - (a.horizontal ? 1 : 0) || (b.score || 0) - (a.score || 0))[0], pin = (m?.pins || []).find((p) => p.samples?.length > 2)
  if (s || pin) out.push(scrollPiece(t, s, pin))
  for (const [i, l] of (m?.loops || []).filter((x) => !x.ambient).slice(0, 1).entries()) if (l.dom === 'tx') out.push(loopPiece(t, l, i))
  return out
}

/** a measured move: the source clip and a rebuild on the same clock, with the samples against the fitted curve */
/** when a moment's rebuild starts in its loop, and how long the loop is: the clip cut for it at build time uses the same numbers */
export function momentTiming(mo) {
  const n = Math.min(4, Math.max(1, mo.members || 1)), st = mo.stagger || 0
  // the rebuild starts when the move starts in the clip (a move in the first 400ms of the recording gets a shorter lead)
  const lead = mo.clipAt != null ? Math.max(0, Math.min(400, Math.round(mo.clipAt * 1000))) : 400
  return { n, st, lead, cycle: Math.max(2600, lead + (n - 1) * st + mo.duration + 1400) }
}

function momentPiece(t, mo, k) {
  const ref = t.refs.find((r) => host(r.ref) === t.motion.from) || t.refs[0]
  // each moment has its own short clip (capture/<ref>/moment-N.webm), so no two players decode one file
  const video = ref?.slug && mo.clip ? `capture/${ref.slug}/${mo.clip}` : null
  const pr = mo.props || {}
  const from = { opacity: pr.o ? pr.o[0] : 1, transform: `translate(${pr.tx ? Math.round(pr.tx[0] - pr.tx[1]) : 0}px, ${pr.ty ? Math.round(pr.ty[0] - pr.ty[1]) : 0}px) scale(${pr.s ? +pr.s[0].toFixed(3) : 1})`, filter: pr.blur ? `blur(${pr.blur[0]}px)` : 'blur(0px)' }
  const to = { opacity: 1, transform: 'translate(0px, 0px) scale(1)', filter: 'blur(0px)' }
  if (!pr.o && !pr.tx && !pr.ty && !pr.s && !pr.blur) from.opacity = 0
  const { n, st, lead, cycle } = momentTiming(mo)
  const scaleIn = pr.s && pr.s[0] < 0.6
  // each card says something different, and each moment starts the lines at a different place
  const lines = [COPY.title, COPY.label, COPY.action, COPY.headline]
  // the source's own element boxes when they were captured: where each moving element sat and how big it was, at one scale,
  // text rows at their measured size and pictures as plain blocks (never the source's words or pixels)
  const boxes = shapesOf(mo.els, video ? 400 : 860, 250)
  const items = boxes ? boxes.map((b, i) => `<div class="bx${b.text ? ' tx' : ''}${b.frame ? ' fr' : ''}${b.child ? ' ch' : ''}" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px${b.text ? `;font-size:${b.fs}px` : ''}" data-anim="${attr({ from, to, d: mo.duration, e: mo.easing.css, delay: lead + Math.min(b.k, n - 1) * st, cycle })}">${b.text ? esc(lines[(i + k) % lines.length]) : !b.frame && b.h >= 60 && b.w >= 60 ? figure(b) : ''}</div>`).join('')
    : Array.from({ length: n }, (_, i) => `<div class="card${scaleIn ? ' big' : ''}" data-anim="${attr({ from, to, d: mo.duration, e: mo.easing.css, delay: lead + i * st, cycle })}"><div class="m"></div><b class="lbl">${esc(lines[(i + k) % lines.length])}</b></div>`).join('')
  const clip = video ? `<div class="src"><video muted playsinline preload="none" data-src="${video}" poster="${video.replace(/\.webm$/, '.jpg')}" data-clip="${attr({ at: 0, cycle })}"></video><span class="tag">source · ${esc(host(ref.ref))}</span><div class="missing" hidden>clip failed to play</div></div>` : ''
  const ms = mo.duration
  return tpl(`moment-${k + 1}`, `Motion · moment ${k + 1}, ${mo.what}, ${ms}ms`, 960, 5, `<style>${BASE}
  ${MOTION_CSS}
  .stage { height: 300px; display: grid; grid-template-columns: ${video ? '1fr 1fr' : '1fr'}; }
  .stage.solo { grid-template-columns: 1fr; }
  .stage.solo .src { display: none; }
  .src { position: relative; background: #000; overflow: hidden; }
  .src video { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
  .tag { position: absolute; left: 12px; top: 12px; z-index: 1; font: 500 11px/1 var(--taste-sans); color: #fff; background: rgba(0,0,0,.6); padding: 5px 8px; border-radius: 6px; }
  .re { position: relative; display: flex; align-items: center; justify-content: center; gap: 14px; padding: 0 28px; overflow: hidden; }
  .re .tag { background: var(--taste-ink); color: var(--taste-ground); }
  .card { width: ${n > 1 ? Math.floor((video ? 380 : 760) / n) - 14 : 220}px; background: var(--taste-surface, var(--taste-ground)); border-radius: var(--taste-radius-card, var(--taste-radius, 10px)); box-shadow: var(--taste-shadow, 0 0 0 1px var(--taste-line)); padding: 12px; display: grid; gap: 10px; will-change: transform, opacity; box-sizing: border-box; }
  .card.big { width: 250px; }
  .re .set { position: relative; width: ${boxes ? boxes.W : 0}px; height: ${boxes ? boxes.H : 0}px; }
  .bx { position: absolute; box-sizing: border-box; overflow: hidden; border-radius: var(--taste-radius-card, var(--taste-radius, 8px)); background: color-mix(in oklab, var(--taste-ink) 12%, var(--taste-surface, var(--taste-ground))); will-change: transform, opacity; }
  .bx i { position: absolute; left: 14%; top: 50%; translate: 0 -50%; border-radius: 50%; background: var(--taste-accent, var(--taste-ink)); }
  .bx i + i { left: auto; right: 12%; border-radius: var(--taste-radius-card, 6px); background: var(--taste-ink); opacity: .35; }
  .bx.fr { background: none; box-shadow: inset 0 0 0 1px var(--taste-line, rgba(127,127,127,.25)); }
  .bx.ch:nth-child(3n+2) { background: var(--taste-accent, var(--taste-surface-2, var(--taste-band))); }
  .bx.tx { background: none; border-radius: 0; color: var(--taste-ink); font-family: var(--taste-display, var(--taste-sans)); line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; }
  .card .m { height: ${n > 1 ? 70 : 110}px; border-radius: calc(var(--taste-radius-card, 10px) * .6); background: var(--taste-surface-2, var(--taste-surface, color-mix(in oklab, var(--taste-ink) 22%, var(--taste-ground)))); }
  ${n > 2 ? '.card:nth-child(3n+2) .m { background: var(--taste-accent, var(--taste-band)); }' : ''}
  .card b { font-weight: 500; font-size: 14px; line-height: 1.3; color: var(--taste-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .missing { position: absolute; inset: 0; display: grid; place-items: center; font: 12px system-ui; color: #aaa; background: #111; }
  .missing[hidden] { display: none; }
  .foot { grid-template-columns: auto 1fr auto; }
  .lg { display: grid; gap: 4px; font: 11px/14px var(--taste-sans); color: var(--taste-ink-soft, var(--taste-ink)); }
  .lg i { display: inline-block; width: 14px; height: 2px; vertical-align: middle; margin-right: 6px; background: var(--taste-ink); }
  .lg i { opacity: .35; }
  .lg i.d { height: 5px; width: 5px; border-radius: 50%; background: var(--taste-ink); opacity: 1; margin: 0 10px 0 4px; }
  .ease { max-width: 560px; }
</style>
<div class="stage"><button class="pause" type="button">Pause</button><button class="replay" type="button">Replay</button>${clip}<div class="re"><span class="tag">rebuilt · --taste-moment-${k + 1}</span>${boxes ? `<div class="set">${items}</div>` : items}</div></div>
<div class="foot">${plot(mo.easing.samples, mo.easing.css, 180, 96)}<div>${nums([[ms + 'ms', 'duration'], pr.s && [`${+pr.s[0].toFixed(2)} → 1`, 'scale'], pr.tx && [Math.round(Math.abs(pr.tx[1] - pr.tx[0])) + 'px', 'travel'], pr.ty && [Math.round(Math.abs(pr.ty[1] - pr.ty[0])) + 'px', 'rise'], n > 1 && st && [st + 'ms', 'stagger']])}<div class="ease">${esc(easeShort(mo.easing.css))} · ${mo.exact ? 'exact' : `fitted, rmse ${mo.easing.rmse}`}</div></div><div class="lg">${mo.exact ? '<span><i></i>exact curve, read from CSS</span>' : '<span><i class="d"></i>measured</span><span><i></i>fitted curve</span>'}</div></div>`)
}

/** a drawn picture for a block: an accent dot, and a second shape when the block is wide enough */
const figure = (b) => { const d = Math.round(Math.min(b.w, b.h) * 0.46), e = Math.round(Math.min(b.w, b.h) * 0.3); return `<i style="width:${d}px;height:${d}px"></i>${b.w > b.h * 1.4 ? `<i style="width:${e}px;height:${e}px"></i>` : ''}` }

/**
 * a moment's captured element boxes at one scale: what was on screen (clipped to the 1440px viewport), biggest first, a
 * container's children drawn from their measured spans, text rows at their measured size. null when nothing was captured.
 */
export function shapesOf(els, w, h) {
  const clip = (e) => { const x0 = Math.max(0, e.x), x1 = Math.min(1440, e.x + e.w); return x1 - x0 > 4 ? { ...e, x: x0, w: x1 - x0, cx: (e.cx || []).map(([l, cw]) => [Math.max(l, 0), Math.min(l + cw, 1440) - Math.max(l, 0)]).filter(([, cw]) => cw > 4) } : null }
  const seen = new Set()
  const list = (els || []).filter((e) => e.w > 4 && e.h > 4 && e.x != null && e.y != null).map(clip).filter(Boolean)
    .filter((e) => { const k = [e.x, e.y, e.w, e.h].map(Math.round).join(); return seen.has(k) ? false : seen.add(k) })
    .sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 8)
  if (!list.length) return null
  const x0 = Math.min(...list.map((e) => e.x)), y0 = Math.min(...list.map((e) => e.y))
  const W0 = Math.max(...list.map((e) => e.x + e.w)) - x0, H0 = Math.max(...list.map((e) => e.y + e.h)) - y0
  const s = Math.min(1, w / W0, h / H0)
  const r = (v) => Math.round(v * s)
  const out = []
  for (const [k, e] of list.entries()) {
    const text = !!(e.text && !e.img && e.h < 160 && /^(h\d|p|a|span|li|b|strong|em|button|label|div)$/.test(e.tag || ''))
    const kids = !text && e.cx?.length >= 2 ? e.cx : null
    // a text row is at least one whole line tall at its drawn size (the 9px floor can outgrow a scaled box and cut descenders)
    const fs = Math.max(9, Math.round((e.fs || 16) * s))
    out.push({ x: r(e.x - x0), y: r(e.y - y0), w: Math.max(6, r(e.w)), h: Math.max(6, r(e.h), text ? Math.ceil(fs * 1.4) : 0), text, fs, frame: !!kids, k })
    if (kids) for (const [l, cw] of kids.slice(0, 12)) out.push({ x: r(l - x0), y: r(e.y - y0), w: Math.max(4, r(cw)), h: Math.max(6, r(e.h)), text: false, fs: 0, child: true, k })
  }
  out.W = r(W0); out.H = r(H0)
  return out
}

/** linear interpolation through measured [x, y] samples */
const through = (pts, x) => {
  if (!pts?.length) return 0
  if (x <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1) }
  return pts.at(-1)[1]
}

function scrollPiece(t, s, pin) {
  // a mini page scrolls on its own; whatever follows the scroll is driven by the measured samples, never a made-up curve
  const VH = 300, cycle = 7000, N = 60, W = 560, K = W / 1440
  const prog = (u) => (u < 0.5 ? easeIO(u * 2) : easeIO((1 - u) * 2))
  const horiz = s?.horizontal
  const samples = (s?.samples?.length ? s.samples : pin?.samples) || []
  const ref = t.refs.find((r) => host(r.ref) === t.motion.scrollFrom) || t.refs[0]
  const pages = ref?.shots?.pages || [], tg = s || pin
  // the source's own page, in screenshot strips, when the moving block sits inside the captured stretch
  const strip = pages.length && ref.slug && tg?.y != null && tg.h > 0 && tg.y + Math.min(tg.h, 900) < pages.length * 1800
  const what = horiz ? 'track x' : s ? chName(s.ch) : 'pinned top'
  const label = horiz ? `Motion · scroll, horizontal track, ${s.track}px sideways while pinned for ${s.pinSpan}px` : s ? `Motion · scroll, ${scrubText(s).split(' (')[0]}` : `Motion · scroll, a scene pins for ${pin.span}px${pin.sticky ? ', position: sticky' : ''}`
  // a mini page in the taste's own tokens: a display row, a surface card, a figure, each Copy line once
  const D = typeRole(t, 'display') || typeRole(t, 'heading')
  const top = `<p class="dr" style="${fontCss(t, D, D ? Math.min(1, 30 / D.size) : 1)}">${esc(COPY.headline)}</p><div class="sc"><b>${esc(COPY.title)}</b><p>${esc(COPY.sentence)}</p></div>`
  const rest = `<div class="fig"><i></i><i></i><i></i></div><div class="sc"><b>${esc(COPY.label)}</b><p>${esc(COPY.action)}</p></div><div class="fig lo"></div>`
  const foot = `<div class="foot">${measured(samples, what)}<div>${nums(horiz ? [[s.track + 'px', 'track'], [s.pinSpan + 'px', 'pinned for'], [Math.abs(s.rate) + '×', 'rate']] : s ? [s.syTo != null ? [s.syTo - s.syFrom + 'px', 'scroll range'] : [/view/i.test(s.timeline || '') ? 'view' : 'scroll', 'CSS timeline'], [`${s.from} → ${s.to}`, chName(s.ch)]] : [[pin.span + 'px', 'pinned for'], [(pin.h || '?') + 'px', 'scene']])}<div class="ease">${samples.length} measured samples${s?.css ? ', from the CSS timeline easing' : ''}${strip ? ', on the source page' : ''}</div></div></div>`
  const css = `${BASE}
  ${MOTION_CSS}
  .stage { height: ${VH}px; }
  .page { position: absolute; left: 0; right: 0; top: 0; }
  .stage { -webkit-mask-image: linear-gradient(transparent, #000 12%, #000 88%, transparent); mask-image: linear-gradient(transparent, #000 12%, #000 88%, transparent); }
  .dr { margin: 0 0 16px; color: var(--taste-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.25 !important; padding-bottom: .06em; }
  .sc { margin: 0 0 16px; padding: 16px 18px; background: var(--taste-surface, var(--taste-ground)); border-radius: var(--taste-radius-card, 10px); box-shadow: var(--taste-shadow, 0 0 0 1px var(--taste-line, rgba(127,127,127,.2))); }
  .sc b { display: block; font-weight: 500; font-size: 15px; line-height: 1.3; color: var(--taste-ink); }
  .sc p { margin: 6px 0 0; font-size: 13px; line-height: 1.45; color: var(--taste-ink-soft, var(--taste-ink)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fig { position: relative; height: 130px; margin: 0 0 16px; border-radius: var(--taste-radius-card, 10px); background: var(--taste-surface-2, color-mix(in oklab, var(--taste-ink) 10%, var(--taste-ground))); overflow: hidden; }
  .fig i { position: absolute; bottom: 0; width: 22%; border-radius: var(--taste-radius-card, 10px) var(--taste-radius-card, 10px) 0 0; background: var(--taste-accent, var(--taste-ink)); opacity: .85; }
  .fig i:nth-child(1) { left: 12%; height: 45%; } .fig i:nth-child(2) { left: 39%; height: 70%; opacity: .55; } .fig i:nth-child(3) { left: 66%; height: 30%; opacity: .35; }
  .fig.lo { height: 90px; }
  .sw { position: relative; }
  .cap.on { position: absolute; left: 10px; top: 8px; z-index: 3; background: var(--taste-ground); padding: 3px 7px; border-radius: 5px; }`
  if (strip) {
    // pages are 1800px tall slices of the source, drawn at 560/1440; the block that moves is a crop of the same picture
    // a CSS timeline has no measured scroll range: it runs while its block crosses the screen
    const from = s?.syFrom ?? Math.max(0, (s?.y ?? 0) - 900), to = s?.syTo ?? (s?.y ?? 0) + (s?.h ?? 0)
    const span = s ? [from, Math.min(to, from + 1600)] : [Math.max(0, pin.at - pin.span * 0.3), pin.at + Math.min(pin.span * 1.3, 1600)]
    const shown = pages.map((p, i) => [p, i]).filter(([, i]) => (i + 1) * 1800 > span[0] && i * 1800 < span[1] + 900)
    // a track is cropped at its last whole card on screen, and repeats with its own gap, so no card is cut at a seam
    const kids = horiz && tg.cx?.length > 1 ? tg.cx.filter(([l, w]) => l >= (tg.x || 0) - 1 && l + w <= 1441) : null
    const x0 = kids?.length ? kids[0][0] : tg.x || 0, w0 = kids?.length ? kids.at(-1)[0] + kids.at(-1)[1] - x0 : Math.min(tg.w || 1440, 1440 - x0), h0 = Math.min(tg.h, horiz ? tg.h : 900)
    const gap0 = kids?.length > 1 ? Math.max(0, kids[1][0] - kids[0][0] - kids[0][1]) : 0
    const n = Math.floor(tg.y / 1800), src = `capture/${ref.slug}/${pages[n]}`
    const crop = (dx = 0) => `<div class="crop" style="left:${((x0 + dx) * K).toFixed(1)}px;top:${(tg.y * K).toFixed(1)}px;width:${(w0 * K).toFixed(1)}px;height:${(h0 * K).toFixed(1)}px;background:url(${src}) ${(-x0 * K).toFixed(1)}px ${(-(tg.y - n * 1800) * K).toFixed(1)}px / ${W}px auto no-repeat"></div>`
    const content = [], target = []
    for (let i = 0; i <= N; i++) {
      const u = i / N, sy = span[0] + prog(u) * (span[1] - span[0])
      content.push({ transform: `translateY(${(-sy * K).toFixed(1)}px)`, offset: u })
      if (horiz || s) {
        const v = through(samples, (sy - s.syFrom) / (s.syTo - s.syFrom || 1))
        const d = (s.to - s.from) * v
        const kf = horiz ? { transform: `translate(${(-Math.abs(d) * K * Math.sign(s.from - s.to || 1)).toFixed(1)}px, ${((Math.min(Math.max(sy, s.syFrom), s.syTo) - s.syFrom) * K).toFixed(1)}px)` }
          : s.ch === 'tx' ? { transform: `translateX(${(d * K).toFixed(1)}px)` } : s.ch === 'ty' ? { transform: `translateY(${(d * K).toFixed(1)}px)` }
          : s.ch === 's' ? { transform: `scale(${(s.from + d).toFixed(3)})` } : s.ch === 'o' ? { opacity: +(s.from + d).toFixed(3) } : { transform: `rotate(${(s.from + d).toFixed(1)}deg)` }
        target.push({ ...kf, offset: u })
      } else target.push({ transform: `translateY(${((Math.min(Math.max(sy, pin.at), pin.at + pin.span) - pin.at) * K).toFixed(1)}px)`, offset: u })
    }
    const g = parse(tg.bg || ref.ground || '#fff') || [255, 255, 255]
    const imgs = shown.map(([p, i]) => `<img class="pg" alt="" src="capture/${ref.slug}/${p}" style="top:${(i * 1800 * K).toFixed(1)}px">`).join('')
    // the slides that were on screen are the picture; the ones past the edge were never seen, so they are plain blocks at their
    // measured spans (never a copy of the first slides again)
    const later = horiz ? (tg.cx || []).filter(([l]) => l >= x0 + w0 - 1).slice(0, 12) : []
    const ghosts = later.length ? later.map(([l, w]) => `<div class="crop ghost" style="left:${(l * K).toFixed(1)}px;top:${(tg.y * K).toFixed(1)}px;width:${(w * K).toFixed(1)}px;height:${(h0 * K).toFixed(1)}px"></div>`).join('')
      : horiz ? [1, 2].map((i) => `<div class="crop ghost" style="left:${((x0 + i * (w0 + gap0)) * K).toFixed(1)}px;top:${(tg.y * K).toFixed(1)}px;width:${(w0 * K).toFixed(1)}px;height:${(h0 * K).toFixed(1)}px"></div>`).join('') : ''
    const crops = crop() + ghosts
    void gap0
    return tpl('scroll', label, W, 5, `<style>${css}
  .pg { position: absolute; left: 0; width: ${W}px; display: block; }
  .fb { position: absolute; left: 0; right: 0; top: ${(span[0] * K).toFixed(1)}px; padding: 24px 28px; display: none; }
  .gone .fb { display: block; }
  .patch { position: absolute; background: rgb(${g.slice(0, 3).map(Math.round).join(' ')}); }
  .mv { position: absolute; left: 0; top: 0; width: ${W}px; z-index: 2; }
  .crop { position: absolute; }
  .ghost { background: rgb(${g.slice(0, 3).map(Math.round).join(' ')}); background-image: repeating-linear-gradient(135deg, rgba(127, 127, 127, .14) 0 1px, transparent 1px 9px); box-shadow: inset 0 0 0 1px rgba(127, 127, 127, .35); }
  .gone .pg, .gone .patch { display: none; }
  .gone .crop { background: var(--taste-surface, var(--taste-ground)) !important; border-radius: var(--taste-radius-card, 10px); box-shadow: var(--taste-shadow, 0 0 0 1px var(--taste-line)); }
</style>
<div class="sw"><span class="cap on">${esc(host(ref.ref))}, scrolled</span><div class="stage" data-shots><button class="pause" type="button">Pause</button><button class="replay" type="button">Replay</button><div class="page" data-anim="${attr({ kf: content, cycle })}">
  <div class="fb">${top}${rest}</div>${imgs}
  <div class="patch" data-cover style="left:${(x0 * K).toFixed(1)}px;top:${(tg.y * K).toFixed(1)}px;width:${(w0 * K).toFixed(1)}px;height:${(h0 * K).toFixed(1)}px"></div>
  <div class="mv" data-anim="${attr({ kf: target, cycle })}">${crops}</div>
</div></div></div>
${foot}`)
  }
  // no picture of the source here: the same scroll, drawn with the taste's own lines and tokens
  const content = [], target = []
  let body, maxS = 250
  if (horiz) {
    maxS = 60
    const slide = 7 * 194 - 504
    for (let i = 0; i <= N; i++) {
      const u = i / N, pg = prog(u)
      content.push({ transform: `translateY(${(-Math.min(1, pg * 4) * maxS).toFixed(1)}px)`, offset: u })
      const p = Math.max(0, Math.min(1, (pg - 0.25) / 0.75))
      target.push({ transform: `translateX(${(-through(samples, p) * slide).toFixed(1)}px)`, offset: u })
    }
    const cards = Array.from({ length: 7 }, (_, i) => `<div class="hc"><div class="m"${i % 3 === 1 ? ' style="background:var(--taste-accent, var(--taste-band))"' : ''}></div>${i < 4 ? `<b>${esc([COPY.title, COPY.action, COPY.label, COPY.headline][i])}</b>` : ''}</div>`).join('')
    body = `<div class="pinned"><span class="cap pl">pinned section, vertical scroll drives the track</span><div class="track" data-anim="${attr({ kf: target, cycle })}">${cards}</div></div>`
  } else if (s) {
    for (let i = 0; i <= N; i++) {
      const u = i / N, y = prog(u) * maxS
      content.push({ transform: `translateY(${(-y).toFixed(1)}px)`, offset: u })
      const v = through(samples, y / maxS)
      const sign = Math.sign(s.to - s.from) || 1
      const kf = s.ch === 'tx' ? { transform: `translateX(${(v * 90 * sign).toFixed(1)}px)` } : s.ch === 'ty' ? { transform: `translateY(${(v * 90 * sign).toFixed(1)}px)` } : s.ch === 's' ? { transform: `scale(${(s.from + (s.to - s.from) * v).toFixed(3)})` } : s.ch === 'o' ? { opacity: +(s.from + (s.to - s.from) * v).toFixed(3) } : { transform: `rotate(${(s.from + (s.to - s.from) * v).toFixed(1)}deg)` }
      target.push({ ...kf, offset: u })
    }
    body = `<div class="blk" data-anim="${attr({ kf: target, cycle })}"><i></i><i></i><i></i></div>`
  } else {
    for (let i = 0; i <= N; i++) {
      const u = i / N, y = prog(u) * maxS
      content.push({ transform: `translateY(${(-y).toFixed(1)}px)`, offset: u })
      // measured: how far the scene's top moved against scroll (the window runs 30% past each end of the pin, where it moves 1:1)
      const moved = through(samples, y / maxS) * maxS * (0.6 / 1.6)
      target.push({ transform: `translateY(${(y - moved).toFixed(1)}px)`, offset: u })
    }
    body = `<div class="blk pin" data-anim="${attr({ kf: target, cycle })}"><i></i><i></i><i></i></div>`
  }
  return tpl('scroll', label, W, 5, `<style>${css}
  .page { padding: 24px 28px; }
  .blk { height: 120px; margin: 4px 0 16px; border-radius: var(--taste-radius-card, 10px); overflow: hidden; position: relative; z-index: 1; }
  .blk { background: var(--taste-surface-2, var(--taste-surface, color-mix(in oklab, var(--taste-ink) 8%, var(--taste-ground)))); box-shadow: var(--taste-shadow, none); }
  .blk i { position: absolute; bottom: 0; width: 18%; border-radius: var(--taste-radius-card, 10px) var(--taste-radius-card, 10px) 0 0; background: var(--taste-ink); opacity: .14; }
  .blk i:nth-child(1) { left: 14%; height: 50%; } .blk i:nth-child(2) { left: 41%; height: 78%; background: var(--taste-accent, var(--taste-ink)); opacity: .8; } .blk i:nth-child(3) { left: 68%; height: 34%; }
  .pinned { position: relative; height: 206px; margin: 4px -28px 16px; overflow: hidden; background: var(--taste-surface-2, var(--taste-surface, color-mix(in oklab, var(--taste-ink) 8%, var(--taste-ground)))); }
  .pl { position: absolute; left: 28px; top: 12px; }
  .track { position: absolute; left: 28px; top: 38px; display: flex; gap: 14px; width: max-content; }
  .hc { flex: none; width: 180px; box-sizing: border-box; background: var(--taste-surface, var(--taste-ground)); border-radius: var(--taste-radius-card, 10px); padding: 10px; display: grid; gap: 8px; box-shadow: var(--taste-shadow, 0 0 0 1px var(--taste-line)); }
  .hc .m { height: 104px; border-radius: calc(var(--taste-radius-card, 10px) * .6); background: var(--taste-surface-2, var(--taste-ground)); box-shadow: inset 0 0 0 1px var(--taste-line, rgba(127,127,127,.2)); }
  .hc b { font-weight: 500; font-size: 13px; color: var(--taste-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
<div class="stage"><button class="pause" type="button">Pause</button><button class="replay" type="button">Replay</button><div class="page" data-anim="${attr({ kf: content, cycle })}">
  ${top}
  ${body}
  ${rest}
</div></div>
${foot}`)
}

/** measured samples only: a polyline through the points, scaled to their own range */
function measured(samples, what, w = 150, h = 84) {
  const pts = samples || []
  const ys = pts.map((p) => p[1]), lo = Math.min(0, ...ys), hi = Math.max(1, ...ys)
  const X = (x) => 8 + Math.max(0, Math.min(1, x)) * (w - 16), Y = (y) => h - 16 - ((y - lo) / (hi - lo || 1)) * (h - 28)
  const d = pts.map(([x, y], i) => (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1)).join('')
  const dots = pts.map(([x, y]) => `<circle cx="${X(x).toFixed(1)}" cy="${Y(y).toFixed(1)}" r="1.6"/>`).join('')
  return `<svg class="plot" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path class="ax" d="M8 ${Y(0)}H${w - 8}M8 ${Y(1)}H${w - 8}"/><path class="cv" d="${d}"/><g class="dots">${dots}</g><text x="8" y="${h - 3}" font-size="9" fill="currentColor" opacity=".6">scroll → ${esc(what)}</text></svg>`
}

const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)

function loopPiece(t, l, i) {
  const dur = Math.max(4000, Math.min(60000, l.duration))
  // the marquee runs the taste's own Copy lines
  const words = [COPY.title, COPY.label, COPY.action, COPY.headline]
  const row = words.map((w) => `<span class="w">${esc(w)}</span>`).join('')
  return tpl(`loop-${i + 1}`, `Motion · loop, ${l.name || 'marquee'}, ${Math.round(l.duration / 100) / 10}s`, 560, 5, `<style>${BASE}
  ${MOTION_CSS}
  .stage { height: 140px; display: flex; align-items: center; }
  .track { display: flex; width: max-content; }
  .w { ${fontCss(t, typeRole(t, 'heading') || typeRole(t, 'body'))} padding: 0 22px; color: var(--taste-ink); opacity: .85; white-space: nowrap; }
</style>
<div class="stage"><button class="pause" type="button">Pause</button><button class="replay" type="button">Replay</button><div class="track" data-anim="${attr({ kf: [{ transform: 'translateX(0)', offset: 0 }, { transform: `translateX(${l.props?.tx?.[1] ?? -50}%)`, offset: 1 }], cycle: dur, easing: l.easing })}">${row}${row}</div></div>
<div class="foot">${plot(null, l.easing)}<div>${nums([[Math.round(l.duration / 100) / 10 + 's', 'per loop'], [l.easing, 'easing']])}<div class="ease">infinite · exact</div></div></div>`)
}

/** the filled control that stands out most from the ground */
export function primaryOf(t) {
  const G = parse(role(t, 'ground')?.hex || '#fff')
  const score = (x) => { const b = parse(x.style.bg); return b && (b[3] ?? 1) >= 0.5 ? contrast(over(b, G), G) : 0 }
  return t.controls.filter((x) => x.kind === 'filled').sort((a, b) => score(b) - score(a))[0]
}

/** the captured primary and ghost controls, rebuilt from computed style */
export function primaryBtn(t) {
  const f = primaryOf(t), g = t.controls.find((x) => x.kind === 'outlined') || t.controls.find((x) => x.kind === 'filled' && x !== f) || t.controls.find((x) => x.kind === 'link')
  const css = (x, cls) => {
    if (!x) return `.${cls} { font: 500 14px/1 var(--taste-sans); padding: 11px 16px; border-radius: var(--taste-radius, 8px); border: 1px solid ${cls === 'b1' ? 'transparent' : 'var(--taste-line, rgba(127,127,127,.3))'}; background: ${cls === 'b1' ? 'var(--taste-ink)' : 'transparent'}; color: ${cls === 'b1' ? 'var(--taste-ground)' : 'var(--taste-ink)'}; }`
    const s = x.style
    return `.${cls} { font: ${s.weight} ${s.size}/1.15 var(--taste-sans); letter-spacing: ${s.ls === 'normal' ? '0' : s.ls}; text-transform: ${s.tt}; color: ${asVar(t, s.color)}; background: ${asVar(t, s.bg)}; ${s.bgImage && s.bgImage !== 'none' && !/url\(/.test(s.bgImage) ? `background-image: ${s.bgImage};` : ''} border: ${/^0px/.test(s.border) ? '0' : s.border}; border-radius: ${x.kind === 'link' ? s.radius : 'var(--taste-radius, ' + s.radius + ')'}; padding: ${s.pad}; box-shadow: ${s.shadow}; text-decoration: ${s.deco === 'underline' ? 'underline' : 'none'}; }`
  }
  const base = `.b1, .b2 { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; white-space: nowrap; transition: background-color var(--taste-hover, 150ms ease), color var(--taste-hover, 150ms ease), box-shadow var(--taste-hover, 150ms ease), transform 120ms cubic-bezier(.2,.8,.2,1); }
  .b1:focus-visible, .b2:focus-visible { outline: 2px solid var(--taste-ink); outline-offset: 2px; }`
  return {
    css: `${base}\n  ${css(f, 'b1')}\n  ${css(g, 'b2')}`,
    html: (label, extra = '') => `<button class="b1" type="button" ${extra}>${esc(label)}</button>`,
    ghost: (label) => `<button class="b2" type="button">${esc(label)}</button>`,
  }
}

function controls(t) {
  if (!t.controls.length) return null
  const cls = (x, i) => `c${i}`
  // each kind says its own action: the main one, then the quieter ones
  const acts = copyList('actions')
  const filled = t.controls.filter((x) => x.kind === 'filled')
  const text = (x) => fit(x.kind === 'filled' ? (filled.indexOf(x) > 0 ? acts[0] || COPY.label : COPY.action) : x.kind === 'outlined' ? acts[0] || COPY.label : (acts.at(-1) || COPY.label) + (x.nav ? '' : ' ›'), 16)
  // controls can come from a ref with the other ground (black link hover from a white page): text that would vanish on this
  // ground takes the ink instead, and a hover that would vanish takes the colour furthest from the ground, so the change still shows
  const G = parse(t.palette.find((c) => c.role === 'ground')?.css || '#fff'), gL = G ? light(G) : 1
  const faint = (v) => { const c = parse(v); return c && (c[3] ?? 1) > 0.2 && Math.abs(light(c) - gL) < 0.35 }
  const css = t.controls.map((x, i) => {
    const s = x.style
    const clear = !parse(s.bg) || (parse(s.bg)[3] ?? 1) < 0.2
    const rest = clear && faint(s.color) ? 'var(--taste-ink)' : asVar(t, s.color)
    const hoverText = (v) => (clear && faint(v) ? (rest === 'var(--taste-ink)' ? (gL < 0.5 ? 'var(--taste-band, var(--taste-ink))' : 'var(--taste-accent, var(--taste-ink))') : 'var(--taste-ink)') : asVar(t, v))
    const prop = (k) => (k === 'borderTopColor' ? 'border-color' : k.replace(/[A-Z]/g, (y) => '-' + y.toLowerCase()))
    let hov = Object.entries(x.hover).filter(([k]) => k !== 'transform').map(([k, v]) => `${prop(k)}: ${k === 'color' ? hoverText(v) : /color/i.test(k) ? asVar(t, v) : v};`).join(' ')
    // a hover that changes nothing on this ground still has to show: the fill steps toward the ink
    const same = (k, v) => !v || asVar(t, v) === asVar(t, s[k === 'backgroundColor' ? 'bg' : 'color'])
    // (a dark fill steps toward the ground, a light one toward the ink), and press goes one step further
    const B = parse(s.bg), toward = B && !clear && light(B) < 0.5 ? 'var(--taste-ground)' : 'var(--taste-ink)'
    let deeper = ''
    if (!hov || Object.entries(x.hover).filter(([k]) => /^(color|backgroundColor)$/.test(k)).every(([k, v]) => same(k, v))) {
      const from = clear ? 'var(--taste-line, transparent)' : asVar(t, s.bg)
      hov += ` background: color-mix(in oklab, ${from} 84%, ${toward});`
      deeper = ` background: color-mix(in oklab, ${from} 72%, ${toward});`
    }
    const pr = x.press.transform && x.press.transform !== 'none' ? `transform: ${x.press.transform};` : x.press.scale && x.press.scale !== 'none' ? `scale: ${x.press.scale};` : ''
    return `.${cls(x, i)} { font: ${s.weight} ${s.size}/1.15 var(--taste-sans); letter-spacing: ${s.ls === 'normal' ? '0' : s.ls}; text-transform: ${s.tt}; color: ${rest}; background: ${asVar(t, s.bg)}; ${s.bgImage && s.bgImage !== 'none' && !/url\(/.test(s.bgImage) ? `background-image: ${s.bgImage};` : ''} border: ${/^0px/.test(s.border) ? '0' : s.border}; border-radius: ${x.kind === 'link' ? s.radius : 'var(--taste-radius, ' + s.radius + ')'}; padding: ${x.kind === 'link' ? '2px 0' : s.pad}; box-shadow: ${s.shadow}; text-decoration: ${s.deco}; ${transitionOf(x.transition)} }
  .${cls(x, i)}:hover, .${cls(x, i)}.is-hover { ${hov} }
  .${cls(x, i)}:active, .${cls(x, i)}.is-press { ${hov}${deeper} ${pr || (deeper ? 'scale: 0.98;' : '')} }`
  }).join('\n  ')
  const role = (r) => parse(t.palette.find((c) => c.role === r)?.css || '')
  const darkGround = role('ground') && light(role('ground')) < 0.5
  const darkBand = role('band') && light(role('band')) < 0.5 ? 'var(--taste-band)' : '#111'
  const onDark = (x) => { if (darkGround) return false; const bg = parse(x.style.bg); const c = parse(x.style.color); return bg && (bg[3] ?? 1) < 0.2 && c && light(c) > 0.7 }
  // every cell fits its control: the widest one at its own size and padding sets the column
  const wide = Math.max(...t.controls.map((x) => { const pad = String(x.style.pad).split(' ').map(parseFloat); return text(x).length * parseFloat(x.style.size || 14) * 0.6 + (x.kind === 'link' ? 0 : (pad[1] || 0) + (pad[3] || 0)) + 8 }))
  const cell = Math.ceil(Math.max(96, wide)), W = Math.min(1200, Math.max(640, 52 + 84 + 4 * 14 + 4 * cell))
  const rows = t.controls.map((x, i) => `<div class="r${onDark(x) ? ' dk' : ''}"><span class="cap">${x.kind}${x.nav ? ', nav' : ''}</span>${['', 'is-hover', 'is-press', 'is-focus'].map((st) => `<div><button type="button" class="${cls(x, i)} ${st}">${esc(text(x))}</button></div>`).join('')}</div>`).join('')
  return tpl('controls', `Button · ${K.buttonWords(t)}, every state`, W, 3, `<style>${BASE}
  .g { padding: 26px 26px 22px; display: grid; gap: 0; }
  .r, .hd { display: grid; grid-template-columns: 84px repeat(4, ${cell}px); align-items: center; gap: 14px; padding: 12px 0; border-top: 1px solid var(--taste-line, rgba(127,127,127,.2)); }
  .hd { border-top: 0; padding-top: 0; }
  .r.dk { background: ${darkBand}; margin: 0 -26px; padding: 12px 26px; }
  .r.dk .cap { color: rgba(255,255,255,.6); }
  button { cursor: pointer; white-space: nowrap; display: inline-flex; align-items: center; justify-content: center; width: max-content; }
  button:focus-visible, .is-focus { outline: 2px solid var(--taste-accent, var(--taste-ink)); outline-offset: 2px; }
  ${css}
</style>
<div class="g"><div class="hd"><span></span><span class="cap">rest</span><span class="cap">hover</span><span class="cap">press</span><span class="cap">focus</span></div>${rows}</div>`)
}

/** a captured transition, written as one item per property (property duration easing), instant ones left out */
export function transitionOf(tr) {
  if (!tr) return ''
  if (typeof tr === 'string') return ''
  const P = String(tr.prop).split(/,\s*/), D = String(tr.dur).split(/,\s*/), E = String(tr.ease).split(/,(?![^(]*\))\s*/)
  const items = P.map((p, i) => [p, D[i % D.length], E[i % E.length]]).filter(([, d]) => parseFloat(d) > 0).map((x) => x.join(' '))
  return items.length ? `transition: ${items.join(', ')};` : ''
}

function surfaces(t) {
  const sh = t.shape
  if (!sh) return null
  const btn = primaryBtn(t)
  const r = sh.control === 999 ? 'pill' : sh.control + 'px'
  return tpl('surfaces', `Corners and shadows · ${r} controls, ${sh.card}px cards, ${sh.shadow ? 'a soft shadow' : 'flat'}`, 560, 6, `<style>${BASE}
  ${btn.css}
  .b1, .b2 { border-radius: var(--taste-radius) !important; }
  .g { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; padding: 28px; align-items: start; }
  .card { background: var(--taste-surface, var(--taste-ground)); border-radius: var(--taste-radius-card, var(--taste-radius)); box-shadow: var(--taste-shadow, none); border: ${sh.shadow ? '0' : '1px solid var(--taste-line, rgba(127,127,127,.25))'}; padding: 18px; display: grid; gap: 12px; }
  .card .t { font-weight: 500; font-size: 15px; line-height: 1.3; color: var(--taste-ink); }
  .card .m { height: 72px; border-radius: calc(var(--taste-radius-card, var(--taste-radius)) * .6); background: var(--taste-surface-2, var(--taste-band, rgba(127,127,127,.12))); }
  .field { display: flex; align-items: center; height: 38px; padding: 0 12px; border-radius: var(--taste-radius); border: 1px solid var(--taste-line, rgba(127,127,127,.3)); background: var(--taste-ground); color: var(--taste-ink-soft, var(--taste-ink)); font-size: 14px; }
  .col { display: grid; gap: 12px; justify-items: start; }
  .tag { font-size: 12px; padding: 4px 10px; border-radius: ${sh.pill ? '999px' : 'var(--taste-radius)'}; background: var(--taste-surface-2, rgba(127,127,127,.12)); color: var(--taste-ink); }
</style>
<div class="g">
  <div class="card"><div class="m"></div><div class="t">${esc(COPY.title)}</div><span class="cap">card · ${sh.card}px${sh.shadow ? ' · ' + esc(shadowNote(sh.shadow)) : ' · line only'}</span></div>
  <div class="col">${btn.html(fit(COPY.action, 14))}${btn.ghost(fit(COPY.title, 14))}<div class="field">${esc(fit(COPY.headline, 22))}</div><span class="tag">${esc(COPY.label)}</span><span class="cap">controls · ${r}</span></div>
</div>`)
}

function proofPiece() {
  return tpl('proof', 'Application · proof screen, built from taste.md alone', 960, 4, `<style>
  :host { display: block; background: var(--taste-ground); }
  .f { width: 960px; height: 600px; overflow: hidden; }
  iframe { width: 1440px; height: 900px; border: 0; transform: scale(${(960 / 1440).toFixed(4)}); transform-origin: 0 0; display: block; }
</style>
<div class="f"><iframe src="proof.html" title="Proof screen" loading="eager"></iframe></div>`)
}

function signatureStub(t) {
  return `
<!-- Signature: the moment people remember from the source, rebuilt in real code. Up to 960 wide, data-col="4". -->
<template id="signature" data-name="Signature · ${TODO}" data-w="960" data-col="4">
<style>
  :host { display: block; background: var(--taste-ground); color: var(--taste-ink); font-family: var(--taste-display, var(--taste-sans)); }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
</style>
<div style="padding:64px">${TODO}</div>
</template>
`
}

export function proofStub(dir, md) {
  // a written proof is the agent's; an untouched stub follows the latest tokens
  if (existsSync(join(dir, 'proof.html')) && !/<body data-taste-stub>\s*<\/body>/.test(readFileSync(join(dir, 'proof.html'), 'utf8'))) return
  writeFileSync(join(dir, 'proof.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Proof</title>
${(md.match(/^Load: `(.+)`$/m) || [, ''])[1]}
<!-- One original 1440x900 screen the sources do not have, built from taste.md alone.
     Copy its :root block and font link as is; every colour, face, radius and timing comes from there. -->
<style>
${rootFromMd(md)}
  body { margin: 0; background: var(--taste-ground); color: var(--taste-ink); font-family: var(--taste-sans); }
</style>
</head>
<body data-taste-stub>
</body>
</html>
`)
}

export function ensureDir(d) { mkdirSync(d, { recursive: true }) }
