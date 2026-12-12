// Raw motion records → moments: load sequence, scroll-in reveal, hover, scrubs, pins, loops.
import { fitCurve, easingFn, median } from './fit.js'
import { marqueeOf } from './motionx.js'

const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d)

// a build tool's hash: "kVRdyW", "x7Yz2", "1a2b3", "E0kJGG", "sc-AxjAm" (a readable word is lower or camelCase, without digits)
const HASHY = (t) => /^\d+$/.test(t) || (t.length >= 4 && /\d/.test(t) && /[a-z]/i.test(t)) || (t.length >= 5 && /[a-z]/.test(t) && /[A-Z]{2}|[A-Z]$|^[a-z][A-Z]/.test(t)) || /^(sc|css|jsx|emotion|svelte)-/.test(t) || (t.length >= 5 && !/[aeiouy]/i.test(t))
/**
 * an animation or keyframes name without its CSS-module or styled-components hash: the readable part stays
 * ("kVRdyW_shimmer" → shimmer, "Hero_shimmer__x7Yz2" → shimmer, "page-module__E0kJGG__shimmer" → shimmer, "_shimmer_1a2b3_45" → shimmer,
 * "fade_in_up" → fade_in_up, a name that is all hash → '')
 */
export function animName(name) {
  const s = String(name || '').trim()
  if (!s || /^(none|auto)$/.test(s)) return ''
  // transitions record the property they move: never a hash
  if (/^[a-z-]+$/.test(s)) return s
  if (s.includes('__')) {
    // [name]_[local]__[hash] (Next, css-loader) and [name]-module__[hash]__[local] (Turbopack)
    const seg = s.split('__'), parts = seg.filter((p) => p && !HASHY(p) && !/-module$|^module$/.test(p))
    const last = parts.at(-1)
    if (!last) return ''
    // the first segment of [name]_[local]__[hash] carries the file's name in front
    return animName(last === seg[0] && last.includes('_') ? last.slice(last.indexOf('_') + 1) : last)
  }
  const bits = s.split(/[_]/)
  if (!bits.some((b) => b && HASHY(b))) return HASHY(s) ? '' : s
  const words = bits.filter((b) => b && !HASHY(b))
  return words.join('_')
}

/** matrix()/matrix3d() + individual translate/scale/rotate → channels */
export function channels(op, tf, tr, sc, ro, filter, clip) {
  const c = { o: num(op, 1), tx: 0, ty: 0, s: 1, r: 0, blur: 0, clip: 0 }
  if (tf && tf !== 'none') {
    const m = tf.match(/matrix(3d)?\(([^)]+)\)/)
    if (m) {
      const v = m[2].split(',').map(Number)
      const [a, b, e, f] = m[1] ? [v[0], v[1], v[12], v[13]] : [v[0], v[1], v[4], v[5]]
      c.tx += e; c.ty += f; c.s *= Math.hypot(a, b); c.r += (Math.atan2(b, a) * 180) / Math.PI
    }
  }
  if (tr && tr !== 'none') { const p = tr.split(/\s+/).map(parseFloat); c.tx += p[0] || 0; c.ty += p[1] || 0 }
  if (sc && sc !== 'none') c.s *= parseFloat(sc) || 1
  if (ro && ro !== 'none') c.r += parseFloat(ro) || 0
  if (filter && filter !== 'none') { const b = filter.match(/blur\(([\d.]+)px\)/); if (b) c.blur = +b[1] }
  if (clip && clip !== 'none') { const n = (clip.match(/inset\(([^)]+)\)/) || [, ''])[1].split(/\s+/).map(parseFloat).filter(Number.isFinite); c.clip = n.length ? Math.max(...n) : 0 }
  return c
}
const fromKey = (k) => { const [op, tf, tr, sc, ro, fi, cl] = k.split('|'); return channels(op, tf, tr, sc, ro, fi, cl) }
const SCALE = { o: 1, tx: 40, ty: 40, s: 0.1, r: 10, blur: 8, clip: 40 }
const MIN = { o: 0.08, tx: 3, ty: 3, s: 0.015, r: 1.5, blur: 1, clip: 3 }
const CH = Object.keys(SCALE)
function dominant(a, b) {
  let best = null, bv = 0
  for (const k of CH) { const v = Math.abs(b[k] - a[k]) / SCALE[k]; if (Math.abs(b[k] - a[k]) >= MIN[k] && v > bv) { bv = v; best = k } }
  return best
}
const props = (a, b) => { const o = {}; for (const k of CH) if (Math.abs(b[k] - a[k]) >= MIN[k]) o[k] = [round(k, a[k]), round(k, b[k])]; return o }
const round = (k, v) => (k === 'o' || k === 's' ? Math.round(v * 1000) / 1000 : Math.round(v * 10) / 10)

/** split one sampled track into moves (pre-sample, frames, hold) */
function movesOf(track) {
  const out = []
  let cur = null
  const s = track.s
  for (let i = 0; i < s.length; i++) {
    const [t, sy, k] = s[i]
    if (!cur) { cur = [[t, sy, k]]; continue }
    const prev = cur[cur.length - 1]
    if (k === prev[2] || t - prev[0] > 180) {
      if (k === prev[2]) cur.push([t, sy, k])
      if (cur.length >= 3) out.push(cur)
      cur = k === prev[2] ? null : [[t, sy, k]]
      continue
    }
    cur.push([t, sy, k])
  }
  if (cur && cur.length >= 3) out.push(cur)
  return out.map((m) => {
    const ch = m.map(([t, sy, k]) => ({ t, sy, c: fromKey(k) }))
    const a = ch[0].c, b = ch[ch.length - 1].c, d = dominant(a, b)
    return { el: track.el, t0: ch[0].t, t1: ch[ch.length - 1].t, sy0: ch[0].sy, sy1: ch[ch.length - 1].sy, ch, dom: d, props: d ? props(a, b) : {} }
  }).filter((m) => m.dom)
}

function kfChannels(k) { return channels(k.opacity ?? 1, k.transform, k.translate, k.scale, k.rotate, k.filter, k.clipPath) }

/** an exact animation record → move */
function exactMove(a) {
  const kf = a.keyframes
  const first = kf[0], last = kf[kf.length - 1]
  const A = kfChannels(first), B = kfChannels(last)
  const d = dominant(A, B)
  const colour = ['backgroundColor', 'color', 'boxShadow'].filter((p) => first[p] != null && last[p] != null && first[p] !== last[p])
  if (!d && !colour.length) return null
  // keyframe easing drives each interval: when every interval uses one curve (or the moving channel skips the middle keyframes), that is the curve
  const inner = kf.slice(0, -1).map((k) => k.easing)
  const skips = kf.slice(1, -1).every((k) => k.transform == null && k.translate == null && k.scale == null)
  const easing = first.easing && first.easing !== 'linear' && (inner.every((e) => e === first.easing) || (skips && d && d !== 'o')) ? first.easing : a.easing
  return {
    el: a.el, exact: true, type: a.type, name: a.name, phase: a.phase, t0: (a.st ?? a.t) + a.delay, delay: a.delay, duration: Math.round(a.duration), easing: { css: easing, kind: /linear\(/.test(easing) ? 'linear()' : 'css', exact: true },
    dom: d, props: d ? props(A, B) : {}, colour, iterations: a.iterations, timeline: a.timeline, range: a.range, sy0: a.sy, keyframes: kf,
  }
}

function fitMove(m) {
  const a = m.ch[0].c[m.dom], b = m.ch[m.ch.length - 1].c[m.dom]
  const pts = m.ch.map((q) => ({ t: q.t, p: (q.c[m.dom] - a) / (b - a || 1) }))
  const f = fitCurve(pts)
  const dur = Math.round(f.duration / 10) * 10
  const samples = pts.map((q) => [+((q.t - f.start) / f.duration).toFixed(3), +q.p.toFixed(3)]).filter((q) => q[0] >= -0.05 && q[0] <= 1.15)
  return { el: m.el, exact: false, t0: f.start, duration: dur, easing: { css: f.css, kind: f.kind, bezier: f.bezier, stiffness: f.stiffness, damping: f.damping, rmse: +f.rmse.toFixed(4), n: f.n, samples: thin(samples, 36) }, dom: m.dom, props: m.props, sy0: m.sy0 }
}
const thin = (a, n) => (a.length <= n ? a : Array.from({ length: n }, (_, i) => a[Math.round((i * (a.length - 1)) / (n - 1))]))

/** group moves that start close together and look alike; returns patterns with stagger */
function patterns(moves, desc) {
  const groups = []
  for (const m of [...moves].sort((a, b) => a.t0 - b.t0)) {
    const sig = m.dom + ':' + Object.keys(m.props).sort().join(',') + ':' + Object.entries(m.props).map(([k, v]) => k + Math.round(v[0] / (MIN[k] * 2))).join(',')
    let g = groups.find((g) => g.sig === sig && m.t0 - g.last < 700 && Math.abs(m.duration - g.dur) < Math.max(120, g.dur * 0.35))
    if (!g) { g = { sig, members: [], last: m.t0, dur: m.duration }; groups.push(g) }
    g.members.push(m); g.last = m.t0
  }
  return groups.map((g) => {
    const ms = g.members
    const starts = ms.map((m) => m.t0)
    const deltas = starts.slice(1).map((s, i) => s - starts[i]).filter((d) => d > 4)
    const st = median(deltas)
    const spread = deltas.length ? Math.sqrt(deltas.reduce((s, d) => s + (d - st) ** 2, 0) / deltas.length) / (st || 1) : 1
    const best = ms.find((m) => m.exact) ?? [...ms].sort((a, b) => (b.easing.n || 0) - (a.easing.n || 0))[0]
    const pm = {}
    for (const k of Object.keys(best.props)) pm[k] = [median(ms.map((m) => (m.props[k] || best.props[k])[0])), median(ms.map((m) => (m.props[k] || best.props[k])[1]))].map((v) => round(k, v))
    const area = ms.reduce((s, m) => s + ((desc[m.el]?.w || 100) * (desc[m.el]?.h || 40)) / 1e4, 0)
    return {
      ...splitOf(ms.map((m) => desc[m.el])),
      members: ms.length, stagger: ms.length >= 3 && st >= 15 && spread < 0.7 ? Math.round(st / 5) * 5 : 0,
      duration: Math.round(median(ms.map((m) => m.duration)) / 10) * 10, easing: best.easing, exact: !!best.exact, dom: best.dom, props: pm,
      start: Math.round(starts[0]), score: ms.length * Math.sqrt(area + 1) * (Math.abs(pm[best.dom]?.[1] - pm[best.dom]?.[0]) / SCALE[best.dom] || 0.5),
      els: ms.slice(0, 12).map((m) => ({ el: m.el, t: Math.round(m.t0 - starts[0]), ...(desc[m.el] ? { tag: desc[m.el].tag, text: desc[m.el].text, x: desc[m.el].x, y: desc[m.el].y, w: desc[m.el].w, h: desc[m.el].h, fs: desc[m.el].fs, img: desc[m.el].img, cx: desc[m.el].cx } : {}) })),
    }
  }).sort((a, b) => b.score - a.score)
}

/**
 * Text split into pieces that move one after another: letters, words or lines. Many small inline boxes that share a font size;
 * masked when each sits in a clipped parent (a line rising out of its own row).
 */
export function splitOf(ds) {
  const d = ds.filter(Boolean)
  if (d.length < 4 || d.length < ds.length * 0.8) return {}
  const txt = d.map((x) => (x.text || '').trim())
  if (txt.filter(Boolean).length < d.length * 0.7) return {}
  const fs = median(d.map((x) => x.fs || 16)), len = median(txt.map((t) => t.length)), h = median(d.map((x) => x.h || 0)), w = median(d.map((x) => x.w || 0))
  if (d.some((x) => x.img) || h > fs * 2.6) return {}
  const split = len <= 2 && w <= fs * 1.4 ? 'letters' : !txt.some((t) => /\s/.test(t)) && len <= 24 && (d.filter((x) => x.inl).length >= d.length * 0.5 || w < fs * 10) ? 'words' : w >= fs * 6 && h <= fs * 2 ? 'lines' : ''
  return split ? { split, masked: d.filter((x) => x.ov).length >= d.length * 0.6 } : {}
}

/**
 * @param raw {anims, tracks, desc}  from EXPORT()
 * @param win {scroll1, scroll2:[t0,t1], hover:[{i,t0,t1}], stops}
 */
export function analyse(raw, win, sections = []) {
  const desc = raw.desc || {}
  const exact = mergeSame(raw.anims.map(exactMove).filter(Boolean))
  const loops = exact.filter((m) => m.iterations === Infinity && m.timeline === 'DocumentTimeline')
  const scrollTl = exact.filter((m) => m.timeline && /Scroll|View/.test(m.timeline))
  const timed = exact.filter((m) => m.iterations !== Infinity && m.timeline === 'DocumentTimeline' && m.duration >= 60)
  const exactEls = new Set(exact.map((m) => m.el))
  const inHover = (t) => win.hover.some((h) => t >= h.t0 - 20 && t <= h.t1)
  const phaseOf = (t) => (inHover(t) ? 'hover' : t < win.scroll1 ? 'load' : t < win.scroll2[0] ? 'scroll1' : t <= win.scroll2[1] ? 'scroll2' : 'idle')

  // sampled moves
  const sampled = []
  const continuous = new Set(), longRun = new Set()
  for (const tr of raw.tracks) {
    if (desc[tr.el]?.loop) continue
    const ms = movesOf(tr)
    for (const m of ms) {
      const ph = phaseOf(m.t0)
      if (m.t1 - m.t0 > 2600) longRun.add(tr.el)
      if (ph === 'load' && m.t1 - m.t0 > 2600) { continuous.add(tr.el); continue }
      m.phase = ph
      sampled.push(m)
    }
  }
  const timeBased = sampled.filter((m) => (m.phase === 'load' || m.phase === 'scroll1' || m.phase === 'hover') && Math.abs(m.sy1 - m.sy0) < 2 && !exactEls.has(m.el) && m.ch.length >= 6 && m.t1 - m.t0 >= 80)
    .map((m) => ({ ...fitMove(m), phase: m.phase })).filter((m) => m.easing.rmse < 0.04 && m.duration >= 80 && m.duration <= 2500)
  // the hover pass scrolls to its targets: what that scrolling starts is not a hover, a loop or an entrance
  const exactTimed = timed.map((m) => ({ ...m, phase: inHover(m.t0) ? 'hover' : m.phase === 'scroll2' ? 'scroll1' : m.phase })).filter((m) => m.phase !== 'hx')
  const all0 = [...exactTimed.filter((m) => m.dom), ...timeBased]
  // a fixed or sticky bar that moves while the page scrolls (a header that hides going down, a bar that fades in off the top)
  // answers the scroll: never a loop, never an entrance
  const byScroll = all0.filter((m) => m.phase !== 'hover' && m.phase !== 'load' && desc[m.el]?.fx && (desc[m.el].y ?? 0) < 200 && (desc[m.el].w ?? 0) > (win.vw || 1440) * 0.5)
  const all = all0.filter((m) => !byScroll.includes(m))
  const barEls = new Set(byScroll.map((m) => m.el))
  // ambient: moves nobody triggered. Off screen when they ran (a ticker scrolled past), on a long timer, or the same move again
  // on the same element (a cycle). They are loops, never the entrance and never a moment.
  const stops = win.stops || []
  const syAt = (t) => { if (t < win.scroll1) return 0; if (t >= win.scroll2[0] && t <= win.scroll2[1]) return null; if (t > win.scroll2[1]) return 0; let y = 0; for (const st of stops) if (st.t <= t) y = st.y; return y }
  const onScreen = (m) => { const d = desc[m.el]; if (!d || d.fx) return true; const sy = syAt(m.t0); if (sy == null) return true; const top = d.y - sy; return d.h > 0 && top < (win.vh || 900) + 120 && top + d.h > -120 }
  const again = new Map()
  const key = (m) => m.el + ':' + m.dom + ':' + Math.round(m.duration / 100)
  for (const m of all) if (m.phase !== 'hover') again.set(key(m), (again.get(key(m)) || 0) + 1)
  const cycle = (m) => m.phase !== 'hover' && ((m.delay || 0) >= 2500 || m.duration > 3000 || again.get(key(m)) > 1)
  // off screen when it ran: nobody saw it (a load-in below the fold), so it is neither an entrance nor a loop
  // and only what a person could see when it moved: never a closed menu, an aria-hidden copy or an empty 12px row
  const unseen = new Set([...raw.anims.filter((a) => a.vis === 0).map((a) => a.el), ...raw.tracks.filter((tr) => tr.vis === 0).map((tr) => tr.el)])
  const seen = new Set([...raw.anims.filter((a) => a.vis !== 0).map((a) => a.el)])
  const visible = (m) => !unseen.has(m.el) || seen.has(m.el)
  const calm = all.filter((m) => !cycle(m) && (m.phase === 'hover' || (onScreen(m) && visible(m))))
  const cycles = patterns(all.filter(cycle), desc).slice(0, 3)
  const loadP = patterns(calm.filter((m) => m.phase === 'load' && m.t0 < 5000), desc)
  const revealP = patterns(calm.filter((m) => m.phase === 'scroll1'), desc)
  const revealers = new Set(all.filter((m) => m.phase === 'scroll1').map((m) => m.el))

  // scrubs: values that follow scroll in the fine pass
  const scrub = []
  for (const tr of raw.tracks) {
    if (revealers.has(tr.el) || continuous.has(tr.el) || desc[tr.el]?.loop || barEls.has(tr.el)) continue
    const s = tr.s.filter(([t]) => t >= win.scroll2[0] && t <= win.scroll2[1]).map(([t, sy, k]) => ({ t, sy, c: fromKey(k) }))
    if (s.length < 6) continue
    const a = s[0].c, b = s[s.length - 1].c
    for (const k of CH) {
      const vals = s.map((q) => q.c[k]), lo = Math.min(...vals), hi = Math.max(...vals)
      if (hi - lo < MIN[k] * 3) continue
      const sys = s.map((q) => q.sy)
      const r = corr(sys, vals)
      if (Math.abs(r) < 0.8) continue
      const i0 = vals.findIndex((v) => Math.abs(v - vals[0]) > (hi - lo) * 0.02), i1 = vals.length - 1 - [...vals].reverse().findIndex((v) => Math.abs(v - vals.at(-1)) > (hi - lo) * 0.02)
      const syFrom = sys[Math.max(0, i0 - 1)], syTo = sys[Math.min(sys.length - 1, i1 + 1)]
      if (syTo - syFrom < 80) continue
      const v0 = vals[Math.max(0, i0 - 1)], v1 = vals[Math.min(vals.length - 1, i1 + 1)]
      scrub.push({
        el: tr.el, ch: k, from: round(k, v0), to: round(k, v1), syFrom: Math.round(syFrom), syTo: Math.round(syTo), rate: +((v1 - v0) / (syTo - syFrom)).toFixed(3),
        score: (Math.abs(v1 - v0) / SCALE[k]) * Math.sqrt(((desc[tr.el]?.w || 100) * (desc[tr.el]?.h || 50)) / 1e4),
        samples: thin(s.filter((q) => q.sy >= syFrom && q.sy <= syTo).map((q) => [+((q.sy - syFrom) / (syTo - syFrom)).toFixed(3), +((q.c[k] - v0) / (v1 - v0 || 1)).toFixed(3)]), 32),
        ...(desc[tr.el] ? { tag: desc[tr.el].tag, text: desc[tr.el].text, x: desc[tr.el].x, w: desc[tr.el].w, h: desc[tr.el].h, y: desc[tr.el].y, img: desc[tr.el].img, bg: desc[tr.el].bg, cx: desc[tr.el].cx } : {}),
      })
      void a; void b
    }
  }
  for (const m of scrollTl) {
    if (!m.dom) continue
    const pr = m.props[m.dom]
    scrub.push({ el: m.el, ch: m.dom, from: pr[0], to: pr[1], css: true, range: m.range, timeline: m.timeline, score: (Math.abs(pr[1] - pr[0]) / SCALE[m.dom]) * 2, samples: thin(Array.from({ length: 21 }, (_, i) => [i / 20, +easingFn(m.easing.css)(i / 20).toFixed(3)]), 21), ...(desc[m.el] ? { tag: desc[m.el].tag, x: desc[m.el].x, y: desc[m.el].y, w: desc[m.el].w, h: desc[m.el].h } : {}) })
  }
  scrub.sort((a, b) => b.score - a.score)
  // keep one scrub per element, strongest channel
  const seenEl = new Set(), scrubs = scrub.filter((s) => (seenEl.has(s.el) ? false : seenEl.add(s.el))).slice(0, 6)

  // pins: a tall block whose top holds still while the page scrolls; samples are its measured top against scroll
  const pins = []
  const pinOf = (sec, run) => {
    const span = run.to - run.from, lo = run.from - span * 0.3, hi = run.to + span * 0.3
    const pts = sec.s.filter(([sy]) => sy >= lo && sy <= hi)
    const t0 = pts[0]?.[1] ?? run.top, t1 = pts.at(-1)?.[1] ?? run.top, rng = Math.max(1, Math.abs(t1 - t0), span * 0.6)
    return { el: sec.el, sticky: sec.sticky, top: run.top, h: run.h, span, at: run.from, samples: thin(pts.map(([sy, top]) => [+((sy - lo) / (hi - lo)).toFixed(3), +((t0 - top) / rng).toFixed(3)]), 32) }
  }
  for (const sec of sections) {
    // a layer that never moves at all is fixed (a backdrop, a nav), not a scene that pins
    if (sec.s.length > 2 && sec.s.every(([, top]) => Math.abs(top - sec.s[0][1]) <= 1)) continue
    let run = null
    for (let i = 1; i < sec.s.length; i++) {
      const [sy, top] = sec.s[i], [psy, ptop] = sec.s[i - 1]
      if (sy === psy) continue
      if (sy > psy && Math.abs(top - ptop) <= 1 && top > -2000 && top < 900) { run = run || { from: psy, top, h: sec.s[i][2] }; run.to = sy }
      else if (run) { if (run.to - run.from >= 240) pins.push(pinOf(sec, run)); run = null }
    }
    if (run && run.to - run.from >= 240) pins.push(pinOf(sec, run))
  }
  const pinsAll = pins.filter((p) => !(p.top <= 2 && p.h < 140)).sort((a, b) => b.sticky - a.sticky).filter((p, i, a) => a.findIndex((q) => Math.abs(q.at - p.at) < 120 && Math.abs(q.span - p.span) < 120) === i).sort((a, b) => b.span - a.span).slice(0, 3).map((p) => ({ ...p, ...(desc[p.el] ? { tag: desc[p.el].tag, x: desc[p.el].x, y: desc[p.el].y, w: desc[p.el].w, bg: desc[p.el].bg } : {}) }))
  // horizontal scroll: a sideways scrub at about 1x scroll inside a pinned section is a track, not parallax
  for (const sc of scrubs) {
    if (sc.ch !== 'tx' || Math.abs(sc.rate || 0) < 0.3 || Math.abs(sc.rate) > 2 || Math.abs(sc.to - sc.from) < 300) continue
    const pin = pinsAll.find((p) => p.el === sc.el || (p.at <= sc.syFrom + 400 && p.at + p.span >= sc.syTo - 400))
    if (!pin) continue
    sc.horizontal = true; sc.track = Math.round(Math.abs(sc.to - sc.from)); sc.pinSpan = pin.span
    sc.score = (sc.score || 1) * 3
    pin.track = true
  }
  const pinsOut = pinsAll

  // hover: per target, the motion inside its window
  const hover = win.hover.map((h) => {
    const ms = all.filter((m) => m.phase === 'hover' && m.t0 >= h.t0 - 20 && m.t0 <= h.t1)
    const col = exactTimed.filter((m) => m.colour?.length && m.t0 >= h.t0 - 20 && m.t0 <= h.t1)
    return { i: h.i, moves: ms.slice(0, 6).map((m) => ({ el: m.el, self: m.el === h.el, duration: m.duration, easing: m.easing, props: m.props, dom: m.dom })), colour: col.slice(0, 4).map((m) => ({ props: m.colour, duration: m.duration, easing: m.easing.css })) }
  })

  const header = byScroll.length ? (() => {
    const ps = patterns(byScroll, desc)
    const show = ps.find((p) => (p.props.o && p.props.o[0] < p.props.o[1]) || (p.props.ty && Math.abs(p.props.ty[1]) < Math.abs(p.props.ty[0]))) || ps[0]
    const hide = ps.find((p) => p !== show && p.dom === show.dom) || null
    const d = desc[byScroll[0].el] || {}
    return { dom: show.dom, show: { props: show.props, duration: show.duration, easing: show.easing.css, exact: show.exact }, hide: hide ? { props: hide.props, duration: hide.duration, easing: hide.easing.css } : null, h: d.h, w: d.w, times: byScroll.length }
  })() : null
  const marquee = marqueeOf(raw, desc, win.vw || 1440, longRun)
  const marqueeEls = new Set(raw.anims.filter((a) => a.iterations === Infinity && marquee.some((q) => q.source === 'css' && desc[a.el] && Math.abs(desc[a.el].y - q.y) < 40)).map((a) => a.el))
  return {
    load: loadP.slice(0, 3), reveal: revealP.slice(0, 4), cycles, scrub: scrubs, pins: pinsOut, hover, header, marquee,
    loops: loops.filter((m) => !marqueeEls.has(m.el)).filter((m, i, a) => a.findIndex((x) => x.name === m.name && x.duration === m.duration && x.dom === m.dom) === i).slice(0, 6).map((m) => ({ name: animName(m.name), duration: m.duration, easing: m.easing.css, dom: m.dom, props: m.props, ...(desc[m.el] ? { tag: desc[m.el].tag, w: desc[m.el].w, h: desc[m.el].h } : {}) })),
    counts: { exact: exact.length, sampled: sampled.length, timeBased: timeBased.length, tracks: raw.tracks.length },
  }
}

/** CSS transitions come one per property: fold those on one element that start together */
function mergeSame(ms) {
  const out = []
  for (const m of ms) {
    const o = out.find((x) => x.el === m.el && x.phase === m.phase && x.iterations === m.iterations && Math.abs(x.t0 - m.t0) < 25 && x.timeline === m.timeline)
    if (!o) { out.push({ ...m, props: { ...m.props }, colour: [...(m.colour || [])] }); continue }
    Object.assign(o.props, m.props)
    o.colour.push(...(m.colour || []))
    // movement carries the character: a transform beats an opacity change it travels with, and the move keeps that channel's own curve
    const mv = (x) => x && x !== 'o'
    const wins = m.dom && (!o.dom || (mv(m.dom) && !mv(o.dom)) || (mv(m.dom) === mv(o.dom) && Math.abs(m.props[m.dom][1] - m.props[m.dom][0]) / SCALE[m.dom] > Math.abs(o.props[o.dom][1] - o.props[o.dom][0]) / SCALE[o.dom]))
    if (wins) { o.dom = m.dom; o.duration = m.duration; o.easing = m.easing; o.exact = m.exact }
  }
  return out
}

function corr(x, y) {
  const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n
  let sxy = 0, sxx = 0, syy = 0
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2 }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0
}
