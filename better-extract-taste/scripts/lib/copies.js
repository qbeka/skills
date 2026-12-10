// What reaches the screen, judged as pixels: does a rendered proof or Signature show a piece of a source screenshot
// (cropped, scaled 0.3 to 3.5× and unmirrored, by whatever element or script painted it), or a shape cut to a source's logo mark?
// Both functions run inside a browser page (page.evaluate), on images passed as data URLs.

/**
 * Copied regions. Corners (Harris) on a small pyramid, a 128-bit binary descriptor each, nearest-neighbour matches with a ratio
 * test, then one axis-aligned scale + shift per source image fitted by RANSAC. A real copy gives many matches that agree on one
 * placement across a wide area; the same font or a shared word gives a few that do not.
 * → per query: [{ src, inliers, box: [x, y, w, h] in query px, scale: [sx, sy] }]
 */
export async function findCopies({ queries, masks = null, sources, minInliers = 14, minW = 90, minH = 48 }) {
  const load = async (u) => { const im = new Image(); im.src = u; await im.decode(); return im }
  // gray at a given size, from the image drawn by the canvas (its resampling is the pyramid)
  const gray = (im, w, h) => {
    const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true })
    x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h)
    const d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h)
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]
    return g
  }
  const box = (g, w, h, r) => {
    const t = new Float32Array(w * h), o = new Float32Array(w * h), n = 2 * r + 1
    for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += g[y * w + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { t[y * w + x] = s / n; s += g[y * w + Math.min(w - 1, x + r + 1)] - g[y * w + Math.max(0, x - r)] } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = s / n; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x] } }
    return o
  }
  // fixed pairs (seeded), within a 25×25 patch
  let seed = 7
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }
  const PAIRS = Array.from({ length: 128 }, () => [0, 0, 0, 0].map(() => Math.round((rnd() * 2 - 1) * 12)))
  const R = 13
  const features = (g, w, h, cap) => {
    const s = box(g, w, h, 1), ixx = new Float32Array(w * h), iyy = new Float32Array(w * h), ixy = new Float32Array(w * h)
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const gx = s[i - w + 1] + 2 * s[i + 1] + s[i + w + 1] - s[i - w - 1] - 2 * s[i - 1] - s[i + w - 1]
      const gy = s[i + w - 1] + 2 * s[i + w] + s[i + w + 1] - s[i - w - 1] - 2 * s[i - w] - s[i - w + 1]
      ixx[i] = gx * gx; iyy[i] = gy * gy; ixy[i] = gx * gy
    }
    const a = box(ixx, w, h, 2), b = box(iyy, w, h, 2), c = box(ixy, w, h, 2)
    // strongest corner per 6×6 cell, above an absolute floor (flat UI has few real corners; noise has none)
    const C = 6, pts = []
    for (let cy = R; cy < h - R - C; cy += C) for (let cx = R; cx < w - R - C; cx += C) {
      let best = 0, bi = -1
      for (let y = cy; y < cy + C; y++) for (let x = cx; x < cx + C; x++) { const i = y * w + x, r = a[i] * b[i] - c[i] * c[i] - 0.04 * (a[i] + b[i]) ** 2; if (r > best) { best = r; bi = i } }
      if (bi >= 0 && best > 2e6) pts.push([bi % w, (bi / w) | 0, best])
    }
    pts.sort((p, q) => q[2] - p[2])
    const sm = box(g, w, h, 2), out = []
    for (const [x, y] of pts.slice(0, cap)) {
      const d = new Uint32Array(4)
      for (let k = 0; k < 128; k++) { const [x1, y1, x2, y2] = PAIRS[k]; if (sm[(y + y1) * w + x + x1] < sm[(y + y2) * w + x + x2]) d[k >> 5] |= 1 << (k & 31) }
      out.push({ x, y, d })
    }
    return out
  }
  const pop = (v) => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24 }
  const ham = (p, q, lim) => { let n = pop(p[0] ^ q[0]) + pop(p[1] ^ q[1]); if (n > lim) return 99; return n + pop(p[2] ^ q[2]) + pop(p[3] ^ q[3]) }

  // half resolution throughout: 1440px screens become 720
  const H = 0.5
  const LV = []
  for (const sx of [1, 0.8, 0.64, 0.5]) for (const sy of [1, 0.8, 0.64, 0.5]) if (Math.max(sx, sy) / Math.min(sx, sy) <= 1.6) LV.push([sx, sy])
  const sf = []
  for (const [k, u] of sources.entries()) {
    const im = await load(u)
    for (const [sx, sy] of LV) { const w = Math.round(im.width * H * sx), h = Math.round(im.height * H * sy); if (w < 40 || h < 40) continue; for (const f of features(gray(im, w, h), w, h, Math.round(1200 * (h / 450)))) sf.push({ k, x: f.x / (H * sx), y: f.y / (H * sy), d: f.d }) }
  }
  const results = []
  for (const [qn, query] of queries.entries()) {
  const mask = (masks && masks[qn]) || []
  const masked = (x, y) => mask.some(([l, t, w, h]) => x >= l - 3 && x <= l + w + 3 && y >= t - 3 && y <= t + h + 3)
  const qi = await load(query)
  const qf = []
  for (const s of [1, 0.66]) { const w = Math.round(qi.width * H * s), h = Math.round(qi.height * H * s); for (const f of features(gray(qi, w, h), w, h, Math.round(2500 * Math.max(1, h / 450)))) { const x = f.x / (H * s), y = f.y / (H * s); if (!masked(x, y)) qf.push({ x, y, d: f.d }) } }
  // matches: nearest under 26 of 128 bits and clearly nearer than the second
  const matches = []
  for (const q of qf) {
    let b1 = 99, b2 = 99, bi = -1
    for (let i = 0; i < sf.length; i++) { const h = ham(q.d, sf[i].d, Math.min(b2, 40)); if (h < b1) { b2 = b1; b1 = h; bi = i } else if (h < b2) b2 = h }
    if (bi >= 0 && b1 <= 26 && b1 < 0.8 * b2) matches.push([q, sf[bi]])
  }
  const found = []
  for (let k = 0; k < sources.length; k++) {
    const m = matches.filter(([, s]) => s.k === k)
    if (m.length < minInliers) continue
    let best = []
    for (let it = 0; it < 600; it++) {
      const [p, q] = [m[(Math.random() * m.length) | 0], m[(Math.random() * m.length) | 0]]
      const dx = q[0].x - p[0].x, dy = q[0].y - p[0].y
      if (Math.abs(dx) < 16 || Math.abs(dy) < 16) continue
      const a = (q[1].x - p[1].x) / dx, b = (q[1].y - p[1].y) / dy
      if (!(a > 0.3 && a < 3.5 && b > 0.3 && b < 3.5) || Math.max(a, b) / Math.min(a, b) > 1.7) continue
      const tx = p[1].x - a * p[0].x, ty = p[1].y - b * p[0].y
      const tol = 6 * Math.max(1, a, b)
      const inl = m.filter(([u, v]) => Math.abs(a * u.x + tx - v.x) < tol && Math.abs(b * u.y + ty - v.y) < tol)
      if (inl.length > best.length) best = Object.assign(inl, { a, b })
    }
    if (best.length < minInliers) continue
    // one query point can only stand for one source point
    const xs = best.map(([u]) => u.x), ys = best.map(([u]) => u.y)
    const bx = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]
    if (bx[2] >= minW && bx[3] >= minH) found.push({ src: k, inliers: best.length, box: bx.map(Math.round), scale: [+(1 / best.a).toFixed(2), +(1 / best.b).toFixed(2)] })
  }
  results.push(found)
  }
  return results
}

/**
 * Marks: a source's logo (the boxes capture found in its top band) and the solid drawn shapes of its first screen that are not
 * text (a hero emblem). Each is a mask normalised to its box, compared with every solid shape on the query that is not live
 * text and 32px or more on a side. A plain box or disc is too common to judge and is skipped.
 * sources: [{ url, marks: [{x,y,w,h}], text: [[x,y,w,h]] }]   queryText: live text boxes on the query
 * → [{ src, mark, iou, box }]
 */
export async function findMarks({ query, queryText = [], sources, backs }) {
  const load = async (u) => { const im = new Image(); im.src = u; await im.decode(); return im }
  const N = 24
  const norm = (get, x0, y0, w, h) => { const m = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) m[j * N + i] = get(x0 + Math.floor(((i + 0.5) * w) / N), y0 + Math.floor(((j + 0.5) * h) / N)) ? 1 : 0; return m }
  const iou = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { i += a[k] & b[k]; u += a[k] | b[k] } return u ? i / u : 0 }
  const disc = norm((x, y) => (x - N / 2 + 0.5) ** 2 + (y - N / 2 + 0.5) ** 2 <= (N / 2) ** 2, 0, 0, N, N)
  const pix = (im) => { const c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, im.width, im.height).data }
  const over = (boxes, x0, y0, x1, y1) => boxes.some(([l, t, w, h]) => x0 < l + w + 2 && x1 > l - 2 && y0 < t + h + 2 && y1 > t - 2)
  // solid shapes: 4-connected components of the foreground mask
  const comps = (fg, W, H) => {
    const lab = new Int32Array(W * H), out = []
    for (let i = 0; i < fg.length; i++) {
      if (!fg[i] || lab[i]) continue
      const id = out.length + 1, st = [i]; lab[i] = id
      let x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0
      while (st.length) { const p = st.pop(), x = p % W, y = (p / W) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (const q of [p - 1, p + 1, p - W, p + W]) if (q >= 0 && q < fg.length && fg[q] && !lab[q] && Math.abs((q % W) - x) <= 1) { lab[q] = id; st.push(q) } }
      out.push({ id, x0, y0, x1, y1, n })
    }
    return { lab, out }
  }
  const judge = (m) => { const fill = m.reduce((a, v) => a + v, 0) / m.length; return !(fill > 0.85 || fill < 0.12 || iou(m, disc) > 0.85) }
  const marks = []
  for (const [k, s] of sources.entries()) {
    const im = await load(s.url), d = pix(im), W = im.width, H = im.height
    const at = (x, y) => (y * W + x) * 4
    for (const [j, b] of (s.marks || []).entries()) {
      const e = at(b.x, b.y), bg = [d[e], d[e + 1], d[e + 2]]
      const on = (x, y) => { const i = at(x, y); return Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 90 }
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1
      for (let y = b.y; y < Math.min(H, b.y + b.h); y++) for (let x = b.x; x < Math.min(W, b.x + b.w); x++) if (on(x, y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
      if (x1 - x0 < 8 || y1 - y0 < 8) continue
      const m = norm(on, x0, y0, x1 - x0 + 1, y1 - y0 + 1)
      if (judge(m)) marks.push({ src: k, mark: 'logo', m, ar: (x1 - x0 + 1) / (y1 - y0 + 1) })
    }
    // drawn shapes of the first screen: far from the page's commonest colour, 48 to 420px, not under text
    if (s.text) {
      const hist = new Map()
      for (let i = 0; i < d.length; i += 4 * 37) { const q = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4); hist.set(q, (hist.get(q) || 0) + 1) }
      const top = [...hist].sort((a, b) => b[1] - a[1])[0][0], bg = [((top >> 8) & 15) * 16 + 8, ((top >> 4) & 15) * 16 + 8, (top & 15) * 16 + 8]
      const fg = new Uint8Array(W * H)
      for (let i = 0, j = 0; i < fg.length; i++, j += 4) fg[i] = Math.abs(d[j] - bg[0]) + Math.abs(d[j + 1] - bg[1]) + Math.abs(d[j + 2] - bg[2]) > 240 ? 1 : 0
      const { lab, out } = comps(fg, W, H)
      for (const c of out) {
        const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1
        if (w < 48 || h < 48 || w > 420 || h > 420 || over(s.text, c.x0, c.y0, c.x1, c.y1)) continue
        const m = norm((x, y) => lab[y * W + x] === c.id, c.x0, c.y0, w, h)
        if (judge(m)) marks.push({ src: k, mark: 'shape', m, ar: w / h })
      }
    }
  }
  if (!marks.length) return []
  const qi = await load(query), d = pix(qi), W = qi.width, H = qi.height
  // foreground: farther than ~0.1 from every backdrop colour
  const fg = new Uint8Array(W * H)
  for (let i = 0, j = 0; i < fg.length; i++, j += 4) fg[i] = backs.every((b) => Math.abs(d[j] - b[0]) + Math.abs(d[j + 1] - b[1]) + Math.abs(d[j + 2] - b[2]) > 60) ? 1 : 0
  const { lab, out: cs } = comps(fg, W, H)
  const found = []
  for (const c of cs) {
    const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1
    if (w < 32 || h < 32 || over(queryText, c.x0, c.y0, c.x1, c.y1)) continue
    const m = norm((x, y) => lab[y * W + x] === c.id, c.x0, c.y0, w, h)
    for (const k of marks) {
      if (Math.abs(Math.log((w / h) / k.ar)) > 0.15) continue
      const v = iou(m, k.m)
      if (v >= 0.82) found.push({ src: k.src, mark: k.mark, iou: +v.toFixed(2), box: [c.x0, c.y0, w, h] })
    }
  }
  return found
}
