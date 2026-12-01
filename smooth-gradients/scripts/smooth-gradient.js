// smooth-gradient.js: paint band-free gradients into a <canvas>.
//
// Colors are mixed in Oklab, multi-stop curves are monotone-cubic (no kinks
// at stops, no overshoot), and the float result gets triangular dither before
// it is rounded to 8 bits. That last step is what CSS gradients cannot do.
//
//   import { mountGradient } from './smooth-gradient.js';
//   mountGradient(document.querySelector('.hero'), {
//     type: 'linear', angle: 160,
//     stops: [['#0b0b1a', 0], ['#2a1f5c', 0.6], ['#5b3fd1', 1]],
//   });
//
// Options
//   type    'linear' | 'radial' | 'conic' | 'mesh'
//   stops   [[color, pos 0..1], ...]  (linear, radial, conic)
//   angle   degrees, CSS convention: 0 = to top, 90 = to right (linear, conic)
//   center  [x, y] in 0..1 (radial, conic)          default [0.5, 0.5]
//   radius  fraction of the farthest corner (radial) default 1
//   points  [{ at: [x, y], color, radius }] (mesh; radius in 0..1 of the short side)
//   base    background color under mesh points       default first point
//   curve   'smooth' (default) | 'linear'
//   dither  amplitude in 8-bit levels, 0 disables    default 1 (use 2 for video)
//   seed    integer; keep fixed across video frames  default 1
//   dpr     device pixel ratio                       default window.devicePixelRatio
//
// No dependencies. The color helpers are exported for Node too.

// ---------- color ----------
export function parseColor(input) {
  const s = String(input).trim().toLowerCase();
  let m;
  if ((m = s.match(/^#([0-9a-f]{3,8})$/))) {
    let h = m[1];
    if (h.length <= 4) h = [...h].map((c) => c + c).join('');
    return srgbToOklab([0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
  }
  if ((m = s.match(/^rgba?\(([^)]+)\)$/))) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).slice(0, 3);
    return srgbToOklab(p.map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v) / 255)));
  }
  if ((m = s.match(/^oklch\(([^)]+)\)$/))) {
    let [L, C, H] = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
    if (m[1].split(/[\s,/]+/)[0].endsWith('%')) L /= 100;
    const h = (H * Math.PI) / 180;
    return [L, C * Math.cos(h), C * Math.sin(h)];
  }
  if ((m = s.match(/^oklab\(([^)]+)\)$/))) {
    let [L, a, b] = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
    if (m[1].split(/[\s,/]+/)[0].endsWith('%')) L /= 100;
    return [L, a, b];
  }
  throw new Error(`smooth-gradient: unsupported color "${input}" (use hex, rgb(), oklch() or oklab())`);
}

const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function srgbToOklab([r, g, b]) {
  r = toLin(r); g = toLin(g); b = toLin(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

// Returns sRGB in 0..255 as floats (not rounded: rounding is the dither's job).
export function oklabToSrgb255([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return rgb.map((c) => Math.min(1, Math.max(0, toGam(Math.min(1, Math.max(0, c))))) * 255);
}

export function toHex(lab) {
  return '#' + oklabToSrgb255(lab).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

// ---------- curve through stops ----------
// Monotone cubic (Fritsch-Carlson) per Oklab channel: smooth through every
// stop, never overshoots between them. 'linear' gives plain piecewise mixing.
export function makeCurve(stops, curve = 'smooth') {
  const pts = stops
    .map(([c, p], i) => [parseColor(c), p ?? i / Math.max(1, stops.length - 1)])
    .sort((x, y) => x[1] - y[1]);
  const xs = pts.map((p) => p[1]);
  const n = pts.length;
  if (n === 1) return () => pts[0][0];
  const chans = [0, 1, 2].map((k) => {
    const ys = pts.map((p) => p[0][k]);
    const d = [];
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / Math.max(1e-9, xs[i + 1] - xs[i]));
    const m = new Array(n);
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
      if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
    }
    return { ys, m };
  });
  return (t) => {
    if (t <= xs[0]) return pts[0][0];
    if (t >= xs[n - 1]) return pts[n - 1][0];
    let i = 0;
    while (t > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const u = (t - xs[i]) / h;
    return chans.map(({ ys, m }) => {
      if (curve === 'linear') return ys[i] + (ys[i + 1] - ys[i]) * u;
      const u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * m[i]
        + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h * m[i + 1];
    });
  };
}

// ---------- painting ----------
function hash(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function lut(curveFn, size = 4096) {
  const out = new Float32Array(size * 3);
  for (let i = 0; i < size; i++) {
    const c = oklabToSrgb255(curveFn(i / (size - 1)));
    out[i * 3] = c[0]; out[i * 3 + 1] = c[1]; out[i * 3 + 2] = c[2];
  }
  return out;
}

export function paintGradient(canvas, opts) {
  const dpr = opts.dpr ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const cssW = opts.width ?? (canvas.clientWidth || canvas.width);
  const cssH = opts.height ?? (canvas.clientHeight || canvas.height);
  const W = Math.max(1, Math.round(cssW * dpr));
  const H = Math.max(1, Math.round(cssH * dpr));
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  const img = ctx.createImageData(W, H);
  const px = img.data;
  const amp = opts.dither ?? 1;
  const seed = opts.seed ?? 1;
  const type = opts.type ?? 'linear';

  let sample; // (x, y) => writes rgb floats into tmp
  const tmp = [0, 0, 0];

  if (type === 'mesh') {
    const field = meshField(opts, W, H);
    sample = (x, y) => field(x, y, tmp);
  } else {
    const table = lut(makeCurve(opts.stops, opts.curve));
    const N = table.length / 3 - 1;
    const [cx, cy] = (opts.center ?? [0.5, 0.5]).map((v, i) => v * (i ? H : W));
    let tAt;
    if (type === 'linear') {
      const a = ((opts.angle ?? 180) * Math.PI) / 180;
      const dx = Math.sin(a), dy = -Math.cos(a);
      const len = Math.abs(W * dx) + Math.abs(H * dy);
      tAt = (x, y) => ((x - W / 2) * dx + (y - H / 2) * dy) / len + 0.5;
    } else if (type === 'radial') {
      const far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
      const r = far * (opts.radius ?? 1);
      tAt = (x, y) => Math.hypot(x - cx, y - cy) / r;
    } else if (type === 'conic') {
      const a0 = ((opts.angle ?? 0) * Math.PI) / 180;
      tAt = (x, y) => {
        let t = (Math.atan2(x - cx, -(y - cy)) - a0) / (2 * Math.PI);
        return t - Math.floor(t);
      };
    } else throw new Error(`smooth-gradient: unknown type "${type}"`);
    sample = (x, y) => {
      const t = Math.min(1, Math.max(0, tAt(x, y))) * N;
      const i = Math.min(N - 1, t | 0), f = t - i, j = i * 3;
      tmp[0] = table[j] + (table[j + 3] - table[j]) * f;
      tmp[1] = table[j + 1] + (table[j + 4] - table[j + 1]) * f;
      tmp[2] = table[j + 2] + (table[j + 5] - table[j + 2]) * f;
      return tmp;
    };
  }

  for (let y = 0, o = 0; y < H; y++) {
    for (let x = 0; x < W; x++, o += 4) {
      const c = sample(x + 0.5, y + 0.5);
      // Triangular-PDF dither: two uniforms, zero mean, +-amp levels. One
      // value for all three channels (mono grain): no colored speckle, and it
      // survives 4:2:0 video, which throws chroma noise away.
      const n = amp ? (hash(x, y, seed) + hash(x, y, seed + 57) - 1) * amp : 0;
      px[o] = c[0] + n; // Uint8ClampedArray rounds and clamps
      px[o + 1] = c[1] + n;
      px[o + 2] = c[2] + n;
      px[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// Mesh: Gaussian-weighted Oklab mix of points over a base color, evaluated on
// a coarse float grid and bilinearly upsampled in float. A smooth field loses
// nothing at 1/4 resolution, and the dither still runs at full resolution.
function meshField(opts, W, H) {
  const points = opts.points.map((p) => ({ x: p.at[0] * W, y: p.at[1] * H, c: parseColor(p.color), r: (p.radius ?? 0.5) * Math.min(W, H) }));
  const base = parseColor(opts.base ?? opts.points[0].color);
  const step = 4;
  const gw = Math.ceil(W / step) + 2, gh = Math.ceil(H / step) + 2;
  const grid = new Float32Array(gw * gh * 3);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const x = gx * step, y = gy * step;
      let w0 = 0.15, L = base[0] * w0, A = base[1] * w0, B = base[2] * w0;
      for (const p of points) {
        const d = Math.hypot(x - p.x, y - p.y) / p.r;
        const w = Math.exp(-d * d);
        L += p.c[0] * w; A += p.c[1] * w; B += p.c[2] * w; w0 += w;
      }
      const c = oklabToSrgb255([L / w0, A / w0, B / w0]);
      const j = (gy * gw + gx) * 3;
      grid[j] = c[0]; grid[j + 1] = c[1]; grid[j + 2] = c[2];
    }
  }
  return (x, y, out) => {
    const fx = x / step, fy = y / step;
    const ix = fx | 0, iy = fy | 0, u = fx - ix, v = fy - iy;
    const j00 = (iy * gw + ix) * 3, j10 = j00 + 3, j01 = j00 + gw * 3, j11 = j01 + 3;
    for (let k = 0; k < 3; k++) {
      const top = grid[j00 + k] + (grid[j10 + k] - grid[j00 + k]) * u;
      const bot = grid[j01 + k] + (grid[j11 + k] - grid[j01 + k]) * u;
      out[k] = top + (bot - top) * v;
    }
    return out;
  };
}

// Fill an element with a gradient canvas that repaints on resize.
export function mountGradient(el, opts) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', zIndex: '-1', pointerEvents: 'none' });
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.style.isolation = 'isolate';
  el.prepend(canvas);
  let raf = 0;
  const paint = () => paintGradient(canvas, { ...opts, width: el.clientWidth, height: el.clientHeight });
  const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); });
  ro.observe(el);
  paint();
  return { canvas, repaint: paint, destroy: () => { ro.disconnect(); canvas.remove(); } };
}
