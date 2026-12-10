// Fit easing curves to sampled motion: cubic-bezier, or a spring when it overshoots. Pure.

/** y of cubic-bezier(x1,y1,x2,y2) at x */
export function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  const X = (t) => ((ax * t + bx) * t + cx) * t
  const dX = (t) => (3 * ax * t + 2 * bx) * t + cx
  const Y = (t) => ((ay * t + by) * t + cy) * t
  return (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 8; i++) {
      const e = X(t) - x, d = dX(t)
      if (Math.abs(e) < 1e-6) return Y(t)
      if (Math.abs(d) < 1e-6) break
      t -= e / d
    }
    let lo = 0, hi = 1
    t = x
    for (let i = 0; i < 30; i++) {
      const v = X(t)
      if (Math.abs(v - x) < 1e-6) break
      if (v < x) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return Y(t)
  }
}

/** progress of a unit-mass spring released from 0 towards 1, t in seconds */
export function spring(stiffness, damping, mass = 1) {
  const w0 = Math.sqrt(stiffness / mass), z = damping / (2 * Math.sqrt(stiffness * mass))
  if (z < 1) {
    const wd = w0 * Math.sqrt(1 - z * z)
    return (t) => (t <= 0 ? 0 : 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t)))
  }
  if (z === 1) return (t) => (t <= 0 ? 0 : 1 - Math.exp(-w0 * t) * (1 + w0 * t))
  const r1 = -w0 * (z - Math.sqrt(z * z - 1)), r2 = -w0 * (z + Math.sqrt(z * z - 1))
  return (t) => (t <= 0 ? 0 : 1 + (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r1 - r2))
}

/** seconds until a spring stays within eps of 1 */
export function settle(f, eps = 0.005, max = 4) {
  let last = 0
  for (let t = 0; t <= max; t += 0.004) if (Math.abs(1 - f(t)) > eps) last = t
  return last
}

/** CSS linear() easing from any 0..1 → progress function */
export function linearEasing(f, n = 24) {
  const pts = []
  for (let i = 0; i <= n; i++) pts.push(+f(i / n).toFixed(3))
  return `linear(${pts.join(', ')})`
}

// Nelder-Mead minimiser, small and deterministic
function minimise(fn, x0, step, iters = 400) {
  const n = x0.length
  let s = [x0, ...x0.map((_, i) => x0.map((v, j) => (i === j ? v + step[j] : v)))].map((x) => ({ x, f: fn(x) }))
  for (let k = 0; k < iters; k++) {
    s.sort((a, b) => a.f - b.f)
    const c = Array(n).fill(0)
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c[j] += s[i].x[j] / n
    const w = s[n], at = (t) => c.map((v, j) => v + t * (w.x[j] - v))
    const r = at(-1), fr = fn(r)
    if (fr < s[0].f) { const e = at(-2), fe = fn(e); s[n] = fe < fr ? { x: e, f: fe } : { x: r, f: fr } }
    else if (fr < s[n - 1].f) s[n] = { x: r, f: fr }
    else {
      const ct = at(fr < w.f ? -0.5 : 0.5), fc = fn(ct)
      if (fc < Math.min(fr, w.f)) s[n] = { x: ct, f: fc }
      else s = s.map((p, i) => (i ? { x: p.x.map((v, j) => s[0].x[j] + 0.5 * (v - s[0].x[j])) } : p)).map((p) => ({ x: p.x, f: p.f ?? fn(p.x) }))
    }
    if (Math.abs(s[n].f - s[0].f) < 1e-10 && k > 60) break
  }
  s.sort((a, b) => a.f - b.f)
  return s[0]
}

export const NAMED = {
  linear: [0, 0, 1, 1], ease: [0.25, 0.1, 0.25, 1], 'ease-in': [0.42, 0, 1, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in-out': [0.42, 0, 0.58, 1],
}
const STARTS = [[0.25, 0.1, 0.25, 1], [0, 0, 0.58, 1], [0.42, 0, 0.58, 1], [0.16, 1, 0.3, 1], [0.32, 0.72, 0, 1], [0.4, 0, 0.2, 1], [0.34, 1.56, 0.64, 1], [0.5, 0, 0.75, 0]]
const r2 = (v) => Math.round(v * 100) / 100

/**
 * Fit a curve to samples of one movement.
 * @param {{t:number,p:number}[]} pts t in ms (any origin), p progress 0..1 (may overshoot)
 * @returns {{kind:'bezier'|'spring', css:string, bezier?:number[], stiffness?:number, damping?:number, start:number, duration:number, rmse:number, overshoot:number, n:number}}
 */
export function fitCurve(pts, opts = {}) {
  pts = [...pts].sort((a, b) => a.t - b.t)
  const moving = pts.filter((q) => q.p > 0.01 && q.p < 0.99)
  const first = pts.find((q) => q.p > 0.01) ?? pts[0]
  const lastIdx = pts.length - 1 - [...pts].reverse().findIndex((q) => Math.abs(q.p - 1) > 0.01)
  const last = pts[Math.min(pts.length - 1, lastIdx + 1)] ?? pts.at(-1)
  const frame = pts.length > 1 ? Math.max(4, median(pts.slice(1).map((q, i) => q.t - pts[i].t))) : 16
  const t0g = first.t - frame / 2, Tg = Math.max(frame * 2, last.t - t0g)
  const overshoot = Math.max(0, ...pts.map((q) => q.p - 1))
  const err = (f) => Math.sqrt(pts.reduce((s, q) => s + (f(q.t) - q.p) ** 2, 0) / pts.length)

  // bezier: x1, y1, x2, y2, start, duration
  let best = null
  // a known start (the input that set it off) leaves only the curve and its duration to find
  const fixed = Number.isFinite(opts.t0)
  for (const st of STARTS) {
    const r = minimise((v) => {
      const [x1, y1, x2, y2] = v, t0 = fixed ? opts.t0 : v[4], T = fixed ? v[4] : v[5]
      if (x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1 || y1 < -1 || y1 > 2.5 || y2 < -1 || y2 > 2.5 || T < frame) return 1e9
      const f = bezier(x1, y1, x2, y2)
      return err((t) => f((t - t0) / T)) + (fixed ? 0 : Math.abs(t0 - t0g) * 1e-5)
    }, fixed ? [...st, Math.max(frame * 2, last.t - opts.t0)] : [...st, t0g, Tg], fixed ? [0.1, 0.1, 0.1, 0.1, Math.max(frame * 2, last.t - opts.t0) * 0.1] : [0.1, 0.1, 0.1, 0.1, frame / 2, Tg * 0.1])
    if (!best || r.f < best.f) best = r
  }
  const [x1, y1, x2, y2] = best.x, t0 = fixed ? opts.t0 : best.x[4], T = fixed ? best.x[4] : best.x[5]
  const bez = { kind: 'bezier', bezier: [x1, y1, x2, y2].map(r2), css: `cubic-bezier(${[x1, y1, x2, y2].map(r2).join(', ')})`, start: t0, duration: T, rmse: best.f, overshoot, n: moving.length }

  if (overshoot < 0.015) return bez
  // spring: stiffness, damping, start (mass 1)
  let sb = null
  for (const [k, c] of [[170, 26], [300, 20], [100, 10], [400, 30], [200, 15]]) {
    const r = minimise(([k1, c1, s0]) => {
      if (k1 < 10 || k1 > 3000 || c1 < 1 || c1 > 200) return 1e9
      const f = spring(k1, c1)
      return err((t) => f((t - s0) / 1000))
    }, [k, c, t0g], [k * 0.3, c * 0.3, frame])
    if (!sb || r.f < sb.f) sb = r
  }
  if (sb.f > bez.rmse * 0.85) return bez
  const [k, c, s0] = sb.x
  const f = spring(k, c), dur = settle(f) * 1000
  return { kind: 'spring', stiffness: Math.round(k), damping: Math.round(c * 10) / 10, css: linearEasing((x) => f((x * dur) / 1000)), start: s0, duration: dur, rmse: sb.f, overshoot, n: moving.length }
}

export function median(a) {
  if (!a.length) return 0
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** turn an easing string into a function (cubic-bezier, named, linear(), steps fall back to linear) */
export function easingFn(css) {
  css = String(css || 'ease').trim()
  if (NAMED[css]) return bezier(...NAMED[css])
  let m = css.match(/cubic-bezier\(([^)]+)\)/)
  if (m) return bezier(...m[1].split(',').map(Number))
  m = css.match(/^linear\((.+)\)$/)
  if (m) {
    // entries: "v", "v p%", or "v p1% p2%"; missing positions spread evenly
    const raw = m[1].split(',').map((e) => e.trim().split(/\s+/))
    const pts = []
    raw.forEach((e, i) => { const v = parseFloat(e[0]); const ps = e.slice(1).map((p) => parseFloat(p) / 100); if (!ps.length) pts.push([null, v]); else ps.forEach((p) => pts.push([p, v])) })
    if (pts[0][0] == null) pts[0][0] = 0
    if (pts.at(-1)[0] == null) pts.at(-1)[0] = 1
    for (let i = 1; i < pts.length; i++) if (pts[i][0] == null) { let j = i; while (pts[j][0] == null) j++; const a = pts[i - 1][0], b = pts[j][0]; for (let k = i; k < j; k++) pts[k][0] = a + ((b - a) * (k - i + 1)) / (j - i + 1) }
    return (x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return b === a ? vb : va + ((vb - va) * (x - a)) / (b - a) } return pts.at(-1)[1] }
  }
  return (x) => x
}

/** the cubic-bezier nearest to samples [x 0..1, progress] on a fixed span: a grid, then a finer grid around the best */
export function fitSpan(pts) {
  const err = (c) => { const f = bezier(...c); return Math.sqrt(pts.reduce((s, [x, p]) => s + (f(x) - p) ** 2, 0) / pts.length) }
  let best = null
  const grid = (cs) => { for (const c of cs) { const e = err(c); if (!best || e < best.e) best = { c, e } } }
  const G = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], Y = [-0.2, 0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4]
  const all = []
  for (const x1 of G) for (const y1 of Y) for (const x2 of G) for (const y2 of Y) all.push([x1, y1, x2, y2])
  grid(all)
  for (let step = 0.05; step >= 0.0125; step /= 2) {
    const [a, b, c, d] = best.c, near = []
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const k of [-1, 0, 1]) for (const l of [-1, 0, 1]) near.push([Math.min(1, Math.max(0, a + i * step)), b + j * step, Math.min(1, Math.max(0, c + k * step)), d + l * step])
    grid(near)
  }
  const r = (v) => Math.round(v * 100) / 100
  return { css: `cubic-bezier(${best.c.map(r).join(', ')})`, rmse: +best.e.toFixed(3) }
}
