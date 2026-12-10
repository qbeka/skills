// What a rendered page shows, collected the way a person meets it: every raster it decodes (by element, CSS, canvas or
// script), every word it shows or announces (text, ::before/::after content, alt, aria-label, title, <title>, SVG text),
// and the colours of its text and controls. Shared by the proof and the Signature audits in `check`.

/** Init script: records every raster a script decodes or draws, before the page's own code runs. */
export const HOOKS = `(() => {
  const seen = window.__tasteRasters = []
  const dim = (s) => {
    if (!s) return null
    if (typeof HTMLCanvasElement !== 'undefined' && s instanceof HTMLCanvasElement) return null
    if (typeof OffscreenCanvas !== 'undefined' && s instanceof OffscreenCanvas) return null
    if (typeof ImageData !== 'undefined' && s instanceof ImageData) return null
    const w = s.naturalWidth || s.videoWidth || s.displayWidth || s.width?.baseVal?.value || s.width || 0, h = s.naturalHeight || s.videoHeight || s.displayHeight || s.height?.baseVal?.value || s.height || 0
    return [w, h]
  }
  const svg = (s) => /^data:image\\/svg|\\.svg(\\?|#|$)/i.test(s?.currentSrc || s?.src || s?.href?.baseVal || '')
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D].filter(Boolean)) {
    const draw = C.prototype.drawImage
    C.prototype.drawImage = function (s, ...a) { const d = dim(s); if (d && !svg(s) && !s.__tasteOwn) seen.push({ how: 'canvas drawImage', w: d[0], h: d[1] }); return draw.call(this, s, ...a) }
  }
  // pictures decoded by WebCodecs, and photos or video frames uploaded to WebGL (canvas-made textures are not pictures)
  if (window.ImageDecoder) { const dec = ImageDecoder.prototype.decode; ImageDecoder.prototype.decode = function (...a) { return dec.apply(this, a).then((r) => { const im = r?.image; if (im && !/svg/i.test(this.type || '')) seen.push({ how: 'ImageDecoder', w: im.displayWidth, h: im.displayHeight }); return r }) } }
  for (const G of [window.WebGLRenderingContext, window.WebGL2RenderingContext].filter(Boolean)) for (const k of ['texImage2D', 'texSubImage2D']) {
    const f = G.prototype[k]
    G.prototype[k] = function (...a) { const s = a.find((x) => x && typeof x === 'object' && ((typeof HTMLImageElement !== 'undefined' && x instanceof HTMLImageElement) || (typeof HTMLVideoElement !== 'undefined' && x instanceof HTMLVideoElement) || (typeof VideoFrame !== 'undefined' && x instanceof VideoFrame))); if (s && !s.__tasteOwn && !svg(s)) { const d = dim(s); if (d) seen.push({ how: 'WebGL ' + k, w: d[0], h: d[1] }) } return f.apply(this, a) }
  }
  // words a canvas paints are read like page text
  const said = window.__tasteCanvasText = []
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D].filter(Boolean)) for (const k of ['fillText', 'strokeText']) {
    const f = C.prototype[k]
    C.prototype[k] = function (t, ...a) { if (said.length < 400) said.push(String(t)); return f.call(this, t, ...a) }
  }
  const cib = window.createImageBitmap
  if (cib) window.createImageBitmap = function (s, ...a) { return cib.call(this, s, ...a).then((b) => { if (!(s instanceof HTMLCanvasElement) && !(s instanceof ImageData) && !(typeof OffscreenCanvas !== 'undefined' && s instanceof OffscreenCanvas)) seen.push({ how: 'createImageBitmap', w: b.width, h: b.height }); return b }) }
  // an image made in script and never put in the page (new Image(), src = data:...): measured when it loads
  const desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
  Object.defineProperty(HTMLImageElement.prototype, 'src', { ...desc, set(v) { if (!this.__tasteOwn && !/^data:image\\/svg|\\.svg(\\?|#|$)/i.test(String(v))) this.addEventListener('load', () => { if (!this.isConnected) seen.push({ how: 'script image', w: this.naturalWidth, h: this.naturalHeight }) }, { once: true }); return desc.set.call(this, v) } })
})()`

/**
 * In-page: rasters shown by elements and CSS, words, and text and control colours. Walks open shadow roots, so the canvas's
 * Signature (a shadow root per piece) is read like a page. urls: raster requests seen on the network, to be measured here.
 */
export async function COLLECT({ urls = [], within = null } = {}) {
  const roots = []
  const walk = (r) => { roots.push(r); for (const el of r.querySelectorAll('*')) if (el.shadowRoot) walk(el.shadowRoot) }
  if (within) { for (const h of document.querySelectorAll(within)) if (h.shadowRoot) walk(h.shadowRoot) } else walk(document)
  const all = roots.flatMap((r) => [...r.querySelectorAll('*')])
  const isSvg = (u) => /^data:image\/svg|\.svg(\?|#|$)/i.test(u)
  const found = new Map()
  const add = (u, how) => { if (u && !isSvg(u) && !found.has(u)) found.set(u, how) }
  for (const el of all) {
    const t = el.tagName.toLowerCase()
    if (t === 'img' || t === 'input') add(el.currentSrc || el.src, '<img>')
    if (t === 'source') add((el.srcset || el.src || '').split(/\s+/)[0], '<picture>')
    if (t === 'video') add(el.poster, '<video poster>')
    if (t === 'image' || t === 'feimage') add(el.href?.baseVal || el.getAttribute('href') || el.getAttribute('xlink:href'), 'SVG <image>')
    for (const ps of [null, '::before', '::after', '::marker']) {
      const cs = getComputedStyle(el, ps)
      for (const [k, v] of [['background', cs.backgroundImage], ['border-image', cs.borderImageSource], ['list-style', cs.listStyleImage], ['content', cs.content], ['mask', cs.maskImage || cs.webkitMaskImage]]) {
        if (!v || v === 'none') continue
        for (const m of v.matchAll(/url\(["']?([^"')]+)["']?\)/g)) add(m[1], 'CSS ' + k)
      }
    }
  }
  for (const u of urls) add(u, 'loaded')
  const size = (u) => new Promise((ok) => { const im = new Image(); im.__tasteOwn = true; im.onload = () => ok([im.naturalWidth, im.naturalHeight]); im.onerror = () => ok([0, 0]); setTimeout(() => ok([0, 0]), 3000); im.src = u })
  const rasters = []
  for (const [u, how] of found) { const [w, h] = await size(u); if (w && h) rasters.push({ how, w, h, u: u.startsWith('data:') ? 'data:' : u.split('/').pop().slice(0, 40) }) }
  for (const v of all) if (v.tagName === 'VIDEO') rasters.push({ how: '<video>', w: v.videoWidth || 999, h: v.videoHeight || 999, u: 'video' })
  // words, as shown and as announced
  const words = []
  for (const r of roots) { const host = r.host || r.body; if (host && host.innerText) words.push(host.innerText) }
  for (const el of all) {
    for (const a of ['alt', 'aria-label', 'title', 'placeholder', 'aria-description', 'value']) { const v = el.getAttribute(a); if (v && !(a === 'value' && /^(checkbox|radio|range|color)$/.test(el.type))) words.push(v) }
    if (el.tagName.toLowerCase() === 'text' || el.tagName.toLowerCase() === 'title') words.push(el.textContent)
    for (const ps of ['::before', '::after']) { const c = getComputedStyle(el, ps).content; if (c && c !== 'none' && c !== 'normal') for (const m of c.matchAll(/"((?:[^"\\]|\\.)*)"/g)) words.push(m[1].replace(/\\([0-9a-f]{1,6})\s?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))) }
  }
  words.push(document.title)
  for (const t of new Set(window.__tasteCanvasText || [])) words.push(t)
  // text and control colours, over what is behind them
  const backOf = (el) => { for (let a = el; a; a = a.parentElement || a.getRootNode?.().host) { const b = getComputedStyle(a).backgroundColor; const m = b.match(/[\d.]+/g); if (m && (m[3] == null || +m[3] > 0.95)) return b } return 'rgb(255, 255, 255)' }
  const text = [], fills = []
  for (const el of all) {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect()
    if (r.width < 1 || r.height < 1 || cs.visibility === 'hidden' || +cs.opacity === 0) continue
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) text.push([cs.color, backOf(el.parentElement || el), el.tagName.toLowerCase()])
    if (/^(BUTTON|INPUT|SELECT|A)$/.test(el.tagName) || el.getAttribute('role') === 'button') { const m = cs.backgroundColor.match(/[\d.]+/g); if (m && (m[3] == null || +m[3] > 0.05)) fills.push([cs.backgroundColor, backOf(el.parentElement || el), el.tagName.toLowerCase()]) }
  }
  // where live text sits (its words are judged as words, so its glyphs are left out of the pixel comparison)
  const textBoxes = []
  // text that paints nothing (transparent, faded out) masks nothing: a copied picture under it is still seen
  const alpha = (c) => { const m = String(c).match(/[\d.]+/g); return !m ? 1 : m.length > 3 ? +m[3] : 1 }
  const paints = (el) => {
    let op = 1, clip = false
    for (let a = el; a; a = a.parentElement || a.getRootNode?.().host) { const c = getComputedStyle(a); op *= +c.opacity; if (/text/.test(c.backgroundClip + ' ' + (c.webkitBackgroundClip || ''))) clip = true }
    if (op < 0.05) return false
    const cs = getComputedStyle(el)
    return clip || alpha(cs.webkitTextFillColor || cs.color) > 0.05 || alpha(cs.color) > 0.05 && !cs.webkitTextFillColor || cs.textShadow !== 'none' || parseFloat(cs.webkitTextStrokeWidth) > 0
  }
  for (const r of roots) { const tw = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode()) && textBoxes.length < 4000) { if (!n.textContent.trim() || (n.parentElement && !paints(n.parentElement))) continue; const rg = document.createRange(); rg.selectNodeContents(n); const el = n.parentElement; for (const b of rg.getClientRects()) { if (!(b.width > 0 && b.height > 0)) continue; const hit = b.top < innerHeight && b.bottom > 0 ? (r.elementFromPoint || document.elementFromPoint).call(r.elementFromPoint ? r : document, b.left + b.width / 2, b.top + b.height / 2) : el; if (hit && el && !(el.contains(hit) || hit.contains(el))) continue; textBoxes.push([b.left + scrollX, b.top + scrollY, b.width, b.height]) } } }
  return { textBoxes, rasters: [...rasters, ...(window.__tasteRasters || []).map((x) => ({ ...x, u: x.how }))], words: words.join('\n'), text, fills }
}

// lookalikes folded to Latin before names are matched (Cyrillic and Greek letters that render as Latin ones)
const CONF = { 'а': 'a', 'в': 'b', 'е': 'e', 'ё': 'e', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'р': 'p', 'с': 'c', 'т': 't', 'у': 'y', 'х': 'x', 'і': 'i', 'ї': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'ɡ': 'g', 'ӏ': 'l', 'ԛ': 'q', 'ԝ': 'w', 'ү': 'y', 'һ': 'h', 'α': 'a', 'β': 'b', 'ε': 'e', 'η': 'n', 'ι': 'i', 'κ': 'k', 'ν': 'v', 'ο': 'o', 'ρ': 'p', 'τ': 't', 'υ': 'u', 'χ': 'x', 'ω': 'w', 'ℓ': 'l', 'ı': 'i' }
/** NFKC, no zero-width or soft characters, no accents, lookalikes folded: "Ver​cеl" reads "Vercel" */
export function fold(s) {
  return String(s || '').normalize('NFKC').replace(/[­͏؜ᅟᅠ឴឵᠋-᠏​-‏‪-‮⁠-⁯ㅤ︀-️﻿ﾠ]/g, '')
    .normalize('NFKD').replace(/\p{M}/gu, '').replace(/./gu, (c) => { const l = c.toLowerCase(), f = CONF[l]; return f ? (c === l ? f : f.toUpperCase()) : c })
}

const STOP = new Set('a an the and or but of to in on at for with by from as is are was were be been it its this that these those you your we our i my me he she they them his her their not no so if then than too very can will just do does did have has had into over under up down out about more most all any each every new one two'.split(' '))
const wordsOf = (s) => fold(s).toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) || []
/** runs of 5 words shared with the source text, skipping runs made only of small words */
export function sharedRuns(text, sourceText, n = 5) {
  const src = wordsOf(sourceText), set = new Set()
  for (let i = 0; i + n <= src.length; i++) set.add(src.slice(i, i + n).join(' '))
  const w = wordsOf(text), hits = new Set()
  for (let i = 0; i + n <= w.length; i++) { const g = w.slice(i, i + n); if (g.every((x) => STOP.has(x))) continue; const k = g.join(' '); if (set.has(k)) hits.add(k) }
  return [...hits]
}
