import { remoteFontName } from './fontname.js'
import { assign, owned, FACETS } from './assign.js'
import { profileOf } from './profile.js'
// capture.json → one ref's taste (palette by role, type, fonts, shape, space, motion), then blend refs by weight.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { parse, hex, dist, chroma, light, contrast, over, oklab, fromOklab } from './color.js'
import { bezier, easingFn, median } from './fit.js'

const FONTS = JSON.parse(readFileSync(new URL('./fonts.json', import.meta.url)))
const SYSTEM = /^(system-ui|-apple-system|blinkmacsystemfont|sf pro( text| display)?|\.sf ns.*|segoe ui|helvetica neue|helvetica|arial|roboto|ui-sans-serif|sans-serif)$/i
const MONO_SYS = /^(ui-monospace|sfmono-regular|sf mono|menlo|monaco|consolas|courier new|courier|monospace)$/i
// the operating system's own UI faces: never on the web, so never measured (a page asking for them renders a fallback)
const OS_FACE = /^(system-ui|-apple-system|blinkmacsystemfont|sf pro( text| display| rounded)?|sf compact.*|\.sf ns.*|segoe ui( variable)?|ui-sans-serif|ui-rounded|sfmono-regular|sf mono|ui-monospace|new york.*|ui-serif)$/i
// named swaps for faces that cannot be measured from the page: the open face nearest in build and tracking
const KNOWN = { 'sf pro': 'Inter', 'sf pro text': 'Inter', 'sf pro display': 'Inter', 'sf pro rounded': 'Nunito', '-apple-system': 'Inter', blinkmacsystemfont: 'Inter', 'system-ui': 'Inter', 'ui-sans-serif': 'Inter', 'segoe ui': 'Inter', 'segoe ui variable': 'Inter', 'sf mono': 'JetBrains Mono', sfmono_regular: 'JetBrains Mono', 'sfmono-regular': 'JetBrains Mono', 'ui-monospace': 'JetBrains Mono', 'new york': 'Newsreader', 'ui-serif': 'Newsreader' }
const r3 = (v) => Math.round(v * 1000) / 1000
// a family that names nothing ("Sans", "font1", "f-a1b2c3"): the font file knows the real name
const ALIAS = /^(sans|serif|mono|font|text|display|body|heading|primary|secondary|custom|f)[-_ ]?[0-9a-f]*$|[0-9a-f]{6,}/i

/** "rgba(…)" → {rgb, a, hex, css} */
function col(s) {
  const p = parse(s)
  if (!p) return null
  const a = p[3] ?? 1
  return { rgb: p.slice(0, 3).map(Math.round), a: Math.round(a * 100) / 100, hex: hex(p), css: a < 1 ? `rgba(${p.slice(0, 3).map(Math.round).join(', ')}, ${Math.round(a * 100) / 100})` : hex(p) }
}

/** palette with roles for a URL capture */
function urlPalette(cap) {
  const d = cap.digest
  const page = (cap.pixels.page?.length ? cap.pixels.page : cap.pixels.first).map((p) => ({ rgb: parse(p.hex).slice(0, 3), share: p.share }))
  const fills = d.fill.map((f) => ({ ...col(f.v), n: f.n })).filter((c) => c.rgb && c.a > 0.85)
  let ground = col(d.ground) || col('#ffffff')
  // body colour can lie (wrappers paint the page); trust the dominant pixels when they disagree
  // (judged on the first screen: a tall dark section further down is a band, not the page)
  const first = (cap.pixels.first || []).map((p) => ({ rgb: parse(p.hex).slice(0, 3), share: p.share }))
  if (first[0] && page[0] && first[0].share > 0.45 && dist(first[0].rgb, ground.rgb) > 0.06 && dist(first[0].rgb, page[0].rgb) < 0.05) {
    const f = fills.filter((c) => dist(c.rgb, page[0].rgb) < 0.05).sort((a, b) => b.n - a.n)[0]
    ground = f ? { ...f } : { ...col(hex(page[0].rgb)) }
  }
  // the page's left edge settles it when body and first screen mislead: the colour that covers clearly most of the edge,
  // section by section, is the ground (kobamoney paints its body navy under white sections; a pinned navy rail counts once)
  const runs = (d.sides || []).filter(([c]) => c !== 'media').map(([c, h]) => ({ ...col(c), h })).filter((c) => c.rgb && c.a > 0.85)
  const edge = runs.reduce((s, r) => s + r.h, 0)
  if (runs.length >= 2 && edge > (d.vh || 900) * 2.5) {
    const groups = []
    for (const r of runs) { const g = groups.find((x) => dist(x.rgb, r.rgb) < 0.03); if (g) g.h += r.h; else groups.push({ ...r }) }
    groups.sort((a, b) => b.h - a.h)
    const [g0, g1] = groups
    if (g0.h >= edge * 0.45 && (!g1 || g0.h >= g1.h * 1.6) && dist(g0.rgb, ground.rgb) > 0.06) {
      const f = fills.filter((c) => dist(c.rgb, g0.rgb) < 0.03).sort((a, b) => b.n - a.n)[0]
      ground = f ? { ...f } : { ...g0 }
    }
  }
  const G = ground.rgb, Lg = light(G)
  const inks = d.ink.map((i) => ({ ...col(i.v), n: i.n })).filter((c) => c.rgb)
  const solid = (c, g = G) => (c.a < 1 ? over([...c.rgb, c.a], g) : c.rgb)
  // ink: the strongest of the text colours that carry real text; ink-soft: the next, quieter one
  const totalInk = inks.reduce((s, c) => s + c.n, 0) || 1
  const major = inks.filter((c) => c.n / totalInk >= 0.12 && contrast(solid(c), G) >= 3)
  const ink = [...major].sort((a, b) => contrast(solid(b), G) - contrast(solid(a), G))[0] || inks.find((c) => contrast(solid(c), G) >= 4.5) || inks[0] || col(Lg > 0.5 ? '#111111' : '#f5f5f5')
  // a coloured text that is mostly links is the link colour, not secondary text (it goes to the accents as "links")
  const linkN = (c) => (d.linkInk || []).filter((l) => col(l.v)?.css === c.css).reduce((s, l) => s + l.n, 0)
  const isLink = (c) => chroma(solid(c)) >= 0.06 && (linkN(c) >= c.n * 0.5 || chroma(solid(c)) >= 0.1)
  const inkSoft = inks.filter((c) => c !== ink && !isLink(c) && dist(solid(c), solid(ink)) > 0.04 && contrast(solid(c), G) >= 2.2 && contrast(solid(c), G) < contrast(solid(ink), G)).sort((a, b) => b.n - a.n)[0]
  const totalFill = fills.reduce((s, f) => s + f.n, 0) || 1
  const surfaces = fills.filter((c) => dist(c.rgb, G) > 0.012 && Math.abs(light(c.rgb) - Lg) < 0.1 && chroma(c.rgb) < 0.05 && c.n / totalFill > 0.01).filter((c, i, a) => a.findIndex((x) => dist(x.rgb, c.rgb) < 0.02) === i).slice(0, 2)
  // band: an inverted section; from fills, else from a big pixel field (one black header is one element but a tenth of the page)
  const band = fills.find((c) => Math.abs(light(c.rgb) - Lg) > 0.3 && chroma(c.rgb) < 0.06 && c.n / totalFill > 0.04) ||
    // (the field must also be a CSS fill somewhere: a grey photo is imagery, not a band)
    (() => { const first = (cap.pixels.first || []).map((p) => ({ rgb: parse(p.hex).slice(0, 3), share: p.share })); const p = [...page.filter((q) => q.share >= 0.06), ...first.filter((q) => q.share >= 0.1)].find((q) => Math.abs(light(q.rgb) - Lg) > 0.3 && chroma(q.rgb) < 0.06 && dist(q.rgb, solid(ink)) > 0.08 && fills.some((f) => dist(f.rgb, q.rgb) < 0.04)); return p && { ...fills.filter((f) => dist(f.rgb, p.rgb) < 0.04).sort((a, b) => dist(a.rgb, p.rgb) - dist(b.rgb, p.rgb))[0] } })()
  // line: the first border colour that shows on the ground (white at .4 on #fafafa does not), else a 1px ring shadow
  const visible = (c) => c && c.rgb && Math.abs(light(solid(c)) - Lg) >= 0.02
  const lineRec = (d.lines || []).find((l) => visible(col(l.v.split('|')[1])))
  const ring = (d.shadow || []).map((x) => String(x.v).match(/(?:^|,\s*)(rgba?\([^)]+\)|#[0-9a-f]{3,8})\s+0px\s+0px\s+0px\s+1px/i)?.[1]).map(col).find(visible)
  const line = lineRec ? col(lineRec.v.split('|')[1]) : ring || null
  const lineW = lineRec ? parseFloat(lineRec.v) : 1
  // accents: chromatic colours that the page really uses, buttons first
  const pool = []
  // an accent has to stand off the ground: a navy on a near-black page is not one (weight falls with the square of the gap)
  const stand = (c) => Math.min(1, dist(c.rgb, ground.rgb) / 0.3) ** 2
  const push = (c, w, where) => { if (c && c.rgb && chroma(c.rgb) >= 0.06 && c.a > 0.5) pool.push({ ...c, w: w * stand(c), where }) }
  for (const h of cap.hover || []) { push(col(h.rest?.backgroundColor), 6, 'primary action'); push(col(h.over?.backgroundColor), 2, 'hover') }
  fills.forEach((f) => push(f, (f.n / totalFill) * 20, 'fills'))
  ;(d.svgFill || []).forEach((f) => push(col(f.v), Math.min(4, f.n / 2000), 'icons, illustration'))
  inks.forEach((f) => push(f, Math.min(4, f.n / 400), f !== ink && isLink(f) ? 'links' : 'text'))
  // link colours and coloured borders are CSS choices too: they let a red the page paints on links, fills and rings count as one
  ;(d.linkInk || []).forEach((l) => push(col(l.v), Math.min(2, l.n / 400), 'links'))
  ;(d.lines || []).forEach((l) => push(col(String(l.v).split('|')[1]), Math.min(1, l.n / 400), 'borders'))
  // a canvas or video that fills the first screen is the site's own art (a drawn hero), not a client's photo
  // (a <video> is footage, often a reel of client work, so only a drawn <canvas> hero counts)
  const art = (d.drawn || 0) >= 40 && (cap.motion?.media || []).some((v) => v.tag === 'canvas' && v.y < (d.vh || 900))
  // (a near-black frame of a dark film is shadow, not a colour: art accents must be mid-light)
  ;(art ? first.filter((p) => light(p.rgb) >= 0.35) : page).forEach((p) => push({ ...col(hex(p.rgb)) }, p.share * 30, art ? 'hero art' : 'imagery'))
  const accents = []
  for (const c of pool.sort((a, b) => b.w - a.w)) {
    const m = accents.find((a) => dist(a.rgb, c.rgb) < 0.07)
    if (m) {
      m.w += c.w; m.roles.add(c.where)
      // a colour the CSS paints names the accent over a pixel average of the art beside it (#ff6363 links, not #df5965 sampled)
      if (/imagery|hero art/.test(m.where) && !/imagery|hero art/.test(c.where) && c.css) Object.assign(m, { rgb: c.rgb, hex: c.hex, css: c.css, a: c.a })
    }
    else accents.push({ ...c, roles: new Set([c.where]) })
  }
  // a colour the CSS paints in two roles (links and a button fill) is a choice, however few pixels it covers:
  // a quiet page's one blue link colour outranks a navy sampled from its app icon
  for (const a of accents) if ([...a.roles].filter((r) => !/imagery|hero art/.test(r)).length >= 2 && chroma(a.rgb) >= 0.08) { a.w = Math.max(a.w, 0.7) + 1; a.where = [...a.roles].find((r) => !/imagery|hero art/.test(r)) }
  accents.sort((a, b) => b.w - a.w)
  // a drawn hero's colour is sampled from moving pixels; when the CSS paints the same hue in two roles, that is its exact value
  const hue = (c) => { const [, a, b] = oklab(c.rgb); return Math.atan2(b, a) }
  const top0 = accents[0]
  if (top0 && /imagery|hero art/.test(top0.where)) {
    const css = accents.find((a) => a !== top0 && [...a.roles].filter((r) => !/imagery|hero art/.test(r)).length >= 2 && chroma(a.rgb) >= 0.08 && Math.abs(Math.atan2(Math.sin(hue(a) - hue(top0)), Math.cos(hue(a) - hue(top0)))) < 0.5)
    if (css) { Object.assign(top0, { rgb: css.rgb, hex: css.hex, css: css.css, a: css.a }); accents.splice(accents.indexOf(css), 1) }
  }
  const out = []
  // one colour, one role; except the ink, which a page may share with its band (black text, black sections)
  const add = (c, role, where) => { if (c && c.rgb && !out.some((o) => o.css === c.css && role !== 'ink')) out.push({ hex: c.hex, css: c.css, a: c.a, rgb: c.rgb, role, where }) }
  add(ground, 'ground', 'page')
  surfaces.forEach((s, i) => add(s, i ? 'surface-2' : 'surface', 'cards, panels'))
  if (band) add(band, 'band', 'inverted sections')
  add(ink, 'ink', 'headings, body')
  if (inkSoft) add(inkSoft, 'ink-soft', 'secondary text')
  if (line) add(line, 'line', `${lineW}px borders`)
  // beside a colour the CSS paints, a photo's colour is the photo's, not a second accent
  accents.filter((a) => a.w > 0.6).filter((a, i, l) => !(i && /imagery|hero art/.test(a.where) && !/imagery|hero art/.test(l[0].where))).slice(0, 2).forEach((a, i) => add(a, i ? 'accent-2' : 'accent', a.where))
  // a flat saturated colour that fills a good part of the page but no CSS paints is a section band drawn as a picture
  // (an editorial page's lilac and yellow blocks): it joins as a tone, so the page's colour is not lost to 'imagery'
  // (not beside a drawn hero: a canvas gradient spreads its colours over the page too)
  ;(art ? [] : page).filter((p) => p.share >= 0.05 && chroma(p.rgb) >= 0.08 && light(p.rgb) >= 0.45 && !out.some((o) => dist(p.rgb, solid(o)) < 0.09) && !fills.some((f) => dist(f.rgb, p.rgb) < 0.04))
    .slice(0, 2).forEach((p, i) => add({ ...col(hex(p.rgb)) }, i ? 'tone-2' : 'tone', 'colour sections drawn as pictures'))
  // shares from pixels: each pixel cluster goes to its nearest palette colour (as seen on the ground)
  for (const o of out) o.share = 0
  let rest = 0
  for (const p of page) {
    let best = null, bd = 0.09
    for (const o of out) { if (p.share > 0.06 && /^(ink|ink-soft|line)$/.test(o.role)) continue; const dd = dist(p.rgb, solid(o)); if (dd < bd) { bd = dd; best = o } }
    if (best) best.share += p.share
    else rest += p.share
  }
  // a second accent that no pixel shows and no action uses is a phantom
  for (let i = out.length - 1; i >= 0; i--) if (out[i].role === 'accent-2' && out[i].share < 0.003 && out[i].where !== 'primary action') out.splice(i, 1)
  // a band no pixel shows (a hidden menu's fill) is not a section of the page
  for (let i = out.length - 1; i >= 0; i--) if (out[i].role === 'band' && out[i].share < 0.02) out.splice(i, 1)
  for (const o of out) if (!o.share) o.share = o.role.startsWith('ink') ? 0.02 : o.role === 'line' ? 0.01 : 0.005
  return { palette: normalise(out), imagery: +rest.toFixed(3), ground: ground.hex, dark: Lg < 0.5 }
}

function normalise(list) {
  const t = list.reduce((s, o) => s + o.share, 0) || 1
  return list.map((o) => ({ ...o, share: +(o.share / t).toFixed(4) }))
}

/** palette for an image or video: clusters with roles */
function picturePalette(cap) {
  const cl = cap.pixels.first.map((p) => ({ ...col(p.hex), share: p.share })).sort((a, b) => b.share - a.share)
  const g = cl[0], out = [], used = new Set()
  const put = (c, role, where) => { out.push({ ...c, role, where }); used.add(c.hex) }
  put(g, 'ground', 'largest field')
  const ink = cl.slice(1).filter((c) => c.share > 0.012).sort((a, b) => contrast(b.rgb, g.rgb) - contrast(a.rgb, g.rgb))[0]
  if (ink) put(ink, 'ink', 'marks, lettering')
  cl.filter((c) => !used.has(c.hex) && chroma(c.rgb) >= 0.045 && c.share > 0.008).sort((a, b) => chroma(b.rgb) * Math.sqrt(b.share) - chroma(a.rgb) * Math.sqrt(a.share)).slice(0, 2).forEach((c, i) => put(c, i ? 'accent-2' : 'accent', 'colour fields'))
  cl.filter((c) => !used.has(c.hex) && c.share > 0.03).slice(0, 3).forEach((c, i) => put(c, i ? `tone-${i + 1}` : 'tone', 'midtones'))
  return { palette: normalise(out.map((o) => ({ hex: o.hex, css: o.css, a: 1, rgb: o.rgb, role: o.role, where: o.where, share: o.share }))), imagery: 0, ground: g.hex, dark: light(g.rgb) < 0.5 }
}

/** type roles from the digest tally */
function typeOf(d) {
  // (a 0px or 2px size is hidden text; 23.994px is 24px)
  const st = d.type.filter((t) => t.size >= 6 && (t.n >= 6 || t.size >= 28)).map((t) => ({ ...t, size: +t.size.toFixed(1), fam: cleanFamily(t.fam) }))
  if (!st.length) return []
  const body = [...st].filter((t) => t.size >= 13 && t.size <= 21).sort((a, b) => b.n - a.n)[0] || st[0]
  const pick = []
  const take = (t, role) => { if (t && !pick.some((p) => p.t === t)) pick.push({ t, role }) }
  // a single big glyph (a bracket, a numeral used as a picture) is not a display style
  const big = st.filter((t) => t.size >= Math.max(28, body.size * 1.75) && t.n >= 4)
  const hero = big.filter((t) => t.top != null && t.top < (d.vh || 900))
  const display = (hero.length ? hero : big).sort((a, b) => b.size - a.size || b.n - a.n)[0]
  take(display, 'display')
  const heads = st.filter((t) => t !== display && t.size >= body.size * 1.2 && (!display || t.size <= display.size * 0.8))
  const head = [...heads].sort((a, b) => /^h[1-6]$/.test(b.tag) - /^h[1-6]$/.test(a.tag) || b.n - a.n)[0]
  take(head, 'heading')
  take(body, 'body')
  const small = st.filter((t) => t.size < body.size && !t.upper && t.ls < 0.04).sort((a, b) => b.n - a.n)[0]
  take(small, 'small')
  const label = st.filter((t) => (t.upper || t.ls >= 0.04) && t.size <= body.size + 2).sort((a, b) => b.n - a.n)[0]
  take(label, 'label')
  const mono = st.filter((t) => /\b(mono|monospace|code|courier|menlo|consolas)\b/i.test(t.stack) && !pick.some((p) => p.t.fam === t.fam)).sort((a, b) => b.n - a.n)[0]
  take(mono, 'mono')
  // a second voice: an italic or serif face beside the body (asides, quotes), used often enough to be a choice
  const voice = st.filter((t) => t.fam !== body.fam && !pick.some((p) => p.t.fam === t.fam) && t.size >= 12 && !/\b(mono|monospace|code)\b/i.test(t.stack) && (t.italic || (/serif/i.test(t.stack) && !/sans/i.test(t.stack)))).sort((a, b) => b.n - a.n)[0]
  if (voice && voice.n >= Math.max(12, body.n * 0.03)) take(voice, 'accent-face')
  return pick.map(({ t, role }) => ({ role, fam: t.fam, stack: t.stack, size: t.size, weight: t.weight, lh: t.lh, ls: t.ls, upper: t.upper, italic: t.italic, n: t.n, ...(t.features && { features: t.features }) }))
}

/** the sizes the page outline uses (section headlines, intro lines, labels) join the table when no row is within 7%,
 * so the outline and a rule like "only the sizes in the type table" agree; each takes its face from the page's own text at that size */
function withOutlineSizes(type, d, outline) {
  if (!type.length || !outline?.sections?.length) return type
  const near = (fs) => type.some((x) => Math.abs(x.size - fs) / x.size <= 0.07)
  const uses = []
  for (const s of outline.sections) {
    if (s.H?.fs) uses.push({ fs: s.H.fs, use: 'title', w: s.H.w })
    if (s.sub?.fs) uses.push({ fs: s.sub.fs, use: 'lead' })
    if (s.label?.fs) uses.push({ fs: s.label.fs, use: 'eyebrow', upper: s.label.upper, mono: s.label.mono })
    for (const it of [s.items].filter(Boolean)) if (it.inner?.title >= 16) uses.push({ fs: it.inner.title, use: 'card-title' })
    for (const x of s.strips || []) if (x.label?.fs) uses.push({ fs: x.label.fs, use: 'eyebrow', upper: x.label.upper, mono: x.label.mono })
  }
  const out = [...type]
  const taken = {}
  // the most used first, by role
  const by = new Map()
  for (const u of uses) { const k = u.use + '|' + Math.round(u.fs); by.set(k, { ...u, n: (by.get(k)?.n || 0) + 1 }) }
  for (const u of [...by.values()].sort((a, b) => b.n - a.n)) {
    if (out.length >= 11 || out.some((x) => Math.abs(x.size - u.fs) / x.size <= 0.07)) continue
    const st = (d.type || []).filter((t) => Math.abs(t.size - u.fs) <= 0.6 && (u.mono == null || /\b(mono|monospace|code)\b/i.test(t.stack) === !!u.mono)).sort((a, b) => b.n - a.n)[0] || (d.type || []).filter((t) => Math.abs(t.size - u.fs) <= 0.6).sort((a, b) => b.n - a.n)[0]
    if (!st) continue
    taken[u.use] = (taken[u.use] || 0) + 1
    const role = taken[u.use] > 1 ? `${u.use}-${taken[u.use]}` : u.use
    out.push({ role, fam: cleanFamily(st.fam), stack: st.stack, size: +st.size.toFixed(1), weight: st.weight, lh: st.lh, ls: st.ls, upper: st.upper, italic: st.italic, n: st.n, ...(st.features && { features: st.features }) })
  }
  return out
}

/** Next.js and other build tools rename faces: __Inter_d65c78 → Inter */
export const cleanFamily = (f) => String(f || '').replace(/^__/, '').replace(/_Fallback.*$/i, '').replace(/_[0-9a-f]{5,}$/i, '').replace(/[-_ ](Variable|VF|Web|var)$/i, '').replace(/_/g, ' ').trim()
const fromFile = (src) => cleanFamily(String(src || '').replace(/\.(woff2?|ttf|otf)$/i, '').replace(/[-_.](regular|medium|bold|book|light|semibold|italic|roman|var|variable|vf|wght|latin|subset|[0-9a-f]{6,}|\d{3}).*$/i, '').replace(/[-_]+/g, ' '))

const googleCache = new Map()
async function onGoogle(fam) {
  if (!fam || SYSTEM.test(fam) || MONO_SYS.test(fam)) return false
  if (FONTS[fam]) return true
  if (googleCache.has(fam)) return googleCache.get(fam)
  const p = fetch('https://fonts.googleapis.com/css2?family=' + encodeURIComponent(fam).replace(/%20/g, '+'), { signal: AbortSignal.timeout(4000) }).then((r) => r.ok).catch(() => false)
  googleCache.set(fam, p)
  return p
}

// faces with a 100 weight on Google Fonts, and the neutral grotesks most interfaces are set in
const THIN = new Set(['Inter', 'Inter Tight', 'Geist', 'Work Sans', 'Outfit', 'Urbanist', 'Albert Sans', 'Hanken Grotesk', 'Public Sans', 'Lexend', 'Sora', 'Onest', 'Geist Mono', 'JetBrains Mono', 'IBM Plex Sans', 'IBM Plex Mono', 'Raleway', 'Montserrat'])
const NEUTRAL = new Set(['Inter', 'Inter Tight', 'Geist', 'Hanken Grotesk', 'Public Sans', 'IBM Plex Sans', 'Instrument Sans', 'Schibsted Grotesk', 'Onest', 'Host Grotesk'])

/** nearest open face by measured x-height, cap height and width */
function matchFont(m, kind, minWeight = 400) {
  let best = null, bd = Infinity
  for (const [name, f] of Object.entries(FONTS)) {
    if (f.kind !== kind) continue
    if (minWeight < 300 && !THIN.has(name)) continue
    const d = Math.abs(f.x - m.x) * 3 + Math.abs(f.cap - m.cap) * 2 + Math.abs(f.w - m.w) * 4 - (NEUTRAL.has(name) ? 0.02 : 0)
    if (d < bd) { bd = d; best = name }
  }
  return { name: best, d: r3(bd) }
}

/** resolve each family in use to an open face; same name when it is already open */
export async function resolveFonts(d, type) {
  const fams = [...new Set(type.map((t) => t.fam))]
  const faces = (d.faces || []).map((f) => { const [fam, src, url] = f.split('|'); return { fam: cleanFamily(fam), src, url } })
  const out = {}
  for (const fam of fams) {
    const t = type.find((x) => x.fam === fam)
    const raw = Object.keys(d.metrics || {}).find((k) => cleanFamily(k) === fam)
    const m = d.metrics?.[raw] || {}
    // the stack's own generic family, when it names one, says what the designer meant
    const generic = /,\s*(ui-)?monospace\s*$/i.test(t.stack || '') ? 'mono' : /,\s*(ui-)?serif\s*$/i.test(t.stack || '') ? 'serif' : /,\s*(ui-)?sans-serif\s*$/i.test(t.stack || '') ? 'sans' : null
    let kind = m.mono || /\b(mono|monospace|code)\b/i.test(t.stack) ? 'mono' : m.serif || (/serif/i.test(fam) && !/sans/i.test(fam)) || /,\s*serif\s*$/i.test(t.stack || '') ? 'serif' : 'sans'
    // "SourceCodePro" is Source Code Pro: a family written without spaces is tried with them too
    const spaced = (g) => (/^[A-Z][a-z]+(?:[A-Z][a-z0-9]+)+$/.test(g) ? [g, g.replace(/([a-z0-9])([A-Z])/g, '$1 $2')] : [g])
    const guess = [...new Set([fam, ...faces.filter((f) => f.fam === fam).map((f) => fromFile(f.src))].filter(Boolean).flatMap(spaced))]
    let open = null
    for (const g of guess) if (await onGoogle(g)) { open = g; break }
    // aliased faces ("Sans", "__font_a1b2c3"): ask the font file for its real name
    let real = null
    if (!open) for (const f of faces.filter((x) => x.fam === fam && x.url).slice(0, 2)) {
      const n = await remoteFontName(f.url)
      // the file's name is trusted when the CSS family is an alias, or when the two agree; a plain family such as
      // "Bradford" beside a name table that says something else entirely (an obfuscated font) keeps its CSS name
      const gram = (a, b) => { a = a.toLowerCase().replace(/[^a-z]/g, ''); b = b.toLowerCase().replace(/[^a-z]/g, ''); for (let i = 0; i + 4 <= a.length; i++) if (b.includes(a.slice(i, i + 4))) return true; return false }
      if (n && (ALIAS.test(fam) || gram(n, fam) || gram(n, f.src || ''))) { real = cleanFamily(n); if (await onGoogle(real)) { open = real; break } }
    }
    const weights = [...new Set(type.filter((x) => x.fam === fam).map((x) => x.weight))].sort()
    if (open) out[fam] = { source: fam, swap: open, kind, kept: true, weights, ...(open !== fam && { real: open }) }
    else if (OS_FACE.test(fam) || KNOWN[fam.toLowerCase()]) {
      // a system face, named as one and swapped by name: its metrics on this machine belong to whatever rendered instead
      // a canvas cannot draw "-apple-system", so the probe measured the default serif: the kind comes from the swap (or the stack)
      const k0 = KNOWN[fam.toLowerCase()] ? null : generic || 'sans'
      const sw = KNOWN[fam.toLowerCase()] || (k0 === 'mono' ? 'JetBrains Mono' : k0 === 'serif' ? 'Newsreader' : 'Inter')
      const swap = FONTS[sw] || sw === 'Nunito' ? sw : 'Inter'
      out[fam] = { source: fam, system: true, swap, kind: FONTS[swap]?.kind || 'sans', kept: false, weights }
    } else if (m.x && m.loaded !== false) { const r = matchFont(m, kind, Math.min(...weights)); out[fam] = { source: real || fam, swap: r.name, kind, kept: false, distance: r.d, weights, metrics: m } }
    // the face never loaded, so its measured metrics are the fallback's: swap by kind, and say so (no distance)
    else if (m.x) { if (generic) kind = generic; out[fam] = { source: real || fam, swap: kind === 'mono' ? 'JetBrains Mono' : kind === 'serif' ? 'Source Serif 4' : 'Inter', kind, kept: false, unmeasured: true, weights } }
    else out[fam] = { source: fam, swap: kind === 'mono' ? 'JetBrains Mono' : kind === 'serif' ? 'Source Serif 4' : 'Inter', kind, kept: false, weights }
  }
  return out
}

function shapeOf(d, hover = []) {
  const rad = (d.radius || []).map((r) => ({ v: parseFloat(String(r.v).split('|').pop()) > 900 ? 999 : Math.round(parseFloat(String(r.v).split('|').pop())), n: r.n, tag: r.tag, h: r.h, role: r.role, pct: /%/.test(String(r.v)) }))
  const roles = rad.some((r) => r.role)
  // a control whose corner is half its height or more is a pill, whatever the number
  const ctl = rad.filter((r) => (roles ? r.role === 'control' : /^(button|a|input|select|textarea)$/.test(r.tag) && r.h < 64)).map((r) => ({ ...r, v: r.h && r.v >= r.h / 2 - 0.5 ? 999 : r.v }))
  const sum = (list) => [...list.reduce((m, r) => m.set(r.v, (m.get(r.v) || 0) + r.n), new Map())].map(([v, n]) => ({ v, n })).sort((a, b) => b.n - a.n)
  // the filled or outlined buttons on the first screen are the controls people see first: their corner wins over a tally
  // that small nav links and form fields can tip (6px counted, 8px on the Download button)
  const seen = (hover || []).filter((h) => /filled|outlined/.test(h.kind) && h.rest?.borderRadius).map((h) => { const v = parseFloat(h.rest.borderRadius); return h.rest.rect?.h && v >= h.rest.rect.h / 2 - 0.5 ? 999 : Math.round(v) })
  const control = seen.length ? { v: seen[0], n: seen.length } : sum(ctl)[0]
  // a card corner is one that 3 or more cards share (a lone rounded box is a mockup or a one-off)
  // a rounded card that 3 or more share beats square wrappers (full-width sections count as boxes too, and say nothing about cards)
  // (two big rounded panels count as much as three small cards: a page of two navy panels on white has rounded cards)
  const big = new Set(rad.filter((r) => r.role === 'card' && !r.pct && r.h >= 300 && r.n >= 2 && r.v > 0 && r.v !== 999).map((r) => r.v))
  const cards = roles ? sum(rad.filter((r) => r.role === 'card' && !r.pct && r.v !== 999)).filter((c) => c.n >= 3 || big.has(c.v)) : []
  // wide rounded panels inset from the edge (a white page of navy panels) give the card corner when no rounded card does
  const panels = sum(rad.filter((r) => r.role === 'panel' && !r.pct && r.v > 0 && r.v !== 999))
  if (roles && panels[0] && !cards.some((c) => c.v > 0)) cards.unshift(panels[0])
  const card = roles ? cards.find((c) => c.v > 0) || cards[0]
    : rad.filter((r) => r.v !== 999 && r.v !== control?.v && (r.h >= 80 || /^(div|section|article|li)$/.test(r.tag))).sort((a, b) => b.n - a.n)[0]
  const pill = sum(ctl).some((r) => r.v === 999 && r.n >= 2)
  const sh = (d.shadow || []).find((x) => x.v && !/inset/.test(x.v.split(/,(?![^(]*\))/)[0]) && /\d+px \d+px/.test(x.v))
  const shadow = sh?.v ? roundShadow(sh.v) : null, shadowN = sh?.n || 0
  const blur = (d.blur || []).map((b) => b.v).find((v) => v && !/blur\(0(px)?\)/.test(v)) || null
  return { control: control?.v ?? (rad[0]?.v ?? 0), card: card?.v ?? control?.v ?? 0, pill, shadow, shadowN, blur }
}

function spaceOf(d, outline) {
  // the centred container measured on the page is the content width; a max-width tally only stands in without it
  const edges = outline?.content
  const big = (d.padY || []).filter((p) => p.v >= 48).sort((a, b) => b.n - a.n)[0]
  const gap = (d.gap || []).filter((g) => g.v >= 8 && g.v <= 40).sort((a, b) => b.n - a.n)[0]
  const width = (d.widths || []).filter((w) => w.v >= 560 && w.v < d.vw * 0.94).sort((a, b) => b.n - a.n)[0]
  return { section: big?.v ?? null, gap: gap?.v ?? null, width: edges?.w >= 560 ? edges.w : width?.v ?? null }
}

/** long linear() springs → 24 even points, 3 decimals */
export function compactEase(css) {
  if (!/^linear\(/.test(String(css)) || css.length < 200) return css
  const f = easingFn(css)
  return 'linear(' + Array.from({ length: 25 }, (_, i) => +f(i / 24).toFixed(3)).join(', ') + ')'
}
const tidy = (p) => (p && p.easing ? { ...p, easing: { ...p.easing, css: compactEase(p.easing.css) } } : p)

const sig = (p) => Object.keys(p.props).sort().join(',') + Math.round(p.duration / 150)

const bzOf = (e) => e?.bezier || (String(e?.css || '').match(/cubic-bezier\(([^)]+)\)/)?.[1].split(',').map(Number) ?? null)
const overshoots = (e) => e?.kind === 'spring' || (bzOf(e) && (bzOf(e)[1] > 1 || bzOf(e)[3] > 1))
/** a plain name for a measured move: what changes, by how much, and whether it overshoots */
function momentName(p) {
  const pr = p.props, parts = []
  if (pr.s) parts.push(pr.s[0] < pr.s[1] ? `scales in from ${+pr.s[0].toFixed(2)}` : `scales to ${+pr.s[1].toFixed(2)}`)
  if (pr.tx) parts.push(`slides ${Math.round(Math.abs(pr.tx[1] - pr.tx[0]))}px ${pr.tx[1] < pr.tx[0] ? 'left' : 'right'}`)
  if (pr.ty) parts.push(`${pr.ty[1] < pr.ty[0] ? 'rises' : 'drops'} ${Math.round(Math.abs(pr.ty[1] - pr.ty[0]))}px`)
  if (pr.blur) parts.push(`unblurs from ${pr.blur[0]}px`)
  if (pr.o && !parts.length) parts.push(pr.o[0] > pr.o[1] ? 'fades out' : 'fades in')
  const over = overshoots(p.easing)
  const what = p.split ? `${p.members} ${p.masked ? 'masked ' : ''}${p.split === 'letters' ? 'letters' : p.split}` : p.members > 1 ? `${p.members} items` : ''
  // many pieces rise, one rises
  const verbs = (x) => (p.members > 1 ? x.replace(/\b(scales|slides|rises|drops|unblurs|fades)\b/g, (v) => v.slice(0, -1)) : x)
  return `${what ? what + ' ' : ''}${verbs(parts.join(', ')) || 'moves'}${over ? ', overshooting' : ''}${p.members > 1 && p.stagger ? `, ${p.stagger}ms apart` : ''}`
}

/** the scale a style snapshot shows: its transform's scale times the scale property (1 when neither scales) */
export function scaleOf(st) {
  if (!st) return null
  let s = 1
  const m = String(st.transform || '').match(/matrix(3d)?\(([^)]+)\)/)
  if (m) { const v = m[2].split(',').map(Number); s *= Math.hypot(v[0], v[1]) }
  const sc = String(st.scale || 'none')
  if (sc !== 'none') { const v = parseFloat(sc); if (Number.isFinite(v)) s *= /%/.test(sc) ? v / 100 : v }
  return s
}

/**
 * press scale of one hovered control, relative to how it rests: a card that rests at 0.4 and stays there was never pressed.
 * Only a real press counts: an :active rule asks for it, or the control springs back to its hover state once released
 * (a carousel moving under the pointer does neither). A press shrinks a little; 0.5 is never one.
 */
export function pressScale(h) {
  const rest = scaleOf(h?.rest), over = scaleOf(h?.over) ?? rest, press = scaleOf(h?.press), rel = scaleOf(h?.release)
  if (!rest || !press || !over) return null
  const r = press / rest
  if (Math.abs(r - 1) < 0.005 || Math.abs(press / over - 1) < 0.005) return null
  const real = h.press?.active || (rel != null && Math.abs(rel / over - 1) < 0.01)
  if (!real || r < 0.8 || r > 1.2) return null
  return +r.toFixed(3)
}

/** motion tokens + moments for one URL capture */
function motionOf(cap) {
  const m = cap.motion || {}
  const d = cap.digest
  const tr = (d.trans || []).map((t) => { const [ms, ease, prop] = t.v.split('|'); return { ms: +ms, ease, prop, n: t.n } })
  const ui = tr.filter((t) => /color|background|border|opacity|all|box-shadow|transform|fill|filter/.test(t.prop) && t.ms <= 500)
  const hoverT = ui.sort((a, b) => b.n - a.n)[0] || null
  // UI motion only: not illustration internals (lottie <g>, paths), not consent banners, not huge flights
  const isUi = (p) => p && p.dom && p.duration >= 120 && !(p.els || []).every((e) => /^(g|path|rect|circle|ellipse|line|polyline|polygon|use|mask|clippath|image|text|tspan)$/i.test(e.tag || '')) && !(p.els || []).some((e) => /cookie|consent|privacy prefer/i.test(e.text || '')) && !(p.props.s && p.props.s[0] < 0.5) && !(p.props.ty && Math.abs(p.props.ty[0] - p.props.ty[1]) > 160) && !(p.props.tx && Math.abs(p.props.tx[0] - p.props.tx[1]) > 160)
  // entrances: UI moves that bring something in (not a <canvas> fade, not an overlay fading out)
  const isEnter = (p) => isUi(p) && !(p.els || []).every((e) => /^(canvas|video|iframe)$/i.test(e.tag || '')) && !(p.props.o && p.props.o[0] > p.props.o[1] && Object.keys(p.props).length === 1)
  const load = (m.load || []).filter(isEnter), reveal = (m.reveal || []).filter(isEnter)
  const enter = [...load, ...reveal].sort((a, b) => (b.exact - a.exact) * 0.5 + b.score * (b.members > 1 ? 2 : 1) - a.score * (a.members > 1 ? 2 : 1)).map(tidy)
  const press = (cap.hover || []).map(pressScale).find(Boolean) || null
  const moves = (m.hover || []).flatMap((h) => h.moves || [])
  // moments: the strongest measured moves, kept whole even when they are too big or too bold for an entrance token
  const human = (p) => (p.els || []).every((e) => !/^(g|path|rect|circle|ellipse|line|polyline|polygon|use|mask|clippath|tspan)$/i.test(e.tag || '')) && !(p.els || []).some((e) => /cookie|consent|privacy prefer/i.test(e.text || ''))
  const bold = (p) => (p.props.s ? Math.abs(1 - p.props.s[0]) * 2 : 0) + (p.props.tx ? Math.abs(p.props.tx[1] - p.props.tx[0]) / 200 : 0) + (p.props.ty ? Math.abs(p.props.ty[1] - p.props.ty[0]) / 120 : 0) + (overshoots(p.easing) ? 1 : 0)
  // a 3px nudge with nothing else changing is a hover settling, not a move anyone remembers
  const felt = (p) => Object.keys(p.props).some((c) => !/^t[xy]$/.test(c)) || Math.max(...['tx', 'ty'].map((c) => (p.props[c] ? Math.abs(p.props[c][1] - p.props[c][0]) : 0))) >= 8
  const seen = new Set()
  const enter0 = [...load, ...reveal].sort((a, b) => (b.exact - a.exact) * 0.5 + b.score * (b.members > 1 ? 2 : 1) - a.score * (a.members > 1 ? 2 : 1))[0]
  const moments = [...(m.load || []), ...(m.reveal || [])]
    // the entrance token already carries a plain fade or rise; a moment must add something it does not
    .filter((p) => p && (p !== enter0 || bold(p) > 0.5) && p.dom && p.duration >= 150 && human(p) && felt(p) && !(p.els || []).every((e) => /^(canvas|video|iframe)$/i.test(e.tag || '')) && !(p.props.o && p.props.o[0] > p.props.o[1]))
    .map((p) => ({ p, rank: (p.score || 1) * (1 + bold(p)) }))
    .sort((a, b) => b.rank - a.rank)
    .filter(({ p }) => { const k = sig(p); if (seen.has(k)) return false; seen.add(k); return true })
    .slice(0, 3)
    .map(({ p }) => ({ ...tidy(p), what: momentName(p), clipAt: cap.videoStart != null && p.start != null ? +((p.start - cap.videoStart) / 1000).toFixed(2) : null, phase: (m.load || []).includes(p) ? 'load' : 'scroll' }))
  return {
    moments,
    hover: hoverT ? { ms: hoverT.ms, ease: compactEase(hoverT.ease), prop: hoverT.prop } : null,
    press,
    enter: enter[0] || null,
    alt: enter.slice(1).find((p) => sig(p) !== sig(enter[0]) && p.score > enter[0].score * 0.15) || null,
    reveal: tidy(reveal[0]) || null,
    load: tidy(load[0]) || null,
    hoverMoves: moves.slice(0, 4),
    scrub: (m.scrub || []).slice(0, 3), pins: (m.pins || []).slice(0, 2), ambient: cap.ambient, media: (m.media || []).slice(0, 3),
    // infinite CSS loops, then moves nobody triggered (tickers, carousels on a timer): loops, never Enter or a moment
    loops: [...(m.loops || []), ...(m.cycles || []).map((p) => ({ name: momentName(p), duration: p.duration, easing: compactEase(p.easing.css), dom: p.dom, props: p.props, ambient: true }))].filter((l, i, a) => a.findIndex((x) => x.name === l.name && x.duration === l.duration && x.easing === l.easing && x.dom === l.dom) === i).slice(0, 3),
    eases: tr.slice(0, 6),
    moves: m.counts?.exact || 0,
    // measured by their own probes (motionx.js): smooth scroll, intro, text effects, hover effects, cursor, blend, bars, marquees
    smooth: m.smooth || null, intro: m.intro || null, text: m.text || [], hoverFx: m.hoverFx || [], cursor: m.cursor || null, trail: m.trail || null, pageT: m.pageT || null, blend: m.blend || [], router: m.router || null, header: m.header || null, marquee: m.marquee || [],
  }
}

function controlsOf(cap) {
  return (cap.hover || []).filter((h) => h.kind !== 'card').slice(0, 4).map((h) => {
    const r = h.rest, o = h.over, p = h.press
    const bg = parse(r.backgroundColor)
    if (h.kind === 'filled' && (!bg || (bg[3] ?? 1) < 0.2) && (r.backgroundImage || 'none') === 'none') h = { ...h, kind: parseFloat(r.borderTopWidth) > 0 ? 'outlined' : 'link' }
    const diff = {}
    for (const k of ['color', 'backgroundColor', 'borderTopColor', 'boxShadow', 'opacity', 'textDecorationLine', 'transform', 'filter']) if (o && r[k] !== o[k]) diff[k] = o[k]
    const pressDiff = {}
    for (const k of ['backgroundColor', 'boxShadow', 'opacity']) if (p && o && p[k] !== o[k]) pressDiff[k] = p[k]
    // the press scale is relative to rest, and only from a real press (pressScale), never a raw matrix
    const ps = pressScale(h)
    if (ps) pressDiff.scale = String(ps)
    return { kind: h.kind, nav: h.nav, w: Math.round(r.rect.w), h: Math.round(r.rect.h), icon: r.icon, style: pickStyle(r), hover: diff, press: pressDiff, transition: /[1-9]/.test(r.transitionDuration || '') ? { prop: r.transitionProperty, dur: r.transitionDuration, ease: r.transitionTimingFunction } : null }
  }).filter(Boolean)
    // two buttons that look and move the same are one control: a row each would only repeat it
    .filter((c, i, a) => a.findIndex((o) => o.kind === c.kind && JSON.stringify({ ...o.style, pad: 0 }) === JSON.stringify({ ...c.style, pad: 0 }) && JSON.stringify(o.hover) === JSON.stringify(c.hover)) === i)
}
const pickStyle = (r) => ({ font: `${r.fontWeight} ${r.fontSize}/${r.lineHeight === 'normal' ? 'normal' : r.lineHeight} ${cleanFamily(r.fontFamily.split(',')[0].replace(/["']/g, ''))}`, fam: cleanFamily(r.fontFamily.split(',')[0].replace(/["']/g, '')), size: r.fontSize, weight: r.fontWeight, ls: r.letterSpacing, tt: r.textTransform, color: r.color, bg: r.backgroundColor, bgImage: r.backgroundImage, border: `${r.borderTopWidth} ${r.borderTopStyle} ${r.borderTopColor}`, radius: r.borderRadius, pad: `${r.paddingTop} ${r.paddingRight} ${r.paddingBottom} ${r.paddingLeft}`, shadow: r.boxShadow, deco: r.textDecorationLine })

/** the parts of a look that are not tokens, in plain words with numbers: layout, imagery, components, voice */
export function lookOf(cap, pal, shape) {
  const d = cap.digest || {}
  const n = (v) => (v || []).reduce((s, x) => s + x.n, 0)
  // layout: the commonest grid, rows of equal items, and how much text a screen carries
  const col = (d.cols || []).map((c) => { const [k, g] = String(c.v).split('|').map(Number); return { k, g, n: c.n } }).sort((a, b) => b.n - a.n || b.k - a.k)[0]
  const row = (d.rows || []).map((c) => { const [k, g] = String(c.v).split('|').map(Number); return { k, g, n: c.n } }).sort((a, b) => b.n - a.n)[0]
  const screens = Math.max(1, (d.height || 900) / (d.vh || 900)), words = Math.round((d.chars || 0) / 6 / screens)
  const layout = [
    col && col.k >= 2 && `${col.k}-column grid${col.g ? `, ${col.g}px gutters` : ''}`,
    row && `rows of ${row.k} equal items${row.g ? ` ${row.g}px apart` : ''}`,
    words && `about ${words} words a screen (${words < 60 ? 'sparse' : words < 160 ? 'moderate' : 'dense'})`,
  ].filter(Boolean).join(', ')
  // imagery: what fills the pictures and how they are framed
  const m = d.media || {}, picR = (d.picR || [])[0], treat = (d.treat || []).map((t) => t.v)
  const frame = picR ? (picR.v === 999 ? 'round' : picR.v ? `${picR.v}px corners` : 'square corners') : ''
  const imagery = [
    (d.drawn || 0) >= 40 && 'a moving canvas or video fills the first screen',
    m.img >= 3 && `${m.img > 40 ? 'many' : m.img > 12 ? 'several' : 'a few'} pictures (${m.img})${frame ? ' with ' + frame : ''}`,
    m.img < 3 && !(d.drawn >= 40) && 'almost no pictures: type and colour carry the page',
    m.svg >= 30 && `drawn icons (${m.svg} SVG)`,
    (d.gradients || []).length ? 'gradients' : 'no gradients',
    (d.blur || []).length && 'frosted overlays',
    ...treat.filter((t) => t !== 'full bleed'),
    treat.includes('full bleed') && 'full-bleed media',
  ].filter(Boolean).join(', ')
  // components: the controls people press first, and the boxes things sit in
  const ctl = controlsOf(cap)
  const btn = (c) => `${c.kind === 'filled' ? 'filled' : c.kind === 'outlined' ? 'outlined' : 'text'} ${c.kind === 'link' ? 'links' : 'buttons'}${c.kind !== 'link' && shape ? (shape.control === 999 ? ' as pills' : ` at ${shape.control}px`) : ''}${c.h && c.kind !== 'link' ? `, ${c.h}px tall` : ''}`
  const components = [
    ...[...new Set(ctl.map(btn))].slice(0, 2),
    shape && n((d.radius || []).filter((r) => r.role === 'card')) >= 3 && `cards with ${shape.card ? shape.card + 'px corners' : 'square corners'}${shape.shadow && (shape.shadowN ?? 3) >= 3 ? ' and a soft shadow' : ', no shadow'}`,
    pal.palette.some((c) => c.role === 'line') && 'hairline 1px dividers',
  ].filter(Boolean).join(', ')
  // voice: sentence length, casing, who it talks to (counts from the page's own text; no words are kept)
  const text = String(cap.text || '').replace(/\s+/g, ' ')
  const sents = text.split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/).map((x) => x.trim()).filter((x) => x.split(' ').length >= 3 && /[.!?]$/.test(x))
  let voice = ''
  if (sents.length >= 4) {
    const wl = sents.map((x) => x.split(' ').length).sort((a, b) => a - b), med = wl[Math.floor(wl.length / 2)]
    const rate = (re) => sents.filter((x) => re.test(x)).length / sents.length
    const you = rate(/\b(you|your|you're)\b/i), we = rate(/\b(we|our|us|we're)\b/i), bang = rate(/!$/), q = rate(/\?$/)
    const caseTop = (d.cases || []).sort((a, b) => b.n - a.n)[0]?.v
    voice = [
      `${med <= 9 ? 'short' : med <= 16 ? 'medium' : 'long'} sentences (median ${med} words)`,
      caseTop && `${caseTop === 'upper' ? 'all-caps' : caseTop === 'lower' ? 'lowercase' : caseTop + '-case'} headings`,
      you >= 0.15 ? `talks to you (${Math.round(you * 100)}% of sentences)` : we >= 0.15 ? `speaks as we (${Math.round(we * 100)}%)` : 'impersonal, rarely says you or we',
      bang >= 0.05 ? `exclamations in ${Math.round(bang * 100)}%` : 'no exclamation marks',
      q >= 0.08 && `questions in ${Math.round(q * 100)}%`,
    ].filter(Boolean).join(', ')
  }
  return { layout, imagery, components, voice }
}

/** one ref → its taste */
export async function derive(cap) {
  if (cap.kind !== 'url') {
    return { ref: cap.ref, kind: cap.kind, title: cap.title, size: cap.size, ...picturePalette(cap), type: [], fonts: {}, shape: null, space: null, motion: cap.video ? { video: cap.video } : null, controls: [] }
  }
  const pal = urlPalette(cap)
  const shape = shapeOf(cap.digest, cap.hover)
  const type = withOutlineSizes(typeOf(cap.digest), cap.digest, cap.profile?.outline)
  const fonts = await resolveFonts(cap.digest, type)
  const space = spaceOf(cap.digest, cap.profile?.outline), controls = controlsOf(cap)
  return { ref: cap.ref, kind: 'url', title: cap.title, size: cap.size, ...pal, type, fonts, shape, space, motion: motionOf(cap), controls, look: lookOf(cap, pal, shape), profile: profileOf(cap, { palette: pal.palette, type, fonts, shape, space, controls }) }
}

/** a measured entrance as the token shape the renderer uses */
const enterTok = (p) => p && ({
  duration: p.duration, easing: p.easing.css, kind: p.easing.kind, stagger: p.stagger || 0,
  // travel up is a rise (positive), travel down a drop (negative)
  rise: p.props.ty ? Math.round(p.props.ty[0] - p.props.ty[1]) : 0, slide: p.props.tx ? Math.round(p.props.tx[0] - p.props.tx[1]) : 0, blur: p.props.blur ? Math.round(p.props.blur[0]) : 0, scale: p.props.s ? r3(p.props.s[0]) : 1,
  fade: !!p.props.o, samples: p.easing.samples || null, exact: !!p.exact, rmse: p.easing.rmse,
  ...(p.easing.kind === 'spring' && p.easing.stiffness ? { spring: { stiffness: p.easing.stiffness, damping: p.easing.damping, mass: 1 } } : {}),
  ...(p.split ? { split: p.split, masked: !!p.masked } : {}),
})

/** how strongly a ref can supply each facet (0..1) */
export function strengths(r) {
  const url = r.kind === 'url'
  // a site's accent is a colour its own CSS paints: one sampled only from its photos (where: imagery) is the client's, not its taste
  const acc = (r.palette || []).filter((c) => /^accent/.test(c.role) && !(url && c.where === 'imagery'))
  // an accent reads as one when it is vivid and mid-light: #0066cc is a stronger accent than a navy that is nearly ink
  const accent = acc.length ? Math.max(...acc.map((c) => Math.min(1, chroma(c.rgb) * 5 * (0.75 + 0.25 * Math.min(1, Math.sqrt(c.share * 25)))) * Math.max(0.2, 1 - Math.abs(light(c.rgb) - 0.6) * 1.2))) : 0
  const m = r.motion || {}
  // a canvas or video scene counts too: timed from frames, or at least named
  // measured moves count; a scene nobody could time counts for little (it is a picture that moves, not a way of moving)
  const mScore = [...(m.moments || []), m.enter].filter(Boolean).reduce((s, p) => s + Math.max(3, p.score || 5), 0) + (m.media || []).reduce((s, v) => s + (v.measured ? 10 : 1), 0) + Math.min(12, (m.moves || 0) / 6)
  const scroll = (m.scrub || []).some((x) => x.horizontal) ? 1 : (m.scrub || []).length ? 0.8 : (m.pins || []).length ? 0.6 : 0
  const role = (x) => (r.palette || []).find((c) => c.role === x)
  const ink = role('ink'), g = role('ground')
  // an ink that is not black (or white) is a choice: the further from it, the stronger
  const inkS = ink ? 0.6 + 0.4 * Math.min(1, dist(ink.rgb, g && light(g.rgb) < 0.5 ? [255, 255, 255] : [0, 0, 0]) / 0.35) : 0
  const T = (x) => (r.type || []).find((t) => t.role === x)
  const disp = T('display'), body = T('body')
  const layers = (r.palette || []).some((c) => /^(surface|band)/.test(c.role))
  return {
    structure: url ? (layers ? 1 : 0.7) : 0.5,
    ink: +inkS.toFixed(3),
    accent: +accent.toFixed(3),
    display: url && disp ? +(0.6 + Math.min(0.4, (disp.size - 28) / 50)).toFixed(3) : 0,
    body: url && body ? +Math.min(1, 0.7 + (T('accent-face') ? 0.3 : 0) + (body.lh >= 1.6 ? 0.1 : 0)).toFixed(3) : 0,
    measure: url && r.space?.width ? (r.space.width <= 820 ? 1 : 0.6) : 0,
    motion: url ? +Math.min(1, Math.log10(1 + mScore) / 2.5).toFixed(3) : 0,
    scroll,
    // pills and a shared card corner are choices; square corners are the default
    shape: r.shape ? +(0.6 + (r.shape.pill || r.shape.control >= 999 ? 0.25 : 0) + (r.shape.card >= 12 ? 0.15 : 0)).toFixed(3) : 0,
    density: r.space && (r.space.section || r.space.gap) ? 1 : 0,
  }
}
/** ground and ink lightness, so ink is never handed to a ground it cannot be read on */
export const lightsOf = (r) => { const g = (r.palette || []).find((c) => c.role === 'ground'), k = (r.palette || []).find((c) => c.role === 'ink'); return g && k ? { ground: +light(g.rgb).toFixed(3), ink: +light(k.rgb).toFixed(3) } : null }

const hostOf = (ref) => /^file:/.test(ref) ? String(ref).split('/').slice(-2, -1)[0] : (/^https?:\/\//.test(String(ref)) ? String(ref).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : String(ref).replace(/\/$/, '').replace(/\/index\.html?$/i, '').split('/').pop())

/** how much the refs differ on each facet, 0 (the same) to 1 (nothing alike): the largest difference over each pair */
export function facetDiff(refs) {
  const col = (r, role) => (r.palette || []).find((c) => c.role === role)?.rgb
  const lr = (a, b, k) => (a > 0 && b > 0 ? Math.abs(Math.log(a / b)) / Math.log(k) : a === b ? 0 : 1)
  const T = (r, role) => (r.type || []).find((t) => t.role === role)
  const face = (r, t) => (t ? r.fonts?.[t.fam]?.swap || t.fam : null)
  const pair = (a, b) => {
    const dc = (role, k) => { const x = col(a, role), y = col(b, role); return x && y ? dist(x, y) / k : x || y ? 1 : 0 }
    const da = T(a, 'display'), db = T(b, 'display'), ba = T(a, 'body'), bb = T(b, 'body')
    const sa = a.shape, sb = b.shape
    const ea = a.motion?.enter?.duration, eb = b.motion?.enter?.duration
    return {
      structure: Math.min(1, dc('ground', 0.2) + ['surface', 'surface-2', 'band'].reduce((s, role) => s + Math.min(1, dc(role, 0.15)) * 0.1, 0) + (!!col(a, 'band') !== !!col(b, 'band') ? 0.5 : 0)),
      ink: Math.min(1, dc('ink', 0.3)),
      accent: Math.min(1, dc('accent', 0.2)),
      display: !da || !db ? 1 : Math.min(1, lr(da.size, db.size, 1.6) + (face(a, da) !== face(b, db) ? 0.5 : 0) + Math.abs(da.weight - db.weight) / 400),
      body: !ba || !bb ? 1 : Math.min(1, (face(a, ba) !== face(b, bb) ? 0.6 : 0) + Math.abs(ba.lh - bb.lh) / 0.3 + (!!T(a, 'accent-face') !== !!T(b, 'accent-face') ? 0.4 : 0)),
      measure: Math.min(1, lr(a.space?.width, b.space?.width, 1.5)),
      // with no entrance on either side, the hover timing and how much moves at all tell the two apart (300ms vs 100ms, 270 moves vs 2)
      motion: !ea || !eb ? (ea || eb ? 1 : Math.min(1, (a.motion?.hover?.ms && b.motion?.hover?.ms ? lr(a.motion.hover.ms, b.motion.hover.ms, 2) : 0) + 0.2 * Math.abs((a.motion?.moments || []).length - (b.motion?.moments || []).length) + 0.1 * Math.abs((a.motion?.loops || []).length - (b.motion?.loops || []).length))) : Math.min(1, lr(ea, eb, 2) + 0.2 * Math.abs((a.motion.moments || []).length - (b.motion.moments || []).length)),
      scroll: 0.5,
      shape: !sa || !sb ? 1 : (!!sa.pill || sa.control >= 999) !== (!!sb.pill || sb.control >= 999) ? 1 : Math.min(1, Math.max(lr(sa.control + 2, sb.control + 2, 3), lr(sa.card + 2, sb.card + 2, 3))),
      density: Math.min(1, Math.max(lr(a.space?.section, b.space?.section, 1.5), lr(a.space?.gap, b.space?.gap, 1.5))),
    }
  }
  const out = Object.fromEntries(FACETS.map((f) => [f, 0]))
  for (let i = 0; i < refs.length; i++) for (let j = i + 1; j < refs.length; j++) { const p = pair(refs[i], refs[j]); for (const f of FACETS) out[f] = Math.max(out[f], +p[f].toFixed(3)) }
  return out
}

/** blend several derived refs by weight: each facet is assigned whole to the ref where it is most distinctive */
/**
 * the words of a page title that name someone (Kowalski, Pentagram): kept so check can catch them, while the title itself
 * (which can carry a person's full name and a product line) never ships in taste.json
 */
let WORDS = null
const words = () => { if (!WORDS) { try { WORDS = new Set(readFileSync('/usr/share/dict/words', 'utf8').toLowerCase().split('\n')) } catch { WORDS = new Set() } } return WORDS }
/** a source's name word, hashed: check hashes each word it sees and compares */
export const nameHash = (w) => createHash('sha256').update('taste-name:' + String(w).toLowerCase()).digest('hex').slice(0, 16)
const hostWords = (ref) => (/^https?:/.test(ref || '') ? new URL(ref).hostname.replace(/^www\./, '').toLowerCase().split('.') : [])
export function namesOf(r) {
  if (r.names) return r.names
  const host = /^https?:/.test(r.ref || '') ? new URL(r.ref).hostname.replace(/^www\./, '').split('.') : []
  const out = new Set()
  for (const w of String(r.title || '').match(/\b[A-Z][\w'’.-]{2,}/g) || []) {
    const x = w.replace(/[.'’-]+$/, '')
    if (host.some((h) => h.toLowerCase() === x.toLowerCase()) || !words().has(x.toLowerCase())) out.add(x)
  }
  return [...out]
}

export function blend(refs, weights) {
  const W = weights.map((w) => w / weights.reduce((s, x) => s + x, 0))
  const d = refs.length > 1 ? facetDiff(refs) : null
  const order = refs.map((r, i) => ({ r, w: W[i], i, s: strengths(r), L: lightsOf(r) })).sort((a, b) => b.w - a.w)
  const list = order.map(({ i, w, s, L }) => ({ i, w, s, L, d }))
  const owner = assign(list)
  const own = owned(list, owner)
  const by = (f) => (owner[f] == null ? null : refs[owner[f]])
  const lead = by('structure') || order[0].r
  const tag = (c, r) => ({ ...c, from: [refs.indexOf(r)] })
  // palette: ground, layers and lines from the structure ref, the inks whole from the ink ref, accents whole from the accent ref
  const layer = /^(ground|surface|surface-2|band|line|tone(-\d)?)$/
  const inkRef = [by('ink'), lead].find((r) => r?.palette?.some((c) => c.role === 'ink')) || lead
  const accRef = by('accent')
  const palette = normalise([
    ...lead.palette.filter((c) => layer.test(c.role)).map((c) => tag(c, lead)),
    ...inkRef.palette.filter((c) => /^ink(-soft)?$/.test(c.role)).map((c) => tag(c, inkRef)),
    ...(() => {
      if (!accRef) return []
      const mine = accRef.palette.filter((c) => /^accent/.test(c.role)).map((c) => tag(c, accRef))
      // a near-equal ref whose accent was as strong loses the tie but keeps its colour as the second accent:
      // at 50/50 a yellow that people know a source by should not vanish because the other ref was listed first
      const aS = strengths(accRef).accent
      const o = order.find(({ r, w, s }) => r !== accRef && w >= 0.4 && s.accent >= aS - 0.1 && s.accent > 0.5)
      const theirs = o && o.r.palette.find((c) => c.role === 'accent' && !(o.r.kind === 'url' && c.where === 'imagery'))
      if (!theirs || mine.some((c) => dist(c.rgb, theirs.rgb) < 0.08)) return mine
      return [...mine.filter((c) => c.role === 'accent'), { ...tag(theirs, o.r), role: 'accent-2' }]
    })(),
    // a band is a layer a person recognises (a black section on a white page): when the page ref has none, a ref at 30% or
    // more lends its own, if it still reads as inverted on this ground
    ...(() => {
      if (lead.palette.some((c) => c.role === 'band')) return []
      const g = lead.palette.find((c) => c.role === 'ground')
      const o = order.find(({ r, w }) => r !== lead && w >= 0.3 && r.kind === 'url' && r.palette.some((c) => c.role === 'band' && g && Math.abs(light(c.rgb) - light(g.rgb)) > 0.3))
      return o ? [tag(o.r.palette.find((c) => c.role === 'band'), o.r)] : []
    })(),
  ])
  // type: display and heading rows from the display ref, body, small, label and the second voice from the body ref; a mono from anyone
  const dispRef = by('display'), bodyRef = by('body')
  const type = [], fonts = {}
  const put = (t, r) => { type.push(t); if (r.fonts?.[t.fam]) fonts[t.fam] = r.fonts[t.fam] }
  const big = /^(display|heading|title(-\d)?|card-title(-\d)?)$/
  if (dispRef) for (const t of dispRef.type.filter((x) => big.test(x.role))) put(t, dispRef)
  if (bodyRef) for (const t of bodyRef.type.filter((x) => !big.test(x.role))) put(t, bodyRef)
  if (!type.some((t) => t.role === 'mono')) for (const { r } of order) { const m = r.type?.find((t) => t.role === 'mono'); if (m) { put(m, r); break } }
  // the measured roles in their order, then the outline's sizes from biggest down
  const ord = (r) => (/^(display|heading|title(-\d)?|card-title(-\d)?)$/.test(r.role) ? 0 : ROLE_ORDER.includes(r.role) ? ROLE_ORDER.indexOf(r.role) : /^lead/.test(r.role) ? 1.8 : 5.5)
  type.sort((a, b) => ord(a) - ord(b) || b.size - a.size)
  const shapeRef = by('shape'), moRef = by('motion'), scRef = by('scroll'), measRef = by('measure'), denRef = by('density')
  const mo = moRef?.motion, sc = scRef?.motion
  const motion = mo || sc ? {
    ...(mo ? { enter: enterTok(mo.enter), alt: mo.alt, hover: mo.hover, press: mo.press, load: mo.load, reveal: mo.reveal, hoverMoves: mo.hoverMoves, moments: mo.moments || [], loops: mo.loops || [], ambient: mo.ambient, from: hostOf(moRef.ref), intro: mo.intro, text: mo.text, hoverFx: mo.hoverFx, cursor: mo.cursor, trail: mo.trail, pageT: mo.pageT, blend: mo.blend, router: mo.router, header: mo.header, marquee: mo.marquee } : { moments: [] }),
    smooth: sc?.smooth || mo?.smooth || null,
    // canvas and video scenes are named whoever owns motion: the motion ref's, and the scroll ref's when it is another
    media: [...(mo?.media || []).map((v) => ({ ...v, from: hostOf(moRef.ref) })), ...(scRef && scRef !== moRef ? (sc?.media || []).map((v) => ({ ...v, from: hostOf(scRef.ref) })) : [])].slice(0, 4),
    scrub: sc?.scrub || [], pins: (sc?.pins || []).filter((p) => !p.track), scrollFrom: scRef ? hostOf(scRef.ref) : null,
  } : null
  const space = measRef || denRef ? { width: measRef?.space?.width ?? null, section: denRef?.space?.section ?? null, gap: denRef?.space?.gap ?? null } : null
  const ctrlRef = [accRef, lead, ...order.map((o) => o.r)].find((r) => r?.kind === 'url' && r.controls?.length)
  const blendMap = Object.fromEntries(FACETS.map((f) => [f, owner[f] == null ? null : hostOf(refs[owner[f]].ref)]))
  return {
    refs: order.map((o) => ({ ref: o.r.ref, kind: o.r.kind, nameHash: namesOf(o.r).filter((w) => !hostWords(o.r.ref).includes(w.toLowerCase())).map(nameHash), w: Math.round(o.w * 100), i: o.i, size: o.r.size, ground: o.r.ground, dark: o.r.dark, slug: o.r.slug, shots: o.r.shots, videoStart: o.r.videoStart ?? null, s: o.s, L: o.L })),
    lead: lead.ref, dark: lead.dark, blendMap, owner, diff: d, shared: FACETS.filter((f) => owner[f] != null && !own.includes(f)), palette, type, fonts,
    shape: shapeRef?.shape || null, space, motion, controls: ctrlRef?.controls || [], imagery: lead.imagery, look: lead.look || null,
    // the fuller profile describes one page whole: the structure ref's
    profile: lead.profile || null, profileFrom: lead.profile ? refs.indexOf(lead) : null,
  }
}
const ROLE_ORDER = ['display', 'heading', 'body', 'accent-face', 'small', 'label', 'mono']

/** per ref, its tokens grouped by facet: the canvas slider swaps these whole */
export const MOTION_TOK = /^--taste-(hover|ease|spring|enter|stagger|rise|moment-\d|scroll-lerp|scroll|intro-in|intro-out|slot|slot-in|slot-out|shuffle|shuffle-steps|scramble|cursor-lerp|trail-life|page|blend|marquee-speed|bar)$/
export const FACET_OF = (k) => /^--taste-(ground|surface|surface-2|band|line|tone(-\d)?)$/.test(k) ? 'structure' : /^--taste-ink(-soft)?$/.test(k) ? 'ink' : /^--taste-accent(-2)?$/.test(k) ? 'accent' : /^--taste-display$/.test(k) ? 'display' : /^--taste-(sans|mono|features|accent-face)$/.test(k) ? 'body' : /^--taste-(radius|radius-card|shadow)$/.test(k) ? 'shape' : MOTION_TOK.test(k) ? 'motion' : /^--taste-measure$/.test(k) ? 'measure' : /^--taste-(section|gap)$/.test(k) ? 'density' : null
export function facetVars(derived) {
  return derived.map((r) => {
    const one = blend([r], [1])
    const out = Object.fromEntries(FACETS.filter((f) => f !== 'scroll').map((f) => [f, {}]))
    for (const [k, v] of tokens(one)) { const f = FACET_OF(k); if (f) out[f][k] = v }
    return out
  })
}

/** :root tokens for taste.md and the canvas */
export function tokens(t) {
  const v = []
  const role = (r) => t.palette.find((c) => c.role === r)
  // with several refs, every value says where it came from
  const multi = (t.refs || []).length > 1
  const ff = (f) => (multi && t.blendMap?.[f] ? `, ${t.blendMap[f]}` : '')
  const src = (c) => (multi && c.from?.length ? `, ${hostOfRef(t.refs.find((r) => r.i === c.from[0])?.ref)}` : '')
  for (const r of ['ground', 'surface', 'surface-2', 'band', 'ink', 'ink-soft', 'line', 'accent', 'accent-2', 'tone', 'tone-2', 'tone-3']) { const c = role(r); if (c) v.push([`--taste-${r}`, c.css, `${Math.max(1, Math.round(c.share * 100))}%, ${c.where}${src(c)}`]) }
  const fam = (role) => t.type.find((x) => x.role === role)
  const face = (f) => (f ? t.fonts[f.fam]?.swap || f.fam : null)
  const monoStyle = fam('mono') || t.type.find((x) => t.fonts[x.fam]?.kind === 'mono')
  const disp = face(fam('display')), mono = face(monoStyle)
  const stack = (n, k) => `"${n}", ${k === 'mono' ? 'ui-monospace, monospace' : k === 'serif' ? 'Georgia, serif' : 'system-ui, sans-serif'}`
  const bodyS = fam('body') || t.type.find((x) => x.role !== 'display' && x.role !== 'heading') || t.type[0]
  const sansB = face(bodyS)
  if (sansB) v.push(['--taste-sans', stack(sansB, t.fonts[bodyS.fam]?.kind), swapNote(t.fonts[bodyS.fam]) + ff(fam('body') ? 'body' : 'display')])
  if (disp && disp !== sansB) v.push(['--taste-display', stack(disp, t.fonts[fam('display').fam]?.kind), swapNote(t.fonts[fam('display').fam]) + ff('display')])
  const voice = fam('accent-face')
  if (voice && face(voice) !== sansB) v.push(['--taste-accent-face', stack(face(voice), t.fonts[voice.fam]?.kind === 'sans' && !/,\s*serif\s*$/i.test(voice.stack || '') ? 'sans' : 'serif'), `${swapNote(t.fonts[voice.fam])}${voice.italic ? ' italic' : ''}, asides and quotes${ff('body')}`])
  if (mono && mono !== sansB) v.push(['--taste-mono', stack(mono, 'mono'), swapNote(t.fonts[monoStyle.fam])])
  const feat = bodyS?.features
  if (feat && t.fonts[bodyS.fam]?.kept) v.push(['--taste-features', feat, 'font-feature-settings on body'])
  if (t.shape) {
    v.push(['--taste-radius', t.shape.control + 'px', 'controls' + ff('shape')])
    if (t.shape.card !== t.shape.control) v.push(['--taste-radius-card', t.shape.card + 'px', 'cards, media' + ff('shape')])
    if (t.shape.shadow) v.push(['--taste-shadow', t.shape.shadow, shadowNote(t.shape.shadow) + ff('shape')])
  }
  if (t.space?.width) v.push(['--taste-measure', t.space.width + 'px', 'content width' + ff('measure')])
  if (t.space?.section) v.push(['--taste-section', t.space.section + 'px', 'between sections' + ff('density')])
  if (t.space?.gap) v.push(['--taste-gap', t.space.gap + 'px', 'between items' + ff('density')])
  const m = t.motion
  if (m?.hover) v.push(['--taste-hover', `${m.hover.ms}ms ${m.hover.ease}`, 'hover and state changes' + ff('motion')])
  if (m?.enter) {
    v.push(['--taste-ease', m.enter.easing.length > 80 ? 'var(--taste-spring)' : m.enter.easing, (m.enter.exact ? 'entrances, exact' : 'entrances, fitted') + ff('motion')])
    if (m.enter.easing.length > 80) v.push(['--taste-spring', compactEase(m.enter.easing), (m.enter.spring ? `spring ${m.enter.spring.stiffness}/${m.enter.spring.damping}/${m.enter.spring.mass} (stiffness/damping/mass)` : 'spring') + ' as linear()'])
    v.push(['--taste-enter', m.enter.duration + 'ms', 'entrance duration' + ff('motion')])
    if (m.enter.stagger) v.push(['--taste-stagger', m.enter.stagger + 'ms', 'between siblings'])
    if (m.enter.rise) v.push(['--taste-rise', m.enter.rise + 'px', 'entrance travel'])
  }
  ;(m?.moments || []).forEach((mo, k) => v.push([`--taste-moment-${k + 1}`, `${mo.duration}ms ${compactEase(mo.easing.css)}`, `${mo.what}${mo.easing.kind === 'spring' && mo.easing.stiffness ? `, spring ${mo.easing.stiffness}/${mo.easing.damping}/1 (stiffness/damping/mass)` : ''}${ff('motion')}`]))
  v.push(...motionXTokens(m, ff))
  return v
}
/** tokens for what the motion probes measured: smooth scroll, intro, hover slot and shuffle, text scramble, cursor, blend, bars */
export function motionXTokens(m, ff = () => '') {
  const v = []
  if (!m) return v
  const sm = m.smooth
  if (sm?.kind === 'lerp') v.push(['--taste-scroll-lerp', String(sm.lerp), `smooth scroll${sm.lib && sm.lib !== 'custom' ? ', ' + sm.lib : ''}, half the gap every ${sm.halfLife}ms`])
  else if (sm?.kind === 'duration') v.push(['--taste-scroll', `${sm.duration}ms ${sm.easing.css}`, `smooth scroll${sm.lib && sm.lib !== 'custom' ? ', ' + sm.lib : ''}, fitted`])
  const it = m.intro
  if (it?.inner?.[0]) v.push(['--taste-intro-in', `${it.inner[0].duration}ms ${it.inner[0].easing}`, `intro mark${it.inner[0].delay ? `, after ${it.inner[0].delay}ms` : ''}${ff('motion')}`])
  if (it?.leave?.duration) v.push(['--taste-intro-out', `${it.leave.duration}ms ${it.leave.easing?.css || 'linear'}`, `intro curtain ${it.leave.how}${it.leave.exact ? ', exact' : ', fitted'}${ff('motion')}`])
  const slot = (m.hoverFx || []).find((x) => x.slot)
  if (slot) {
    v.push(['--taste-slot', `${slot.slot.em}em`, `hover opens a ${slot.slot.px}px slot in ${slot.kinds.join(', ')}`])
    if (slot.in) v.push(['--taste-slot-in', `${slot.in.duration}ms ${slot.in.easing}`, `slot opening${slot.in.exact ? ', exact' : ', fitted'}`])
    if (slot.out) v.push(['--taste-slot-out', `${slot.out.duration}ms ${slot.out.easing}`, `slot closing${slot.out.exact ? ', exact' : ', fitted'}`])
  }
  const sh = (m.hoverFx || []).find((x) => x.text && x.text.kind === 'shuffle')
  if (sh) { v.push(['--taste-shuffle', `${sh.text.duration}ms`, `letters shuffle on hover, ${sh.text.interval}ms a step`]); v.push(['--taste-shuffle-steps', String(sh.text.steps), 'shuffle steps']) }
  const sc = (m.text || []).find((x) => x.kind === 'scramble') || (m.intro?.text?.kind === 'scramble' ? m.intro.text : null)
  if (sc) v.push(['--taste-scramble', `${sc.duration}ms`, `text scrambles in ${sc.steps} steps${sc.trigger ? ' on ' + sc.trigger : m.intro?.text === sc ? ' in the intro' : ''}`])
  if (m.pageT?.vt) v.push(['--taste-page', `${m.pageT.duration}ms ${m.pageT.easing}`, 'page transition, view transitions (exact)'])
  else if (m.pageT?.cover || m.pageT?.span) v.push(['--taste-page', `${m.pageT.to - m.pageT.from}ms`, 'page transition, from frames'])
  if (m.trail?.life) v.push(['--taste-trail-life', m.trail.life + 'ms', `cursor image trail, ${m.trail.n} pictures`])
  if (m.cursor && !m.cursor.lagless) v.push(['--taste-cursor-lerp', String(m.cursor.lerp), `cursor follower, half the gap every ${m.cursor.halfLife}ms, settles in ${m.cursor.settle}ms`])
  if (m.blend?.[0]) v.push(['--taste-blend', m.blend[0].mode, `mix-blend-mode on the ${m.blend[0].roles.join(' and ')}`])
  if (m.marquee?.[0]) v.push(['--taste-marquee-speed', String(m.marquee[0].speed), `marquee px per second, ${m.marquee[0].dir}ward`])
  if (m.header?.show) v.push(['--taste-bar', `${m.header.show.duration}ms ${compactEase(m.header.show.easing)}`, 'fixed header answering the scroll'])
  return v
}
const hostOfRef = (ref) => /^file:/.test(ref || '') ? String(ref).split('/').slice(-2, -1)[0] : (/^https?:\/\//.test(String(ref || '')) ? String(ref || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : String(ref || '').replace(/\/$/, '').replace(/\/index\.html?$/i, '').split('/').pop())
/** "1px ring 8% + 2px soft 4%": a shadow summarised, never cut mid-value */
/** a measured box-shadow in sensible numbers: whole pixels, halves under 2px (a 0.5px ring stays), alpha to 2 places.
 *  "0px 6.022px 5.559px" (a design tool's export) → "0px 6px 6px" */
export function roundShadow(sh) {
  const px = (v) => { const n = parseFloat(v), a = Math.abs(n); const r = a >= 2 ? Math.round(n) : Math.round(n * 2) / 2; return (Object.is(r, -0) ? 0 : r) + 'px' }
  return String(sh)
    .replace(/-?\d*\.?\d+px/g, px)
    .replace(/(rgba?\([^)]*,\s*)(0?\.\d+)\)/g, (m, a, al) => `${a}${+(+al).toFixed(2)})`)
}

export function shadowNote(sh) {
  const parts = String(sh).split(/,(?![^(]*\))/).map((x) => x.trim()).filter(Boolean)
  return parts.map((x) => {
    const c = x.match(/rgba?\([^)]+\)|#[0-9a-f]{3,8}/i)?.[0] || ''
    const a = c.startsWith('rgba') ? Math.round(parseFloat(c.split(',')[3]) * 100) + '%' : ''
    const n = (x.replace(c, '').match(/-?[\d.]+px/g) || []).map(parseFloat)
    const [, , blur = 0, spread = 0] = n
    const kind = /inset/.test(x) ? 'inset' : !blur && spread ? `${spread}px ring` : `${blur}px soft`
    return `${kind}${a ? ' ' + a : ''}`
  }).join(' + ')
}
const swapNote = (f) => (!f ? '' : f.kept ? f.swap : `${f.source}${f.system ? ' (system face)' : f.unmeasured ? ' (did not load)' : ''} → ${f.swap}`)

export { col, easingFn, bezier, median, oklab, fromOklab }
