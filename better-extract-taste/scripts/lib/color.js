// Colour helpers: parse, Oklab, distance, k-means. Pure, no DOM.

/** @param {string} s css rgb()/rgba()/#hex @returns {[number,number,number,number]|null} */
export function parse(s) {
  if (!s) return null
  s = String(s).trim()
  let m = s.match(/^#([0-9a-f]{3,8})$/i)
  if (m) {
    let h = m[1]
    if (h.length <= 4) h = [...h].map((c) => c + c).join('')
    const n = (i) => parseInt(h.slice(i, i + 2), 16)
    return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1]
  }
  m = s.match(/rgba?\(([^)]+)\)/i)
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map((v) => (v.endsWith('%') ? parseFloat(v) * 2.55 : parseFloat(v)))
    return [p[0], p[1], p[2], p.length > 3 ? (m[1].includes('%') && p[3] > 1 ? p[3] / 255 : p[3]) : 1]
  }
  m = s.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/)
  if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] ? +m[4] : 1]
  return null
}

export const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')

const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const gam = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)

/** sRGB 0-255 → Oklab [L, a, b] */
export function oklab([r, g, b]) {
  r = lin(r); g = lin(g); b = lin(b)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

export function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)]
}

export const dist = (x, y) => { const p = oklab(x), q = oklab(y); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }
export const chroma = (c) => { const [, a, b] = oklab(c); return Math.hypot(a, b) }
export const light = (c) => oklab(c)[0]
/** WCAG relative luminance contrast */
export function contrast(x, y) {
  const Y = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2])
  const [a, b] = [Y(x), Y(y)].sort((p, q) => q - p)
  return (a + 0.05) / (b + 0.05)
}
/** alpha-composite c over ground */
export const over = (c, g) => { const a = c[3] ?? 1; return [0, 1, 2].map((i) => c[i] * a + g[i] * (1 - a)) }

/**
 * Deterministic k-means in Oklab. pts: array of [r,g,b]. Seeds by lightness quantiles.
 * @returns {{rgb:number[], share:number}[]}
 */
export function kmeans(pts, K = 10, iters = 12) {
  if (!pts.length) return []
  const lab = pts.map(oklab)
  const order = lab.map((p, i) => [p[0] + p[1] * 0.3 + p[2] * 0.2, i]).sort((a, b) => a[0] - b[0])
  let cs = Array.from({ length: K }, (_, k) => [...lab[order[Math.floor(((k + 0.5) / K) * order.length)][1]]])
  const lbl = new Int32Array(lab.length)
  for (let it = 0; it < iters; it++) {
    const sum = cs.map(() => [0, 0, 0, 0])
    for (let i = 0; i < lab.length; i++) {
      const p = lab[i]
      let best = 0, bd = Infinity
      for (let k = 0; k < cs.length; k++) {
        const c = cs[k], d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2
        if (d < bd) { bd = d; best = k }
      }
      lbl[i] = best
      const s = sum[best]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++
    }
    cs = cs.map((c, k) => (sum[k][3] ? [sum[k][0] / sum[k][3], sum[k][1] / sum[k][3], sum[k][2] / sum[k][3]] : c))
  }
  const n = cs.map(() => 0)
  for (const k of lbl) n[k]++
  // merge near-duplicates (ΔOk < .035)
  const out = []
  cs.map((c, k) => ({ c, n: n[k] })).filter((e) => e.n).sort((a, b) => b.n - a.n).forEach((e) => {
    const m = out.find((o) => Math.hypot(o.c[0] - e.c[0], o.c[1] - e.c[1], o.c[2] - e.c[2]) < 0.035)
    if (m) m.n += e.n
    else out.push({ ...e })
  })
  return out.map((e) => ({ rgb: fromOklab(e.c).map((v) => Math.round(Math.max(0, Math.min(255, v)))), share: e.n / lab.length }))
}

/** sRGB 0-255 → [hue 0-360, saturation 0-1, lightness 0-1] (HSL: the hue wheel designers name colours on) */
export function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  if (!d) return [0, 0, l]
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [(h * 60 + 360) % 360, d / (1 - Math.abs(2 * l - 1)), l]
}

/** a plain colour name a designer would agree with: #e4f222 is lime, #635bff indigo, #8b4513 brown */
export function hueName(rgb) {
  const [h, s, l] = hsl(rgb)
  if (s < 0.1 || chroma(rgb) < 0.03) return l > 0.85 ? 'white' : l < 0.15 ? 'black' : 'grey'
  if (h < 12 || h >= 345) return 'red'
  if (h < 42) return l < 0.35 ? 'brown' : 'orange'
  if (h < 62) return l < 0.3 ? 'olive' : 'yellow'
  // yellow-green: lime while it is light, olive once it darkens; never "green"
  if (h < 95) return l < 0.32 ? 'olive' : 'lime'
  if (h < 165) return 'green'
  if (h < 185) return 'teal'
  if (h < 195) return 'cyan'
  if (h < 240) return 'blue'
  if (h < 255) return 'indigo'
  if (h < 285) return 'violet'
  if (h < 315) return l < 0.35 ? 'purple' : 'magenta'
  return 'pink'
}
