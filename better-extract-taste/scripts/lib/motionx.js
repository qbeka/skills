// Motion the moves list cannot name, measured from what the page did: smooth scroll against one wheel turn, an intro curtain,
// text that rewrites itself, hover effects inside a row, cursor followers, marquees and blend modes. Pure: records in, numbers out.
import { fitCurve, median } from './fit.js'
import { channels } from './motion.js'

const r2 = (v) => Math.round(v * 100) / 100
const r3 = (v) => Math.round(v * 1000) / 1000

/** d(t) = D·e^(−λt) through [t ms, gap > 0] points: λ per ms and r² of the line through ln(gap) */
export function decay(pts) {
  const p = pts.filter(([, d]) => d > 0)
  if (p.length < 4) return null
  const xs = p.map(([t]) => t), ys = p.map(([, d]) => Math.log(d))
  const n = p.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n
  let sxy = 0, sxx = 0, syy = 0
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2 }
  if (!sxx || !syy) return null
  // the rate: the median slope over spans of four frames, so one late frame or a pixel of rounding does not tilt it
  const sl = []
  for (let i = 0; i + 4 < n; i++) if (xs[i + 4] > xs[i]) sl.push((ys[i] - ys[i + 4]) / (xs[i + 4] - xs[i]))
  return { lambda: sl.length >= 3 ? median(sl) : -sxy / sxx, r2: (sxy * sxy) / (sxx * syy), n }
}

/**
 * Smooth scroll from one wheel turn: the content's travel per frame after the wheel event. A native page lands within a few
 * frames; a lerp closes the gap by the same share every frame (Lenis: gap·e^(−lerp·60·t)); a duration scroller follows a curve.
 * @param lib  {lib, router} from SMOOTHLIB
 * @param rec  {s: [[t, scrollY, ...ref tops]], wheel} from WHEEL
 */
export function smoothOf(lib, rec, wheelPx = 360) {
  const named = lib?.lib || ''
  if (!rec || rec.wheel == null || rec.s.length < 6) return named ? { lib: named, measured: false } : null
  const rows = rec.s.filter((r) => r[0] >= rec.wheel - 20)
  const before = rec.s.filter((r) => r[0] < rec.wheel).at(-1) || rows[0]
  const cols = rows[0].length - 1
  // the content's travel: refs that moved (a transformed wrapper trails a jumping scrollY), the median of them, else scrollY
  const travel = (k) => rows.at(-1)[k] - before[k]
  const refs = Array.from({ length: cols - 1 }, (_, i) => i + 2).filter((k) => Math.abs(travel(k)) > 20)
  const k = refs.length ? refs.sort((a, b) => travel(a) - travel(b))[refs.length >> 1] : 1
  const D = travel(k)
  if (Math.abs(D) < 20) return named ? { lib: named, measured: false } : null
  const pts = rows.map((r) => ({ t: r[0] - rec.wheel, p: (r[k] - before[k]) / D }))
  const at = (f) => pts.find((q) => q.p >= f)?.t ?? null
  const t90 = at(0.9), t99 = pts.find((q, i) => pts.slice(i).every((x) => Math.abs(1 - x.p) * Math.abs(D) < 1))?.t ?? pts.at(-1).t
  const follows = k === 1 ? 'scrollY' : Math.abs(travel(1) - D) > Math.abs(D) * 0.3 ? 'transform' : 'scrollY'
  // landed within 120ms: the browser's own scroll
  if (t90 != null && t90 < 120 && !named) return null
  if (t90 != null && t90 < 120) return { lib: named, measured: true, native: true, travel: Math.round(D) }
  const dec = decay(pts.filter((q) => q.t > 0 && 1 - q.p < 0.9 && Math.abs(1 - q.p) * Math.abs(D) >= Math.max(3, Math.abs(D) * 0.02)).map((q) => [q.t, 1 - q.p]))
  const out = { lib: named || 'custom', measured: true, travel: Math.round(D), wheel: wheelPx, follows, t90: Math.round(t90 ?? t99), settle: Math.round(t99) }
  if (dec && dec.r2 > 0.97 && dec.lambda > 0) {
    // Lenis' lerp: the share of the gap closed per 60fps frame, as its damp() writes it
    return { ...out, kind: 'lerp', lerp: r3((dec.lambda * 1000) / 60), halfLife: Math.round(Math.log(2) / dec.lambda), r2: r3(dec.r2) }
  }
  // a duration scroller starts on the wheel: the curve and its length are fitted from there
  const f = fitCurve(pts.filter((q) => q.t >= 0), { t0: 0 })
  return { ...out, kind: 'duration', duration: Math.round(f.duration / 10) * 10, easing: { css: f.css, rmse: r3(f.rmse) } }
}

/**
 * A layer that follows the pointer with a lag. The pointer jumps (A → B, B → C); a follower covers the same distance, not
 * at once, and closes the gap like a lerp (gap·(1 − lerp) per frame) or a tween with a fixed duration.
 * @param rec {els: [{tag,w,h,blend}], s: [[t, mx, my, x0, y0, x1, y1, …]]} from CURSOR_OFF
 */
export function cursorOf(rec) {
  if (!rec || rec.s.length < 10 || !rec.els.length) return null
  const s = rec.s
  const jumps = []
  for (let i = 1; i < s.length; i++) { const dx = s[i][1] - s[i - 1][1], dy = s[i][2] - s[i - 1][2]; if (s[i - 1][1] >= 0 && Math.hypot(dx, dy) > 150) jumps.push(i) }
  let best = null
  rec.els.forEach((el, e) => {
    const cx = 3 + e * 2, cy = cx + 1
    const fits = []
    let lagless = 0
    let off = null
    jumps.forEach((j, n) => {
      const end = (jumps[n + 1] ?? s.length) - 1
      const a = s[j - 1], last = s[end]
      if (a[cx] == null || last[cx] == null || end - j < 8) return
      // where it is heading: where it came to rest, or (still moving when the window closed) the pointer plus the offset it
      // kept last time; a slow lerp has not landed after half a second
      const prev = s[end - 2]
      const rest = prev && prev[cx] != null && Math.hypot(last[cx] - prev[cx], last[cy] - prev[cy]) < 0.6
      const z = rest ? last : (() => { const o = off || [0, 0], q = [...last]; q[cx] = last[1] + o[0]; q[cy] = last[2] + o[1]; return q })()
      if (rest) off = [last[cx] - last[1], last[cy] - last[2]]
      const M = [s[j][1] - a[1], s[j][2] - a[2]], E = [z[cx] - a[cx], z[cy] - a[cy]]
      const m = Math.hypot(...M), d = Math.hypot(...E)
      if (d < m * 0.75 || d > m * 1.3 || (M[0] * E[0] + M[1] * E[1]) / (m * d) < 0.95) return
      // where it sits a frame after the jump: most of the way there already means no lag (a custom cursor drawn at the pointer)
      const prog = (r) => ((r[cx] - a[cx]) * E[0] + (r[cy] - a[cy]) * E[1]) / (d * d)
      if (prog(s[Math.min(end, j + 1)]) > 0.8) { lagless++; return }
      const pts = []
      for (let i = j; i <= end; i++) { const g = Math.hypot(z[cx] - s[i][cx], z[cy] - s[i][cy]); if (g <= d * 0.9 && g >= 1.5) pts.push([s[i][0] - s[j][0], g]) }
      const dec = decay(pts)
      const settle = (() => { for (let i = j; i <= end; i++) if (Math.hypot(z[cx] - s[i][cx], z[cy] - s[i][cy]) < 1) return s[i][0] - s[j][0]; return s[end][0] - s[j][0] })()
      if (dec && dec.lambda > 0) fits.push({ ...dec, settle: rest ? settle : null, offset: [Math.round(z[cx] - s[end][1]), Math.round(z[cy] - s[end][2])] })
    })
    const c = fits.length ? { el: e, lambda: median(fits.map((f) => f.lambda)), r2: median(fits.map((f) => f.r2)), settle: fits.some((f) => f.settle != null) ? median(fits.filter((f) => f.settle != null).map((f) => f.settle)) : null, offset: fits[0].offset, n: fits.length } : lagless ? { el: e, lagless: true, n: lagless } : null
    if (!c) return
    // among layers that follow alike, the one that blends or ignores the pointer and has a drawn size is the cursor
    const score = c.n * 10 + (c.lagless ? 0 : 5) + (el.blend !== 'normal' ? 3 : 0) + (el.pe === 'none' ? 1 : 0) + (el.w * el.h > 0 && el.w <= 160 ? 2 : 0)
    if (!best || score > best.score) best = { ...c, score }
  })
  if (!best) return null
  const el = rec.els[best.el]
  const base = { w: el.w <= 240 ? el.w : 0, h: el.h <= 240 ? el.h : 0, tag: el.tag, blend: el.blend !== 'normal' ? el.blend : null }
  if (best.lagless) return { ...base, lagless: true }
  // the share of the gap closed per 60fps frame (pos += (target − pos)·lerp)
  return { ...base, lerp: r3(1 - Math.exp(-best.lambda * (1000 / 60))), halfLife: Math.round(Math.log(2) / best.lambda), settle: best.settle == null ? Math.round(Math.log(500) / best.lambda) : Math.round(best.settle), r2: r3(best.r2), offset: best.offset }
}

// a scramble changes the letters themselves: symbols in a text that keeps most of its characters in place is a ticker
const KIND = (sh) => (sh.count ? 'count' : sh.prefix ? 'type' : (sh.scrambled || sh.anagram) && sh.sameLen ? (sh.restored || sh.anagram ? 'shuffle' : 'scramble') : sh.scrambled ? 'scramble' : 'swap')

/** a run of text changes on one element → steps, the time they take and the gap between them */
function textStep(x) {
  // steps land on a beat: the mean gap from the first change to the last. A shuffle whose last scramble and restore fall in the
  // same frame shows one change fewer than it ran, so every change (the restore too) counts as a step and the run lasts n beats
  const iv = x.n > 1 ? x.dur / (x.n - 1) : 0
  return { steps: x.n, duration: Math.round(iv * x.n), interval: Math.round(iv * 10) / 10 }
}

/** text effects that are not hovers: on load, inside the intro, while scrolling. Grouped by kind and trigger */
export function textFxOf(texts, win) {
  const inHover = (t) => (win.hover || []).some((h) => t >= h.t0 - 20 && t <= h.t1 + 50)
  const groups = new Map()
  for (const x of texts || []) {
    if (x.n < 3 || x.dur > 4000 || x.len < 2 || inHover(x.t0)) continue
    const kind = KIND(x)
    if (kind === 'swap') continue
    const trigger = x.cover ? 'intro' : x.t0 < win.scroll1 ? 'load' : 'scroll'
    const k = kind + ':' + trigger
    const g = groups.get(k) || { kind, trigger, runs: [] }
    g.runs.push(x)
    groups.set(k, g)
  }
  return [...groups.values()].map((g) => {
    const st = g.runs.map(textStep)
    const starts = g.runs.map((x) => x.t0).sort((a, b) => a - b), d = starts.slice(1).map((s, i) => s - starts[i]).filter((v) => v > 4)
    return { kind: g.kind, trigger: g.trigger, els: g.runs.length, steps: Math.round(median(st.map((x) => x.steps))), duration: Math.round(median(st.map((x) => x.duration))), interval: Math.round(median(st.map((x) => x.interval))), stagger: d.length >= 2 ? Math.round(median(d)) : 0, start: starts[0], symbols: g.runs.some((x) => x.symbols) }
  }).sort((a, b) => b.els * b.steps - a.els * a.steps).slice(0, 3)
}

const parseKey = (k) => { if (k === 'gone') return null; const [op, tf, clip, top, left, vis, disp] = k.split('|'); return { op: +op, tf, clip, top: +top, left: +left, vis, disp, c: channels(1, tf) } }

/**
 * An intro: the curtain that covered the first screen, how it left (fade, slide, wipe or cut) and when, what moved inside it,
 * and any text that scrambled on it. Null when nothing covered the page or the cover never left (a modal, a fixed backdrop).
 */
export function introOf(cover, anims, texts, vh = 900) {
  if (!cover || cover.gone == null || cover.gone - cover.t0 < 150 || !cover.s.length) return null
  const s = cover.s.map(([t, k]) => ({ t, v: parseKey(k) }))
  const first = s[0].v
  if (!first) return null
  const moved = s.find((q) => q.v && (Math.abs(q.v.op - first.op) > 0.02 || Math.abs(q.v.top - first.top) > 2 || Math.abs(q.v.left - first.left) > 2 || q.v.clip !== first.clip || Math.abs(q.v.c.s - first.c.s) > 0.01))
  const lastOn = [...s].reverse().find((q) => q.v && q.t < cover.gone) || s[0]
  // the leave starts at the last still sample; it ends where the curtain's samples stop (it is tracked past the moment it
  // stops covering), or at its last state before it was taken away
  const iMoved = moved ? s.indexOf(moved) : -1
  const startLeave = moved ? s[Math.max(0, iMoved - 1)].t < moved.t - 40 ? moved.t - 17 : s[Math.max(0, iMoved - 1)].t : cover.gone
  const end = [...s].reverse().find((q) => q.v)?.v
  const L = end || lastOn.v
  const how = !moved ? 'cut' : Math.abs(L.top - first.top) > vh * 0.3 ? (L.top < first.top ? 'slides up' : 'slides down') : Math.abs(L.left - first.left) > 200 ? (L.left < first.left ? 'slides left' : 'slides right') : L.clip !== first.clip && L.clip !== 'none' ? 'wipes' : L.op < first.op - 0.3 || (end == null && lastOn.v.op < first.op) ? 'fades' : end && end.disp === 'none' ? 'cut' : 'fades'
  const own = (anims || []).filter((a) => a.cover && (a.el === cover.el || a.panel) && Math.abs(((a.st ?? a.t) + (a.delay || 0)) - startLeave) < 300 && a.keyframes?.some((k) => k.opacity != null || k.transform != null || k.clipPath != null))
  let leave = { how, start: Math.round(startLeave), end: Math.round(cover.gone) }
  if (own.length) {
    const a = own.sort((x, y) => y.duration - x.duration)[0]
    leave = { ...leave, duration: Math.round(a.duration), easing: { css: a.easing, exact: true }, exact: true }
  } else if (moved) {
    // fitted from the curtain's own samples: opacity for a fade, its top or left for a slide
    const ch = how === 'fades' ? (v) => v.op : /up|down/.test(how) ? (v) => v.top : /left|right/.test(how) ? (v) => v.left : null
    const pts = ch ? s.filter((q) => q.v && q.t >= startLeave).map((q) => ({ t: q.t, p: (ch(q.v) - ch(first)) / ((ch(L) - ch(first)) || 1) })) : []
    if (pts.length >= 5) { const f = fitCurve([{ t: startLeave, p: 0 }, ...pts], { t0: startLeave }); leave = { ...leave, duration: Math.round(f.duration / 10) * 10, easing: { css: f.css, rmse: r3(f.rmse) } } } else leave.duration = Math.round(cover.gone - startLeave)
  }
  if (/slides/.test(how)) leave.px = Math.round(Math.abs(/up|down/.test(how) ? L.top - first.top : L.left - first.left))
  // a curtain in panels parts: the tracked panel's slide is one half of it
  if (cover.split && /slides/.test(how)) leave.how = `splits into ${cover.split.n} panels that part ${cover.split.side === 'side by side' ? 'sideways' : 'up and down'}, each`
  const inner = (anims || []).filter((a) => a.cover && !a.panel && a.el !== cover.el && a.duration >= 80 && a.iterations !== Infinity).map((a) => {
    const kf = a.keyframes || [], A = kf[0] || {}, B = kf.at(-1) || {}
    const ca = channels(A.opacity ?? 1, A.transform), cb = channels(B.opacity ?? 1, B.transform)
    const props = {}
    if (Math.abs(ca.o - cb.o) > 0.05) props.o = [r2(ca.o), r2(cb.o)]
    if (Math.abs(ca.s - cb.s) > 0.01) props.s = [r2(ca.s), r2(cb.s)]
    if (Math.abs(ca.ty - cb.ty) > 2) props.ty = [Math.round(ca.ty), Math.round(cb.ty)]
    if (Math.abs(ca.tx - cb.tx) > 2) props.tx = [Math.round(ca.tx), Math.round(cb.tx)]
    return { name: a.name, duration: Math.round(a.duration), delay: Math.round(a.delay || 0), easing: a.easing, props, t: Math.round((a.st ?? a.t)) }
  }).filter((a) => Object.keys(a.props).length).filter((a, i, all) => all.findIndex((b) => b.name === a.name && b.duration === a.duration) === i).slice(0, 3)
  const tx = (texts || []).filter((x) => x.cover && x.n >= 2 && KIND(x) !== 'swap')
  const text = tx.length ? (() => { const st = tx.map(textStep); return { kind: KIND(tx[0]), els: tx.length, steps: Math.round(median(st.map((x) => x.steps))), duration: Math.round(median(st.map((x) => x.duration))), interval: Math.round(median(st.map((x) => x.interval))) } })() : null
  return { fill: cover.fill, split: cover.split || null, shown: Math.round(cover.t0), total: Math.round(cover.gone), hold: Math.round(startLeave - cover.t0), leave, inner, text, words: cover.text > 0 }
}

/** the easing an animation record ran on: the keyframe curve when every interval shares it, else the effect's */
const easeOf = (a) => { const k = a.keyframes || []; const e = k[0]?.easing; return e && e !== 'linear' && k.slice(0, -1).every((x) => x.easing === e) ? e : a.easing }

/**
 * What one hover did inside its box: a part that opened from nothing (a slot), parts pushed aside to make room, parts that
 * moved or scaled, styles that changed, and text that shuffled. In and out are timed apart: exact when CSS ran them.
 * @param h    from HOV_END
 * @param anims every animation record (transitions the hover started are among them)
 */
export function hoverFxOf(h, kind, anims = []) {
  if (!h || !h.s?.length) return null
  const N = h.ids.length
  const rect = (row, k) => ({ x: row[1 + k * 4], y: row[2 + k * 4], w: row[3 + k * 4], h: row[4 + k * 4] })
  const rows = h.s, r0 = rows[0], tm = h.tm ?? h.t1
  const rm = rows.reduce((b, r) => (Math.abs(r[0] - tm) < Math.abs(b[0] - tm) ? r : b), rows[0])
  const rEnd = rows.at(-1)
  const out = { kind }
  // a slot: a part 0–4px wide (or tall) at rest that opens
  let slot = null
  for (let k = 1; k < N; k++) {
    const a = rect(r0, k), b = rect(rm, k)
    if (a.w <= 4 && b.w - a.w >= 8) { if (!slot || b.w > slot.w) slot = { k, axis: 'x', w: b.w, h: b.h } }
    else if (a.h <= 4 && b.h - a.h >= 8 && !slot) slot = { k, axis: 'y', w: b.w, h: b.h }
  }
  // parts pushed aside: moved sideways, same width, not inside the slot
  const pushed = []
  for (let k = 1; k < N; k++) {
    if (slot && k === slot.k) continue
    const a = rect(r0, k), b = rect(rm, k)
    if (Math.abs(b.x - a.x) >= 3 && Math.abs(b.w - a.w) < 3 && a.w > 4) pushed.push(Math.round(b.x - a.x))
  }
  const win = (a, from, to) => { const t = (a.st ?? a.t) + (a.delay || 0) * 0; return t >= from - 20 && t < to }
  const timing = (id, from, to, prop) => {
    const a = anims.filter((x) => x.el === id && win(x, from, to) && x.duration > 0 && (!prop || x.keyframes?.some((k) => k[prop] != null))).sort((p, q) => q.duration - p.duration)[0]
    return a ? { duration: Math.round(a.duration), easing: easeOf(a), delay: Math.round(a.delay || 0), exact: true } : null
  }
  const fitSize = (k, from, to, key) => {
    const pts = rows.filter((r) => r[0] >= from && r[0] <= to).map((r) => ({ t: r[0], v: rect(r, k)[key] }))
    if (pts.length < 5) return null
    const v0 = pts[0].v, v1 = pts.at(-1).v
    if (Math.abs(v1 - v0) < 4) return null
    const f = fitCurve(pts.map((q) => ({ t: q.t, p: (q.v - v0) / (v1 - v0) })))
    return f.rmse < 0.06 ? { duration: Math.round(f.duration / 10) * 10, easing: f.css, rmse: r3(f.rmse), exact: false } : null
  }
  if (slot) {
    const id = h.ids[slot.k], key = slot.axis === 'x' ? 'w' : 'h', prop = slot.axis === 'x' ? 'width' : 'height'
    const fs = h.fs[slot.k] || h.scopeFs || 16
    out.slot = { axis: slot.axis, px: Math.round(slot.axis === 'x' ? slot.w : slot.h), em: r2((slot.axis === 'x' ? slot.w : slot.h) / fs), tall: Math.round(slot.axis === 'x' ? slot.h : slot.w) }
    out.in = timing(id, h.t0, tm, prop) || fitSize(slot.k, h.t0, tm, key)
    out.out = timing(id, tm, h.t1 + 50, prop) || fitSize(slot.k, tm, h.t1, key)
    if (pushed.length) out.pushed = { left: pushed.filter((d) => d < 0).length, right: pushed.filter((d) => d > 0).length, px: Math.round(median(pushed.map(Math.abs))) }
  }
  // parts that moved or scaled by transform, and the box's own style changes
  const moves = []
  for (let k = 0; k < N; k++) {
    const a = h.rest[k], b = h.over[k]
    if (!a || !b) continue
    if (a.transform !== b.transform) {
      const ca = channels(a.opacity, a.transform), cb = channels(b.opacity, b.transform), props = {}
      if (Math.abs(cb.tx - ca.tx) >= 2) props.tx = [Math.round(ca.tx), Math.round(cb.tx)]
      if (Math.abs(cb.ty - ca.ty) >= 2) props.ty = [Math.round(ca.ty), Math.round(cb.ty)]
      if (Math.abs(cb.s - ca.s) >= 0.01) props.s = [r3(ca.s), r3(cb.s)]
      if (Math.abs(cb.r - ca.r) >= 1) props.r = [Math.round(ca.r), Math.round(cb.r)]
      if (Object.keys(props).length) moves.push({ part: k === 0 ? 'box' : k === h.target ? 'target' : h.tags[k], img: /^(img|picture|video)$/.test(h.tags[k]), props, in: timing(h.ids[k], h.t0, tm, 'transform'), out: timing(h.ids[k], tm, h.t1 + 50, 'transform') })
    }
  }
  if (moves.length) out.moves = moves.slice(0, 3)
  const style = {}
  for (const k of [0, h.target].filter((x, i, a) => x >= 0 && a.indexOf(x) === i)) {
    const a = h.rest[k], b = h.over[k]
    if (!a || !b) continue
    for (const p of ['color', 'backgroundColor', 'opacity', 'letterSpacing', 'textDecorationLine', 'fontStyle', 'filter', 'boxShadow', 'borderTopColor', 'clipPath']) if (a[p] !== b[p] && style[p] == null) style[p] = [a[p], b[p]]
  }
  if (Object.keys(style).length) {
    out.style = style
    const id = h.ids[h.target >= 0 ? h.target : 0]
    out.styleIn = timing(id, h.t0, tm) || timing(h.ids[0], h.t0, tm)
    out.styleOut = timing(id, tm, h.t1 + 50) || timing(h.ids[0], tm, h.t1 + 50)
  }
  // text shuffled on the way in (several steps that end on the words it started with)
  const tx = (h.texts || []).filter((x) => x.n >= 2 && !x.afterLeave && x.len >= 2)
  if (tx.length) {
    const st = tx.map(textStep)
    out.text = { kind: KIND(tx[0]), els: tx.length, steps: Math.round(median(st.map((x) => x.steps))), duration: Math.round(median(st.map((x) => x.duration))), interval: Math.round(median(st.map((x) => x.interval))), restored: tx.every((x) => x.restored) }
  }
  void rEnd
  return out.slot || out.moves || out.style || out.text ? out : null
}

/**
 * Marquees: a track wider than the screen on an endless translate. A CSS loop gives its distance and duration exactly; a
 * script-driven one (rAF) its speed from the samples.
 */
export function marqueeOf(raw, desc, vw = 1440, continuous = new Set()) {
  const out = []
  for (const a of raw.anims || []) {
    if (a.iterations !== Infinity || !a.keyframes?.length) continue
    const A = a.keyframes[0], B = a.keyframes.at(-1)
    const d = desc[a.el] || {}
    // a percentage resolves against the element's own width
    const pct = (k) => { const m = String(k.traw || '').match(/translate(?:X|3d)?\(\s*(-?[\d.]+)%/); return m ? (+m[1] / 100) * (d.w || 0) : null }
    const xa = pct(A) ?? channels(1, A.transform, A.translate).tx, xb = pct(B) ?? channels(1, B.transform, B.translate).tx
    const dist = Math.abs(xb - xa)
    if (dist < 80 || !(d.w >= vw * 0.9 || (d.cx && d.cx.length >= 3))) continue
    out.push({ source: 'css', dir: xb < xa ? 'left' : 'right', px: Math.round(dist), loop: Math.round(a.duration), speed: Math.round((dist / a.duration) * 1000), w: d.w, y: d.y })
  }
  for (const tr of raw.tracks || []) {
    if (!continuous.has(tr.el)) continue
    const d = desc[tr.el] || {}
    if (!(d.w >= vw * 0.9)) continue
    const s = tr.s.map(([t, , k]) => [t, channels(...k.split('|')).tx])
    if (s.length < 20) continue
    // speed from frame-to-frame steps, ignoring the wrap-around jump
    const steps = s.slice(1).map((q, i) => [(q[1] - s[i][1]), q[0] - s[i][0]]).filter(([dx, dt]) => dt > 0 && Math.abs(dx) < d.w * 0.25)
    const v = median(steps.map(([dx, dt]) => dx / dt))
    const agree = steps.filter(([dx, dt]) => Math.sign(dx / dt) === Math.sign(v) && Math.abs(dx / dt - v) < Math.abs(v) * 0.5).length / (steps.length || 1)
    if (Math.abs(v) * 1000 < 8 || agree < 0.7) continue
    out.push({ source: 'script', dir: v < 0 ? 'left' : 'right', speed: Math.round(Math.abs(v) * 1000), w: d.w, y: d.y })
  }
  return out.filter((m, i, a) => a.findIndex((x) => Math.abs(x.y - m.y) < 40) === i).slice(0, 3)
}

/** blend modes worth naming: the header, a title or a cursor that inverts what passes under it */
export function blendOf(list) {
  // an inversion (difference, exclusion) on anything; another mode only on a header, a title or a cursor
  const out = (list || []).filter((b) => b.role !== 'media' && b.role !== 'shape' && (/difference|exclusion/.test(b.mode) || /header|title|cursor/.test(b.role)))
  const by = new Map()
  for (const b of out) { const k = b.mode; const g = by.get(k) || { mode: k, roles: [] }; if (!g.roles.includes(b.role)) g.roles.push(b.role); by.set(k, g) }
  return [...by.values()].sort((a, b) => b.roles.length - a.roles.length)
}

/** one line per kind of hover effect, merged across the targets that share it */
export function hoverSummary(list) {
  const out = []
  for (const fx of (list || []).filter(Boolean)) {
    const sig = [fx.slot ? 'slot' + fx.slot.em : '', fx.text ? 'text' + fx.text.steps + ':' + fx.text.duration : '', fx.moves ? 'mv' + fx.moves.map((m) => Object.keys(m.props).join()).join() : ''].join('|')
    const o = out.find((x) => x.sig === sig && sig !== '||')
    if (o) { if (!o.kinds.includes(fx.kind)) o.kinds.push(fx.kind); o.n++; continue }
    out.push({ ...fx, sig, kinds: [fx.kind], n: 1 })
  }
  return out.filter((x) => x.slot || x.text || x.moves).slice(0, 4).map(({ sig, ...x }) => x)
}

/** An image trail from TRAIL_OFF: 3 or more pictures came on near the sweeping pointer. Their size and how long each stays. */
export function trailOf(rec) {
  const on = (rec || []).filter((x) => x.w >= 24)
  if (on.length < 3) return null
  const life = on.map((x) => x.life).filter((x) => x != null)
  return { n: on.length, w: Math.round(median(on.map((x) => x.w))), h: Math.round(median(on.map((x) => x.h))), life: life.length >= 2 ? Math.round(median(life) / 10) * 10 : null, added: on.filter((x) => x.added).length }
}

/** A page transition from PT_OFF: view-transition animations (exact), or an overlay that covered the screen between pages. */
export function pageTOf(rec) {
  if (!rec) return null
  if (rec.reload) return { reload: true }
  const vt = (rec.vt || []).filter((a) => a.duration > 0)
  if (vt.length) { const a = vt.sort((x, y) => y.duration + y.delay - x.duration - x.delay)[0]; return { vt: true, duration: a.duration + a.delay, easing: a.easing, n: vt.length } }
  const c = rec.cover || []
  if (c.length >= 2) return { cover: c[0][1], from: c[0][0], to: c.at(-1)[0], url: rec.url }
  // the containers moved (old page out, new page in): the span from the first change to the last
  const ch = (rec.ch || []).filter((t) => t > 0 && t < 2100)
  if (ch.length >= 3) return { span: true, from: ch[0], to: ch.at(-1) }
  // otherwise the moment the page changed: the containers' last change, else the address (pushState comes first, so it says little)
  return ch.length ? { swap: true, url: ch.at(-1) } : rec.url != null ? { swap: true, url: rec.url } : null
}
