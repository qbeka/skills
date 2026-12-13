// Crops of the real page at 2x, for the board's breakdown: the top bar, the logo, the headline and type, the buttons at rest,
// hover, press and focus, a field, a card, chips, a list, the footer, the logo wall, a few icons, the motif, each section,
// and a patch of every colour where it is painted. Each crop says where its element sits inside it, so the board can draw
// redlines (radius, padding, height) over it. The real words come along: headline, nav labels, buttons, section titles, stats.
// The page loads a second time in its own 2x context once the measuring is done, so nothing here reads as motion.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { INIT, CONSENT, HIDE_PROMO } from './inpage.js'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** in the page: what to crop and the real words. Elements are kept on window.__tasteCrop for the states pass */
export function CROP_PLAN(sections) {
  const vw = innerWidth
  const els = (window.__tasteCrop = [])
  const keep = (el) => (els.push(el), els.length - 1)
  const R = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) } }
  const shown = (el) => {
    if (!el || !el.isConnected) return false
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
    if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || cs.display === 'none') return false
    for (let e = el; e && e !== document.body; e = e.parentElement) if (+getComputedStyle(e).opacity < 0.05) return false
    return r.right > 0 && r.left < vw
  }
  const txt = (el) => (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim()
  // colours come back as lab(), oklch() or rgb(): a 1px canvas turns any of them into rgba numbers
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), memo = {}
  const rgba = (c) => { if (memo[c]) return memo[c]; cv.clearRect(0, 0, 1, 1); cv.fillStyle = 'rgba(0,0,0,0)'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return (memo[c] = [d[0], d[1], d[2], +(d[3] / 255).toFixed(2)]) }
  const css = (c) => { const [r, g, b, a] = rgba(c); return a >= 0.99 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a})` }
  const solid = (c) => rgba(c)[3] > 0.05
  const chroma = (c) => { const [r, g, b] = rgba(c); return (Math.max(r, g, b) - Math.min(r, g, b)) / 255 }
  const groundOf = (el) => { for (let e = el.parentElement; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (solid(c)) return css(c) } return 'rgb(255, 255, 255)' }
  const style = (el) => {
    const cs = getComputedStyle(el)
    const bw = parseFloat(cs.borderTopWidth) || 0
    return {
      bg: css(cs.backgroundColor), color: css(cs.color), radius: Math.round(parseFloat(cs.borderTopLeftRadius) || 0),
      pad: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map((v) => Math.round(parseFloat(v) || 0)),
      border: bw && cs.borderTopStyle !== 'none' ? `${bw}px ${css(cs.borderTopColor)}` : '', shadow: cs.boxShadow !== 'none' ? cs.boxShadow : '',
      font: { size: Math.round(parseFloat(cs.fontSize) * 10) / 10, weight: +cs.fontWeight || 400, lh: cs.lineHeight, ls: cs.letterSpacing, family: cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(), upper: cs.textTransform === 'uppercase', italic: cs.fontStyle === 'italic' },
      opacity: +cs.opacity, filter: cs.filter !== 'none' ? cs.filter : '', ground: groundOf(el),
    }
  }
  const plan = []
  const add = (id, kind, el, extra = {}) => { if (!el || !shown(el)) return null; const box = R(el); if (box.w < 4 || box.h < 4) return null; const p = { id, kind, i: keep(el), box, style: style(el), text: txt(el).slice(0, 160), ...extra }; plan.push(p); return p }
  const all = [...document.querySelectorAll('body *')].filter((e) => !e.closest('[aria-hidden="true"], script, style, noscript, template'))
  const inHeader = (e) => !!e.closest('header, nav, [role=banner]') && R(e).y < 160

  // the top bar and its logo
  const bars = [...document.querySelectorAll('header, nav, [role=banner]')].filter((e) => shown(e)).map((e) => [e, R(e)]).filter(([, r]) => r.y < 140 && r.w >= vw * 0.6 && r.h >= 30 && r.h <= 180)
  const bar = bars.sort((a, b) => b[1].w * b[1].h - a[1].w * a[1].h)[0]?.[0]
  const navLabels = bar ? [...bar.querySelectorAll('a, button')].filter((e) => shown(e) && txt(e) && txt(e).length <= 24 && R(e).y < 140).map((e) => txt(e)) : []
  if (bar) add('nav', 'nav', bar, { labels: [...new Set(navLabels)].slice(0, 10) })
  const logoCands = [...document.querySelectorAll('a[href="/"], a[href^="/?"], a[href="./"], a[aria-label*="home" i], [class*="logo" i], [id*="logo" i]')].filter((e) => shown(e) && R(e).y < 140 && R(e).h <= 80 && R(e).w <= 320)
  const logo = logoCands.map((e) => e.querySelector('svg, img') || e).find((e) => shown(e) && R(e).w >= 12)
  if (logo) add('logo', 'logo', logo, { label: logo.getAttribute('aria-label') || logo.getAttribute('alt') || logo.closest('a')?.getAttribute('aria-label') || '' })

  // type: the headline, section headings, a paragraph, a small caps label
  const texty = all.filter((e) => e.childElementCount <= 6 && txt(e) && shown(e))
  const big = texty.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || /^H[1-6]$/.test(e.tagName))
  const fsOf = (e) => parseFloat(getComputedStyle(e).fontSize) || 0
  const h1 = [...document.querySelectorAll('h1')].find((e) => shown(e) && R(e).y < 1100) || big.filter((e) => R(e).y < 1000 && !inHeader(e)).sort((a, b) => fsOf(b) - fsOf(a))[0]
  const two = (e) => { const parts = [...e.querySelectorAll('span, em, strong, b')].filter((s) => txt(s) && getComputedStyle(s).color !== getComputedStyle(e).color); return parts.length ? { tone2: css(getComputedStyle(parts[0]).color), second: txt(parts[0]).slice(0, 120) } : null }
  if (h1) add('h1', 'type', h1, { role: 'headline', two: two(h1) })
  // the line under the headline
  const sub = h1 && big.filter((e) => e !== h1 && !h1.contains(e) && !e.contains(h1) && R(e).y > R(h1).y + R(h1).h - 4 && R(e).y < R(h1).y + R(h1).h + 220 && fsOf(e) < fsOf(h1) && fsOf(e) >= 14 && txt(e).length >= 20 && !e.closest('a, button, label')).sort((a, b) => R(a).y - R(b).y)[0]
  if (sub) add('sub', 'type', sub, { role: 'lead' })
  const heads = [...document.querySelectorAll('h2, h3')].filter((e) => shown(e) && fsOf(e) >= 20 && txt(e).length >= 3 && txt(e).length <= 140 && R(e).y > 700)
  const seenSize = new Set()
  for (const h of heads) { const k = Math.round(fsOf(h)); if (seenSize.has(k) && seenSize.size >= 2) continue; if (plan.filter((p) => p.kind === 'type' && p.role === 'heading').length >= 3) break; seenSize.add(k); add('head-' + plan.length, 'type', h, { role: 'heading', two: two(h) }) }
  const para = big.find((e) => e.tagName === 'P' && txt(e).length >= 60 && !/by continuing|cookie|privacy|terms of|acknowledge|consent|\bdisclos/i.test(txt(e)) && fsOf(e) >= 13 && fsOf(e) <= 20 && R(e).y > 600 && !e.closest('footer'))
  if (para) add('body', 'type', para, { role: 'body' })
  const caps = big.find((e) => getComputedStyle(e).textTransform === 'uppercase' && fsOf(e) <= 14 && txt(e).length >= 4 && txt(e).length <= 60 && !inHeader(e))
  if (caps) add('label', 'type', caps, { role: 'label' })

  // buttons: one of each look (filled accent first, then the other fills, then outlines); live states come later
  const btns = [...document.querySelectorAll('a, button, [role=button], input[type=submit]')].filter((e) => {
    if (!shown(e)) return false
    const r = R(e), cs = getComputedStyle(e), t = txt(e) || e.value || ''
    // (a region or language picker is the site's plumbing, not its buttons)
    if (/\((english|français|deutsch|español)\)|^(english|français|deutsch|español)$|country|region|language|cookie/i.test(t) || e.closest('[class*=locale i], [class*=geo i], [id*=locale i], [class*=cookie i], [id*=consent i]')) return false
    return r.h >= 26 && r.h <= 72 && r.w >= 44 && r.w <= 360 && t.length >= 2 && t.length <= 32 && (solid(cs.backgroundColor) || (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none'))
  })
  const looks = new Map()
  for (const b of btns) { const cs = getComputedStyle(b); const k = solid(cs.backgroundColor) ? 'fill ' + css(cs.backgroundColor) : 'line ' + css(cs.borderTopColor); if (!looks.has(k)) looks.set(k, b) }
  const ranked = [...looks.entries()].sort((a, b) => (b[0].startsWith('fill') - a[0].startsWith('fill')) || chroma(b[0].slice(5)) - chroma(a[0].slice(5)))
  ranked.slice(0, 3).forEach(([k, b], n) => add('button-' + n, 'button', b, { look: k.startsWith('fill') ? 'filled' : 'outlined', states: true, inNav: inHeader(b) }))

  // a field, with the box it sits in when the button shares it
  const field = [...document.querySelectorAll('input[type=email], input[type=text], input[type=search], input:not([type]), textarea')].find((e) => shown(e) && R(e).w >= 120)
  if (field) {
    let box = field
    for (let e = field.parentElement, k = 0; e && k < 3; e = e.parentElement, k++) { const cs = getComputedStyle(e); if ((parseFloat(cs.borderTopWidth) > 0 || solid(cs.backgroundColor)) && R(e).h <= R(field).h * 2.2 && R(e).w <= 760) { box = e; break } }
    add('field', 'field', box, { placeholder: field.getAttribute('placeholder') || '', input: keep(field), states: true })
  }

  // a card: one of two or more like boxes, past the first screen
  const likeSibs = (e) => { const p = e.parentElement; if (!p) return 0; const r = R(e); return [...p.children].filter((c) => { const q = R(c); return Math.abs(q.w - r.w) < r.w * 0.12 + 2 && Math.abs(q.h - r.h) < r.h * 0.2 + 2 }).length }
  const cardish = (e) => { const cs = getComputedStyle(e); return parseFloat(cs.borderTopLeftRadius) >= 4 && (solid(cs.backgroundColor) && css(cs.backgroundColor) !== groundOf(e) || parseFloat(cs.borderTopWidth) > 0 || cs.boxShadow !== 'none') }
  const card = all.find((e) => { const r = R(e); return r.y > 700 && r.w >= 220 && r.w <= 760 && r.h >= 160 && r.h <= 760 && shown(e) && cardish(e) && likeSibs(e) >= 2 && txt(e).length >= 3 && !e.closest('footer') })
  if (card) add('card', 'card', card, { siblings: likeSibs(card) })

  // chips: a run of small rounded labels (tabs, filters, tags)
  const chip = all.find((e) => { const r = R(e), cs = getComputedStyle(e), t = txt(e); return r.h >= 20 && r.h <= 40 && r.w <= 220 && t && t.length <= 24 && e.childElementCount <= 3 && parseFloat(cs.borderTopLeftRadius) >= Math.min(8, r.h / 2 - 1) && (solid(cs.backgroundColor) || parseFloat(cs.borderTopWidth) > 0) && !inHeader(e) && likeSibs(e) >= 3 && shown(e) })
  if (chip) { const row = chip.parentElement; const rr = R(row); add('chips', 'chips', rr.w <= 900 && rr.h <= 120 ? row : chip, { labels: [...row.children].map(txt).filter(Boolean).slice(0, 6) }) }

  // a list of three or more rows
  const list = [...document.querySelectorAll('ul, ol')].find((u) => { const li = [...u.children].filter((c) => c.tagName === 'LI' && shown(c) && txt(c).length >= 6); const r = R(u); return li.length >= 3 && r.w >= 200 && r.w <= 900 && r.h <= 700 && !inHeader(u) && !u.closest('footer, nav') })
  if (list) add('list', 'list', list, { rows: [...list.children].map(txt).filter(Boolean).slice(0, 6) })

  // the footer, its first screen
  const foot = [...document.querySelectorAll('footer, [role=contentinfo]')].filter(shown).sort((a, b) => R(b).h - R(a).h)[0]
  if (foot) add('footer', 'footer', foot)

  // the logo wall: a run of like cells each holding one picture and no words; the row is the specimen
  const wallCell = all.find((e) => { if (inHeader(e) || e.closest('footer')) return false; const pics = e.querySelectorAll('img, svg'); const r = R(e); return pics.length >= 1 && pics.length <= 2 && !txt(e).replace(/[^\p{L}]/gu, '') && r.h >= 20 && r.h <= 200 && r.w >= 40 && r.w <= 320 && likeSibs(e) >= 4 && shown(e) })
  if (wallCell) {
    const row = wallCell.parentElement, pic = wallCell.querySelector('img, svg'), cs = getComputedStyle(pic), ccs = getComputedStyle(wallCell)
    let op = 1; for (let e = pic; e && e !== row; e = e.parentElement) op *= +getComputedStyle(e).opacity
    add('logowall', 'logowall', R(row).h <= 420 ? row : wallCell, { cells: row.children.length, opacity: +op.toFixed(2), filter: cs.filter !== 'none' ? cs.filter : '', cellBorder: parseFloat(ccs.borderTopWidth) > 0 ? `${ccs.borderTopWidth} ${css(ccs.borderTopColor)}` : '', cellBg: solid(ccs.backgroundColor) ? css(ccs.backgroundColor) : '', cellRadius: parseFloat(ccs.borderTopLeftRadius) || 0, cell: R(wallCell) })
  }

  // icons: up to four distinct UI glyphs, each set beside a short label (in a link, button or row), never a piece of an
  // illustration: line icons first, since a stroke family is the part of an icon set that says something
  const cand = []
  for (const s of document.querySelectorAll('svg')) {
    const r = R(s)
    if (r.w < 12 || r.w > 32 || r.h < 12 || r.h > 32 || !shown(s) || inHeader(s) || s.closest('footer') || s.parentElement?.closest('svg') || (wallCell && wallCell.parentElement?.contains(s))) continue
    let host = s.parentElement, ok = false
    for (let i = 0; i < 3 && host; i++, host = host.parentElement) {
      const hr = R(host), txt = (host.innerText || '').trim()
      if (hr.h > 90 || hr.w > 700) break
      if (txt.length >= 2 && txt.length <= 60 && !host.querySelector('img, video, canvas, picture')) { ok = true; break }
    }
    if (!ok) continue
    const part = s.querySelector('path, circle, rect, line, polyline, polygon'); if (!part) continue
    const ps = getComputedStyle(part), sig = s.innerHTML.length + ':' + (s.getAttribute('viewBox') || '')
    if (cand.some((x) => x.sig === sig)) continue
    cand.push({ s, sig, stroke: ps.stroke !== 'none' && ps.stroke !== 'transparent' ? parseFloat(ps.strokeWidth) || 1 : 0, cap: ps.strokeLinecap, join: ps.strokeLinejoin, fill: ps.fill !== 'none' && ps.fill !== 'transparent' && !/rgba\(0, 0, 0, 0\)/.test(ps.fill) })
    if (cand.length >= 24) break
  }
  const icons = [...cand.filter((c) => c.stroke), ...cand.filter((c) => !c.stroke)].slice(0, 4)
  icons.forEach((ic, n) => add('icon-' + n, 'icon', ic.s, { stroke: ic.stroke, cap: ic.cap, join: ic.join, filled: ic.fill, vb: ic.s.getAttribute('viewBox') || '' }))

  // the motif: devices or products shown big, else the hero's biggest picture
  const DEVICE = /\b(iphone|ipad|mac|macbook|watch|phone|device|laptop|tablet|airpods|headphone|camera|console|controller|speaker|synth|product|hardware|render)\b/i
  const pics = [...document.querySelectorAll('img, picture, video')].filter((e) => shown(e) && R(e).w >= 200 && R(e).h >= 150).map((e) => ({ e, r: R(e), dev: DEVICE.test([e.getAttribute('alt'), e.getAttribute('src'), e.currentSrc, e.getAttribute('poster')].join(' ')) }))
  const motif = pics.filter((p) => p.dev).sort((a, b) => a.r.y - b.r.y)[0] || pics.filter((p) => p.r.y < 1400).sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h)[0]
  if (motif) add('motif', 'motif', motif.e, { device: motif.dev, alt: motif.e.getAttribute('alt') || '', video: motif.e.tagName === 'VIDEO', count: pics.filter((p) => p.dev).length })
  const photo = pics.find((p) => !p.dev && p !== motif && p.r.y > 900)
  if (photo) add('picture', 'picture', photo.e, { alt: photo.e.getAttribute('alt') || '' })

  // sections, as the outline measured them (top to bottom, at most six, each up to one screen tall)
  for (const [n, s] of (sections || []).slice(0, 6).entries()) plan.push({ id: 'section-' + (n + 1), kind: 'section', box: { x: 0, y: Math.round(s.y), w: vw, h: Math.round(Math.min(s.h, 900)) }, n: n + 1, full: Math.round(s.h) })

  // where each colour is painted: the biggest moderate box per background colour, and the biggest text per text colour
  const paints = new Map()
  for (const e of all) {
    if (!shown(e)) continue
    const r = R(e), cs = getComputedStyle(e)
    if (solid(cs.backgroundColor) && r.w >= 24 && r.h >= 16 && r.w <= 900 && r.h <= 600) { const k = 'bg ' + css(cs.backgroundColor), a = r.w * r.h; if (!paints.has(k) || paints.get(k).a < a) paints.set(k, { e, a, as: 'bg', c: css(cs.backgroundColor) }) }
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)
    if (own && r.w <= 900 && r.h <= 300) { const k = 'text ' + css(cs.color), a = parseFloat(cs.fontSize) * Math.min(80, txt(e).length); if (!paints.has(k) || paints.get(k).a < a) paints.set(k, { e, a, as: 'text', c: css(cs.color) }) }
  }
  ;[...paints.values()].sort((a, b) => b.a - a.a).slice(0, 14).forEach((p, n) => add('paint-' + n, 'paint', p.e, { as: p.as, c: p.c }))

  // the real words
  const stats = big.filter((e) => /^[$€£]?\d[\d,.]*\s?[%x×+KMBk]*\+?$/.test(txt(e)) && fsOf(e) >= 26).slice(0, 6).map((e) => {
    let label = ''; for (let p = e.parentElement, k = 0; p && k < 3 && !label; p = p.parentElement, k++) label = txt(p).replace(txt(e), '').trim().slice(0, 80)
    return { value: txt(e), label }
  })
  const words = {
    title: document.title, headline: h1 ? txt(h1).slice(0, 160) : '', sub: sub ? txt(sub).slice(0, 220) : '', body: para ? txt(para).slice(0, 260) : '', nav: [...new Set(navLabels)].slice(0, 10),
    buttons: [...new Set(btns.map((b) => txt(b) || b.value).filter(Boolean))].slice(0, 10),
    heads: [...document.querySelectorAll('h2, h3')].filter((e) => shown(e) && txt(e).length >= 3 && txt(e).length <= 160).slice(0, 12).map((e) => ({ text: txt(e), size: Math.round(fsOf(e)), two: two(e) })),
    stats, labels: big.filter((e) => getComputedStyle(e).textTransform === 'uppercase' && fsOf(e) <= 14 && txt(e).length >= 4 && txt(e).length <= 60).slice(0, 6).map(txt),
  }
  return { plan, words, height: document.documentElement.scrollHeight }
}

/** in the page: hide what is fixed or sticky (a bar that would sit over every crop), or show it again */
function FIXED(on) {
  if (!window.__tasteFixed) window.__tasteFixed = [...document.querySelectorAll('body *')].filter((e) => /fixed|sticky/.test(getComputedStyle(e).position))
  for (const e of window.__tasteFixed) e.style.setProperty('visibility', on ? '' : 'hidden', on ? '' : 'important')
}

/** where element i is in the viewport now */
// anything drawn in a box: a word or a picture at some opacity, inside the viewport box
function SHOWS(c) {
  const op = (e) => { let o = 1; for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.visibility === 'hidden' || cs.display === 'none') return 0; o *= +cs.opacity } return o }
  const inBox = (r) => r.width > 2 && r.height > 2 && r.right > c.x && r.left < c.x + c.width && r.bottom > c.y && r.top < c.y + c.height
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(), k = 0; n && k < 4000; n = w.nextNode(), k++) {
    if (!n.textContent.trim()) continue
    const g = document.createRange(); g.selectNodeContents(n)
    if (inBox(g.getBoundingClientRect()) && op(n.parentElement) > 0.15) return true
  }
  return [...document.querySelectorAll('img, video, canvas, svg')].some((m) => inBox(m.getBoundingClientRect()) && op(m) > 0.15 && m.getBoundingClientRect().width > 40)
}
// a line of type is cropped by its glyphs too: a headline can draw wider than its box (tight boxes, negative tracking)
function WHERE([i, text]) {
  const e = window.__tasteCrop[i]; if (!e) return null
  const r = e.getBoundingClientRect()
  let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom
  if (text) { const g = document.createRange(); g.selectNodeContents(e); const q = g.getBoundingClientRect(); if (q.width) { x0 = Math.min(x0, q.left); y0 = Math.min(y0, q.top); x1 = Math.max(x1, q.right); y1 = Math.max(y1, q.bottom) } }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/**
 * load url in a 2x context, plan the crops and take them; writes <dir>/crops/*.png|jpg and returns { crops, words }
 * sections: the outline's sections ({ y, h }), so the section crops match the outline
 */
export async function captureCrops(browser, url, dir, sections, log = () => {}) {
  const out = join(dir, 'crops')
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'en-US', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36' })
  try {
    const page = await ctx.newPage()
    await page.addInitScript(INIT)
    ctx.on('page', (p) => p !== page && p.close().catch(() => {}))
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await Promise.race([page.waitForLoadState('load').catch(() => {}), sleep(5000)])
    await Promise.race([page.evaluate(() => document.fonts.ready.then(() => 1)).catch(() => {}), sleep(3000)])
    await sleep(800)
    await page.evaluate(CONSENT).catch(() => '')
    await sleep(300)
    await page.evaluate(HIDE_PROMO).catch(() => 0)
    // down the page and back: lazy pictures load and reveals play out before anything is cropped
    const H = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < Math.min(H, 24000); y += 700) { await page.evaluate((y) => scrollTo(0, y), y); await sleep(110) }
    await page.evaluate(() => scrollTo(0, 0))
    await sleep(600)
    await page.mouse.move(2, 2)
    let { plan, words } = await page.evaluate(CROP_PLAN, sections || [])
    // the live states last: a press can open a menu or move the page on, and nothing else should see that
    plan = [...plan.filter((p) => !p.states), ...plan.filter((p) => p.states)]
    const stopClicks = () => page.evaluate(() => { const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation() }; for (const k of ['click', 'auxclick', 'submit']) addEventListener(k, stop, true) })
    // a press is a real mouse down and up: the click it makes must not follow a link or submit a form
    await stopClicks()
    const crops = []
    const shot = async (p, name, clip, type) => {
      const file = `${name}.${type === 'jpeg' ? 'jpg' : 'png'}`
      writeFileSync(join(out, file), await page.screenshot({ clip, type, ...(type === 'jpeg' ? { quality: 86 } : {}), animations: 'disabled' }))
      return file
    }
    // the bar and the logo first, at the top, where they are drawn as the first screen shows them
    for (let p of plan) {
      try {
        // the page went somewhere (a press that navigated): load it again and find the same element by its plan id
        if (p.i != null && !(await page.evaluate(() => !!window.__tasteCrop).catch(() => false))) {
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {})
          await sleep(2500)
          await page.evaluate(CONSENT).catch(() => ''); await page.evaluate(HIDE_PROMO).catch(() => 0)
          const again = await page.evaluate(CROP_PLAN, sections || [])
          await stopClicks()
          const same = again.plan.find((q) => q.id === p.id)
          if (!same) continue
          p = { ...same, states: p.states }
        }
        const fixedOk = p.kind === 'nav' || p.kind === 'logo' || (p.box.y < 160 && p.kind !== 'section')
        await page.evaluate(FIXED, fixedOk)
        // scroll so the element sits a little below the top (whole when it fits)
        const pad = p.kind === 'section' ? 0 : p.kind === 'paint' ? 6 : p.kind === 'nav' || p.kind === 'footer' ? 0 : p.kind === 'type' ? Math.max(24, Math.round((p.style?.font?.size || 0) * 0.45)) : 24
        const want = p.kind === 'nav' || p.kind === 'logo' ? 0 : Math.max(0, p.box.y - (p.box.h + 2 * pad < 760 ? 120 : 0))
        await page.evaluate((y) => scrollTo(0, y), want)
        await sleep(p.kind === 'section' ? 450 : 260)
        // entrances the scroll just started (reveals, staggers) run to their end before the shot, 1.6 s at most
        await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getComputedTiming?.().iterations !== Infinity).map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 1600))])).catch(() => {})
        // pictures and videos in view drawn before the shot (lazy images decode, a video shows a frame, not its blank poster)
        if (p.kind === 'motif' || p.kind === 'picture' || p.kind === 'section') {
          await page.waitForFunction(() => [...document.querySelectorAll('img, video')].filter((m) => { const r = m.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 40 }).every((m) => (m.tagName === 'IMG' ? m.complete && m.naturalWidth > 0 : m.readyState >= 2)), null, { timeout: 3000 }).catch(() => {})
          await page.evaluate(() => Promise.all([...document.querySelectorAll('video')].filter((v) => { const r = v.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight }).map((v) => { v.muted = true; return v.play?.().catch(() => {}) }))).catch(() => {})
          await sleep(p.kind === 'section' ? 200 : 700)
        }
        const live = p.i != null ? await page.evaluate(WHERE, [p.i, p.kind === 'type']) : { x: p.box.x, y: p.box.y - (await page.evaluate(() => scrollY)), w: p.box.w, h: p.box.h }
        if (!live || live.w < 2 || live.h < 2) continue
        const cap = p.kind === 'footer' ? 700 : p.kind === 'section' ? 900 : 860
        const x0 = Math.max(0, Math.floor(live.x - pad)), y0 = Math.max(0, Math.floor(live.y - pad))
        const x1 = Math.min(1440, Math.ceil(live.x + live.w + pad)), y1 = Math.min(900, Math.ceil(live.y + Math.min(live.h, cap) + pad))
        if (x1 - x0 < 4 || y1 - y0 < 4) continue
        const clip = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
        // a section or a line still hidden (a pinned track, a reveal that waits for more scroll) would crop as a blank: skipped
        if ((p.kind === 'section' || p.kind === 'type' || p.kind === 'card') && !(await page.evaluate(SHOWS, clip).catch(() => true))) { log(`crop ${p.id}: nothing visible yet, skipped`); continue }
        const big = clip.width * clip.height > 260000
        const type = big || p.kind === 'motif' || p.kind === 'picture' ? 'jpeg' : 'png'
        const c = { id: p.id, kind: p.kind, file: await shot(p, p.id, clip, type), css: [clip.width, clip.height], el: { x: Math.round(live.x - x0), y: Math.round(live.y - y0), w: Math.round(live.w), h: Math.round(Math.min(live.h, cap)) }, at: p.box, style: p.style, text: p.text }
        for (const k of ['labels', 'label', 'role', 'two', 'look', 'placeholder', 'siblings', 'rows', 'cells', 'opacity', 'filter', 'cellBorder', 'cellBg', 'cellRadius', 'cell', 'stroke', 'cap', 'join', 'filled', 'vb', 'device', 'alt', 'video', 'count', 'n', 'full', 'as', 'c', 'inNav']) if (p[k] !== undefined) c[k] = p[k]
        // live states: hover, press and keyboard focus, each a crop of the same box
        if (p.states && p.kind === 'button') {
          c.states = {}
          const cx = live.x + live.w / 2, cy = live.y + live.h / 2
          await page.mouse.move(cx, cy, { steps: 3 }); await sleep(420)
          c.states.hover = await shot(p, p.id + '-hover', clip, type)
          await page.mouse.down(); await sleep(140)
          c.states.press = await shot(p, p.id + '-press', clip, type)
          await page.mouse.up(); await page.mouse.move(2, 2); await sleep(300)
          // (keyboard first, so the browser shows the focus ring a keyboard user sees)
          await page.keyboard.press('Shift')
          await page.evaluate((i) => window.__tasteCrop[i]?.focus?.({ preventScroll: true }), p.i); await sleep(260)
          c.states.focus = await shot(p, p.id + '-focus', clip, type)
          await page.evaluate(() => document.activeElement?.blur?.())
          // a click may have opened a menu or moved on: back to the page for the rest
          if (page.url().split('#')[0] !== url.split('#')[0]) { await page.goBack().catch(() => {}); await sleep(800) }
          await page.keyboard.press('Escape').catch(() => {})
        }
        if (p.states && p.kind === 'field' && p.input != null) {
          c.states = {}
          await page.keyboard.press('Shift')
          await page.evaluate((i) => window.__tasteCrop[i]?.focus?.({ preventScroll: true }), p.input); await sleep(260)
          c.states.focus = await shot(p, p.id + '-focus', clip, type)
          await page.evaluate(() => document.activeElement?.blur?.())
        }
        crops.push(c)
      } catch (e) { log(`crop ${p.id}: ${String(e.message).slice(0, 100)}`) }
    }
    await page.evaluate(FIXED, true).catch(() => {})
    writeFileSync(join(out, 'crops.json'), JSON.stringify({ crops, words }, null, 1))
    return { crops, words }
  } finally {
    await ctx.close().catch(() => {})
  }
}
