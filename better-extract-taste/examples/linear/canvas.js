/* Taste canvas runtime (better-extract-taste). Plain script, no build, works from file://.
   Pieces are <template data-name data-w [data-col] [data-h]> in index.html; each mounts in its own shadow root.
   Optional script per piece: taste.setup('id', (root) => cleanup?)
   ?solo=<id>  one piece alone at 1:1      ?film=1  scripted 15s pan, sets window.__filmDone
   ?film=1&clock=step  frame-stable: the recorder calls window.__filmStep(ms) per frame */
;(() => {
  'use strict'
  const setups = new Map()
  const Q = new URLSearchParams(location.search)
  const FILM = Q.get('film') === '1'
  const STEP = Q.get('clock') === 'step'
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches && !FILM
  window.taste = { setup: (id, fn) => setups.set(String(id), fn) }

  // the board: a flat grey ground (near-black for a dark taste), square tiles, a grey "Kind · descriptor" caption with a ⠿ handle
  // above each one, and the zoom control in the bottom-right corner
  const CSS = `
:root{--cv:#e9e9eb;--cv-cap:#6e6e73;--cv-ink-2:#1d1d1f;--cv-line:rgba(0,0,0,.07);--cv-tile:0 0 0 1px rgba(0,0,0,.035);--cv-panel:#fdfdfd;--cv-panel-line:rgba(0,0,0,.08);--cv-hover:rgba(0,0,0,.05);--cv-shadow:0 1px 2px rgba(0,0,0,.05),0 4px 14px -6px rgba(0,0,0,.12)}
body[data-theme=dark]{--cv:#141414;--cv-cap:#8a8a8e;--cv-ink-2:#ededed;--cv-line:rgba(255,255,255,.08);--cv-tile:0 0 0 1px #262626;--cv-panel:#1b1b1b;--cv-panel-line:rgba(255,255,255,.09);--cv-hover:rgba(255,255,255,.07);--cv-shadow:0 4px 14px -6px rgba(0,0,0,.6)}
html,body{margin:0;height:100%;overflow:hidden;overscroll-behavior:none}
body{background:var(--cv);color:var(--cv-cap);font:400 13px/16px Inter,ui-sans-serif,system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased}
.cv-vp{position:fixed;inset:0;overflow:hidden;touch-action:none;outline:none;cursor:default}
.cv-world{position:absolute;left:0;top:0;transform-origin:0 0}
.cv-world.cv-moving{will-change:transform}
.cv-item{position:absolute;left:0;top:0}
.cv-item.cv-lift{z-index:2}
.cv-item.cv-lift .cv-frame{box-shadow:var(--cv-tile),0 18px 40px -18px rgba(0,0,0,.35)}
.cv-label{position:absolute;left:0;bottom:100%;display:flex;align-items:center;gap:8px;padding-bottom:9px;white-space:nowrap;transform-origin:0 100%;transform:scale(var(--inv,1));max-width:calc(var(--w) / var(--inv,1));cursor:grab;user-select:none;-webkit-user-select:none;outline:none}
.cv-label:active{cursor:grabbing}
.cv-name{color:var(--cv-cap);overflow:hidden;text-overflow:ellipsis;min-width:0;letter-spacing:-.003em}
.cv-name b{font-weight:400;color:var(--cv-cap)}
.cv-grip{flex:none;width:8px;height:12px;color:var(--cv-cap);opacity:.75;transition:opacity 140ms}
.cv-label:hover .cv-grip{opacity:1}
.cv-world.cv-tiny .cv-label{opacity:0;pointer-events:none}
.cv-name[data-copied]::after{content:" · copied";color:var(--cv-cap)}
.cv-frame{position:relative;overflow:hidden;box-shadow:var(--cv-tile);background:#fff;container-type:inline-size}
.cv-frame>div{min-height:24px}
.cv-bar{position:fixed;right:16px;bottom:16px;display:flex;align-items:center;gap:0;padding:3px 4px;border-radius:10px;background:var(--cv-panel);box-shadow:0 0 0 1px var(--cv-panel-line),var(--cv-shadow);z-index:3}
.cv-bar button{all:unset;box-sizing:border-box;height:26px;min-width:28px;padding:0 9px;border-radius:7px;text-align:center;font:400 12px/26px Inter,ui-sans-serif,system-ui,sans-serif;color:var(--cv-ink-2);font-variant-numeric:tabular-nums;cursor:default;transition:background-color 120ms}
.cv-bar button.cv-pct{min-width:52px}
.cv-bar button:hover{background:var(--cv-hover)}
.cv-bar button:focus-visible,.cv-label:focus-visible .cv-name{outline:2px solid #3b82f6;outline-offset:2px;border-radius:6px}
body.cv-film .cv-bar{display:none}
body.cv-film,body.cv-film *{cursor:none!important}
.cv-mix{position:fixed;right:16px;top:14px;z-index:3;display:grid;gap:8px;padding:10px 12px;border-radius:10px;background:var(--cv-panel);box-shadow:0 0 0 1px var(--cv-panel-line),var(--cv-shadow);color:var(--cv-ink-2);font-variant-numeric:tabular-nums}
.cv-mix label{display:flex;align-items:center;gap:10px}
.cv-mix input{width:140px;accent-color:var(--cv-ink-2)}
.cv-mix-map{display:grid;gap:3px;max-width:320px;color:var(--cv-cap)}
.cv-mix-map b{font-weight:500;color:var(--cv-ink-2)}
body.cv-film .cv-mix,body.cv-embed .cv-mix{display:none}
.cv-sr{position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}`

  const style = document.createElement('style')
  style.textContent = CSS
  document.head.prepend(style)

  document.addEventListener('DOMContentLoaded', () => {
    const tpls = [...document.querySelectorAll('template[data-name]')]
    const data = JSON.parse(document.getElementById('taste-data')?.textContent || '{}')
    const solo = Q.get('solo')
    if (solo) return renderSolo(tpls.find((t) => t.id === solo))
    start(tpls, data)
  })

  /* ---------- pieces ---------- */
  function mount(host, tpl) {
    const root = host.attachShadow({ mode: 'open' })
    const c = tpl.content.cloneNode(true)
    c.querySelectorAll('script').forEach((s) => s.remove())
    root.append(c)
    // a source tile, or a breakdown tile with a crop that is not here (a copy of the board without capture/), leaves the board and the rest re-pack instead of showing a hole
    const gone = () => host.dispatchEvent(new CustomEvent('cv-gone', { bubbles: true }))
    const isSource = /^source-/.test(tpl.id)
    root.querySelectorAll('img').forEach((m) => m.addEventListener('error', () => { if (m.closest('.rl, .pg')) return gone(); const shots = m.closest('[data-shots]'); if (shots) return shots.classList.add('gone'); if (isSource) return gone(); const x = root.querySelector('.missing'); if (x) x.hidden = false }))
    root.querySelectorAll('video').forEach((v) => {
      const stage = v.closest('.stage'), miss = () => { if (isSource) return gone(); const x = v.parentElement.querySelector('.missing'); if (x) x.hidden = false }
      // a moment clip whose file is not here (a build without capture/) leaves the rebuild on its own
      if (v.dataset.clip && v.poster) { const im = new Image(); im.onerror = () => stage?.classList.add('solo'); im.src = v.poster }
      v.addEventListener('error', () => {
        const code = v.error?.code
        if (code === 3 && !v._retry) { v._retry = 1; v.load(); return }
        if (v.dataset.clip && code !== 3) stage?.classList.add('solo')
        // a source film that will not play leaves its first screen (the poster) in place
        else if (!v.dataset.clip && v.poster) { const im = document.createElement('img'); im.src = v.poster; im.alt = ''; im.onerror = miss; v.replaceWith(im) }
        else miss()
      }, true)
      if (v.dataset.src) players.add(v)
    })
    watch()
    const anims = play(root)
    const clips = [...root.querySelectorAll('video[data-clip]')].map((v) => { let c = {}; try { c = JSON.parse(v.dataset.clip) } catch {} return { v, at: +c.at || 0, cycle: +c.cycle || 3000 } })
    // a source clip loops on the same clock as the rebuild beside it
    if (clips.length && !FILM) {
      const lead = anims[0]
      const tick = () => {
        for (const c of clips) {
          if (c.v.readyState < 2) continue
          const want = c.at + (((lead?.currentTime ?? performance.now()) % c.cycle) / 1000)
          if (lead?.playState === 'paused') { if (!c.v.paused) c.v.pause(); if (Math.abs(c.v.currentTime - want) > 0.05) c.v.currentTime = want; continue }
          if (c.v.paused) c.v.play().catch(() => {})
          if (Math.abs(c.v.currentTime - want) > 0.12) c.v.currentTime = want
        }
        requestAnimationFrame(tick)
      }
      if (!reduce) requestAnimationFrame(tick); else clips.forEach((c) => { c.v.currentTime = c.at + c.cycle * 0.0006 })
    }
    let off = null
    const fn = setups.get(tpl.id)
    if (fn) try { off = fn(root) } catch (e) { console.error('taste: setup failed for ' + tpl.id, e) }
    return { root, anims, off, clips }
  }

  /* players: clips mount their file only while on screen, at most 3 at once, biggest first, so no page asks for more decoders than it shows */
  const players = new Set(), shown = new Map()
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => {
    for (const e of es) shown.set(e.target, e.isIntersecting ? e.intersectionRect.width * e.intersectionRect.height : 0)
    const on = [...shown].filter(([, a]) => a > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([v]) => v)
    for (const v of players) {
      if (on.includes(v)) { if (!v.getAttribute('src')) { v.src = v.dataset.src; v.load() } }
      else if (v.getAttribute('src')) { v.pause(); v.removeAttribute('src'); v.load() }
    }
  }, { threshold: [0, 0.25, 0.5, 1] }) : null
  const watch = () => { for (const v of players) if (!v._seen) { v._seen = 1; if (io) io.observe(v); else { v.src = v.dataset.src } } }

  /** data-anim → WAAPI loops. Shape: {kf, cycle, easing} or {from, to, d, e, delay, cycle} */
  function play(root) {
    const list = []
    for (const el of root.querySelectorAll('[data-anim]')) {
      let spec
      try { spec = JSON.parse(el.getAttribute('data-anim')) } catch { continue }
      let kf = spec.kf, cycle = spec.cycle
      if (spec.tok === 'enter' && root.host) {
        // timed from the live tokens, so the weight slider re-times it
        const cs = getComputedStyle(root.host), d = parseFloat(cs.getPropertyValue('--taste-enter')), e = cs.getPropertyValue('--taste-ease').trim()
        if (d > 0) spec.d = d
        if (e && window.CSS.supports('transition-timing-function', e)) spec.e = e
      }
      if (!kf) {
        const a = spec.delay / cycle, b = (spec.delay + spec.d) / cycle, out = Math.min(0.985, (cycle - 380) / cycle)
        kf = [{ ...spec.from, offset: 0 }, { ...spec.from, offset: a, easing: spec.e }, { ...spec.to, offset: b }, { ...spec.to, offset: out, easing: 'cubic-bezier(.4,0,1,1)' }, { ...spec.from, opacity: 0, offset: 1 }]
      }
      try {
        const an = el.animate(kf, { duration: cycle, iterations: Infinity, easing: spec.easing || 'linear' })
        if (reduce) { an.pause(); an.currentTime = cycle * 0.6 }
        list.push(an)
      } catch (e) { console.warn('taste: bad keyframes', e) }
    }
    // replay: every loop in the tile starts again from its first frame
    const again = root.querySelector('.replay')
    if (again) {
      if (!list.length) again.hidden = true
      again.addEventListener('click', () => list.forEach((a) => { a.currentTime = 0; a.play() }))
    }
    const btn = root.querySelector('.pause')
    if (btn) {
      if (reduce || !list.length) btn.hidden = true
      btn.addEventListener('click', () => { const p = list[0]?.playState === 'paused'; list.forEach((a) => (p ? a.play() : a.pause())); btn.textContent = p ? 'Pause' : 'Play' })
    }
    return list
  }

  function renderSolo(tpl) {
    if (!tpl) { document.body.textContent = 'No piece with that id.'; return }
    document.documentElement.style.overflow = document.body.style.overflow = 'auto'
    document.body.style.background = 'transparent'
    const f = document.createElement('div')
    f.className = 'cv-frame'
    f.style.cssText = `width:${+tpl.dataset.w || 640}px;border-radius:0;box-shadow:none;${tpl.dataset.h ? `height:${tpl.dataset.h}px;` : ''}`
    const h = document.createElement('div')
    f.append(h)
    document.body.append(f)
    mount(h, tpl)
  }

  /* ---------- canvas ---------- */
  function start(tpls, data) {
    const key = 'taste-canvas:v2:' + location.pathname
    let saved = {}
    try { saved = JSON.parse(localStorage.getItem(key) || '{}') || {} } catch {}
    if (FILM) saved = {}
    const items = tpls.filter((t, i, a) => t.id && a.findIndex((x) => x.id === t.id) === i && !(t.id === 'signature' && /TODO/.test(t.dataset.name || ''))).map((tpl, i) => ({ tpl, id: tpl.id, name: tpl.dataset.name, w: Math.max(120, Math.min(4000, +tpl.dataset.w || 640)), col: +tpl.dataset.col || 0, n: i + 1, x: 0, y: 0, h: 0 }))
    const vp = el('div', 'cv-vp'), world = el('div', 'cv-world')
    vp.tabIndex = 0
    vp.setAttribute('aria-label', 'Taste canvas. Drag or scroll to pan, Command-scroll or pinch to zoom, 1 fits, 0 resets.')
    vp.append(world)
    document.body.append(vp)
    const live = el('div', 'cv-sr'); live.setAttribute('aria-live', 'polite'); document.body.append(live)
    for (const it of items) {
      const item = el('section', 'cv-item'), label = el('div', 'cv-label'), frame = el('div', 'cv-frame'), host = el('div')
      item.style.setProperty('--w', it.w + 'px')
      item.setAttribute('aria-label', it.name)
      item.dataset.id = it.id
      label.tabIndex = 0
      label.title = 'Drag to move, click to copy the name'
      // "Kind · descriptor", then the grip
      label.innerHTML = `<span class="cv-name"></span><svg class="cv-grip" viewBox="0 0 8 12" aria-hidden="true"><g fill="currentColor"><circle cx="1.6" cy="1.6" r="1.25"/><circle cx="6.4" cy="1.6" r="1.25"/><circle cx="1.6" cy="6" r="1.25"/><circle cx="6.4" cy="6" r="1.25"/><circle cx="1.6" cy="10.4" r="1.25"/><circle cx="6.4" cy="10.4" r="1.25"/></g></svg>`
      label.firstChild.textContent = it.name
      frame.style.width = it.w + 'px'
      if (it.tpl.dataset.h) frame.style.height = it.tpl.dataset.h + 'px'
      frame.append(host)
      item.append(label, frame)
      world.append(item)
      Object.assign(it, { item, label, frame })
      Object.assign(it, mount(host, it.tpl))
      grab(it)
    }
    // the board names nothing itself (the brief tile does); controls sit in the corner
    if (data.name) document.title = document.title || data.name
    if (Q.get('embed') === '1') document.body.classList.add('cv-embed')
    // a page around the board (the examples report) re-times entrances after it changes the tokens
    window.taste.retune = () => { for (const it of items) if (it.root?.querySelector?.('[data-anim*="enter"]')) { it.anims.forEach((a) => a.cancel()); it.anims = play(it.root) } }
    if (data.facets && window.tasteAssign && (data.refs || []).length === 2 && !FILM) mixer(data, items)
    const bar = el('div', 'cv-bar')
    bar.setAttribute('role', 'toolbar')
    const b = (t, label, fn) => { const x = el('button'); x.type = 'button'; x.textContent = t; x.setAttribute('aria-label', label); x.title = label; x.onclick = fn; bar.append(x); return x }
    b('−', 'Zoom out', () => zoomBy(1 / 1.25, true))
    const pctBtn = b('100%', 'Zoom to 100%', () => zoomTo(1, true))
    pctBtn.classList.add('cv-pct')
    b('+', 'Zoom in', () => zoomBy(1.25, true))
    b('Fit', 'Fit everything', () => fit(true))
    b('Reset', 'Put every tile back and fit', () => reset())
    document.body.append(bar)
    if (FILM) document.body.classList.add('cv-film')

    /* layout: tiles flow in reading order (data-col groups them, then the page order) into loose columns about as tall as
       the screen is wide for them, so Fit shows one balanced board; tiles moved by hand keep their spot until Reset */
    const GX = 96, GY = 104
    function layout() {
      for (const it of items) it.h = it.frame.offsetHeight
      const free = items.filter((it) => !it.gone && !saved.pos?.[it.id]).sort((a, b) => (a.col || 99) - (b.col || 99) || a.n - b.n)
      // flow into columns no taller than H; a new group starts a column once the one it would join is mostly full
      const flow = (H, put) => {
        let x = 0, y = 0, w = 0, group = null, bottom = 0
        for (const it of free) {
          if (y > 0 && (y + it.h > H || (it.col !== group && y > H * 0.72))) { x += w + GX; y = 0; w = 0 }
          if (put) { it.x = x; it.y = y }
          y += it.h + GY; bottom = Math.max(bottom, y - GY); w = Math.max(w, it.w); group = it.col
        }
        return { W: x + w, H: bottom + 40 }
      }
      // the column height whose board has the screen's shape, so Fit fills it
      const want = innerWidth / Math.max(1, innerHeight)
      let best = null
      const tall = Math.max(...free.map((it) => it.h), 1)
      for (let H = tall; H <= tall * 8; H *= 1.06) { const b = flow(H); const d = Math.abs(Math.log(b.W / b.H / want)); if (!best || d < best.d - 0.01) best = { H, d } }
      if (free.length) flow(best.H, true)
      for (const it of items) { const p = saved.pos?.[it.id]; if (p) { it.x = p[0]; it.y = p[1] } place(it) }
    }
    world.addEventListener('cv-gone', (e) => {
      const it = items.find((x) => x.frame.contains(e.target))
      if (!it || it.gone) return
      it.gone = true
      it.item.hidden = true
      layout()
      fit(false)
    })
    const place = (it) => (it.item.style.transform = `translate(${it.x}px,${it.y}px)`)

    /* camera */
    const cam = { x: 40, y: 80, z: 1 }
    let raf = 0, tween = null
    // the world is a layer only while it moves: at rest Chrome paints it again at the new scale, so text stays sharp at any zoom
    let still = 0
    const write = () => {
      raf = 0
      world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`
      world.classList.add('cv-moving')
      clearTimeout(still)
      still = setTimeout(() => world.classList.remove('cv-moving'), 160)
      // captions grow as the board shrinks, a little, so they stay readable without reaching the tile above; too small to read, they hide
      world.style.setProperty('--inv', String(Math.min(2.2, Math.max(1, Math.pow(1 / cam.z, 0.62)))))
      world.classList.toggle('cv-tiny', cam.z < 0.16)
      pctBtn.textContent = Math.round(cam.z * 100) + '%'
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(write) }
    const set = (x, y, z) => { cam.x = x; cam.y = y; cam.z = Math.min(4, Math.max(0.04, z)); schedule(); save() }
    const ease = (t) => 1 - Math.pow(1 - t, 4)
    function go(x, y, z, animate) {
      if (!animate || reduce) { tween = null; return set(x, y, z) }
      const from = { ...cam }, t0 = performance.now(), dur = 280
      tween = (now) => { const p = Math.min(1, (now - t0) / dur), e = ease(p); set(from.x + (x - from.x) * e, from.y + (y - from.y) * e, from.z * Math.pow(z / from.z, e)); if (p < 1) requestAnimationFrame(tween); else tween = null }
      requestAnimationFrame(tween)
    }
    const zoomAt = (px, py, z, animate) => { z = Math.min(4, Math.max(0.04, z)); const wx = (px - cam.x) / cam.z, wy = (py - cam.y) / cam.z; go(px - wx * z, py - wy * z, z, animate) }
    const zoomBy = (f, a) => zoomAt(innerWidth / 2, innerHeight / 2, cam.z * f, a)
    const zoomTo = (z, a) => zoomAt(innerWidth / 2, innerHeight / 2, z, a)
    function bounds(list = items) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
      for (const it of list) { x0 = Math.min(x0, it.x); y0 = Math.min(y0, it.y - 30); x1 = Math.max(x1, it.x + it.w); y1 = Math.max(y1, it.y + it.h) }
      return { x0, y0, x1, y1 }
    }
    function frameOf(list, pad = 64, maxZ = 1, top = false) {
      const bb = bounds(list)
      const z = Math.min(maxZ, (innerWidth - pad * 2) / (bb.x1 - bb.x0), (innerHeight - pad * 2 - 40) / (bb.y1 - bb.y0))
      const cy = (innerHeight - (bb.y1 - bb.y0) * z) / 2 - bb.y0 * z
      return { x: (innerWidth - (bb.x1 - bb.x0) * z) / 2 - bb.x0 * z, y: top ? Math.min(cy, 96 - bb.y0 * z) : cy, z }
    }
    function fit(a) { const f = frameOf(items.filter((it) => !it.gone), 56, 1, true); go(f.x, f.y, f.z, a) }
    function reset() { saved.pos = {}; save(); layout(); fit(true) }
    window.taste.fit = () => fit(true)
    let saveT = 0
    function save() {
      if (FILM) return
      clearTimeout(saveT)
      saveT = setTimeout(() => { try { localStorage.setItem(key, JSON.stringify({ cam, pos: saved.pos || {} })) } catch {} }, 300)
    }

    /* pointer: drag empty space or space-drag to pan, wheel pans, modified wheel and pinch zoom */
    let pan = null, space = false
    vp.addEventListener('pointerdown', (e) => {
      const onPiece = e.target.closest?.('.cv-frame,.cv-label')
      if (e.button === 1 || (e.button === 0 && (space || !onPiece))) {
        e.preventDefault(); vp.focus({ preventScroll: true })
        pan = { id: e.pointerId, x: e.clientX, y: e.clientY }
        vp.setPointerCapture(e.pointerId)
      }
    })
    vp.addEventListener('pointermove', (e) => { if (!pan || e.pointerId !== pan.id) return; set(cam.x + e.clientX - pan.x, cam.y + e.clientY - pan.y, cam.z); pan.x = e.clientX; pan.y = e.clientY })
    const endPan = (e) => { if (pan && (!e || e.pointerId === pan.id)) pan = null }
    vp.addEventListener('pointerup', endPan); vp.addEventListener('pointercancel', endPan)
    vp.addEventListener('wheel', (e) => {
      if (FILM) return e.preventDefault()
      e.preventDefault()
      const k = e.deltaMode === 1 ? 16 : 1
      if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, cam.z * Math.exp(-Math.max(-50, Math.min(50, e.deltaY * k)) * 0.01))
      else set(cam.x - e.deltaX * k, cam.y - e.deltaY * k, cam.z)
    }, { passive: false })
    addEventListener('keydown', (e) => {
      const tag = (e.composedPath()[0] || {}).tagName
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return
      if (e.code === 'Space' && tag !== 'BUTTON') { space = true; if (e.target === vp || e.target === document.body) e.preventDefault() }
      if (e.target !== vp && e.target !== document.body) return
      const map = { '1': () => fit(true), '0': () => go(40, 80, 1, true), '+': () => zoomBy(1.25, true), '=': () => zoomBy(1.25, true), '-': () => zoomBy(0.8, true), ArrowLeft: () => go(cam.x + 80, cam.y, cam.z, true), ArrowRight: () => go(cam.x - 80, cam.y, cam.z, true), ArrowUp: () => go(cam.x, cam.y + 80, cam.z, true), ArrowDown: () => go(cam.x, cam.y - 80, cam.z, true) }
      if (map[e.key]) { e.preventDefault(); map[e.key]() }
    })
    addEventListener('keyup', (e) => { if (e.code === 'Space') space = false })
    addEventListener('blur', () => { space = false; pan = null })

    /* labels: click copies the name, drag moves the piece */
    function grab(it) {
      let d = null
      it.label.addEventListener('pointerdown', (e) => { if (e.button !== 0 || space) return; e.stopPropagation(); d = { x: e.clientX, y: e.clientY, ox: it.x, oy: it.y, moved: false }; it.label.setPointerCapture(e.pointerId) })
      it.label.addEventListener('pointermove', (e) => {
        if (!d) return
        const dx = (e.clientX - d.x) / cam.z, dy = (e.clientY - d.y) / cam.z
        if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4 / cam.z) return
        d.moved = true; it.item.classList.add('cv-lift'); it.x = d.ox + dx; it.y = d.oy + dy; place(it)
      })
      it.label.addEventListener('pointerup', () => {
        if (!d) return
        it.item.classList.remove('cv-lift')
        if (d.moved) { saved.pos = { ...(saved.pos || {}), [it.id]: [Math.round(it.x), Math.round(it.y)] }; save() } else copy(it)
        d = null
      })
      it.label.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); copy(it) } })
    }
    async function copy(it) {
      const n = it.label.querySelector('.cv-name')
      try { await navigator.clipboard.writeText(it.name); n.setAttribute('data-copied', ''); live.textContent = 'Copied ' + it.name; setTimeout(() => n.removeAttribute('data-copied'), 1100) }
      catch { const r = document.createRange(); r.selectNodeContents(n); getSelection().removeAllRanges(); getSelection().addRange(r); live.textContent = 'Name selected, copy it with your keyboard' }
    }

    /* first view, once fonts and pieces have their real size */
    write()
    const ready = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))])
    ready.then(() => requestAnimationFrame(() => {
      layout()
      new ResizeObserver(() => { if (!FILM) layout() }).observe(world)
      for (const it of items) new ResizeObserver(() => { if (!FILM && it.frame.offsetHeight !== it.h) layout() }).observe(it.frame)
      if (FILM) return film(items, frameOf, set)
      if (saved.cam && Number.isFinite(saved.cam.z)) set(saved.cam.x, saved.cam.y, saved.cam.z)
      else fit(false)
      window.__tasteReady = true
    }))
  }

  /* ---------- weight slider: re-assigns each facet whole to one ref and swaps its tokens live ---------- */
  function mixer(data, items) {
    const [A, B] = data.refs
    const box = el('div', 'cv-mix')
    box.innerHTML = `<label><span class="cv-mix-a"></span><input type="range" min="0" max="100" step="5" aria-label="Weight of the first reference"><span class="cv-mix-b"></span></label><div class="cv-mix-map"></div>`
    const input = box.querySelector('input'), map = box.querySelector('.cv-mix-map')
    input.value = A.w
    document.body.append(box)
    const names = {}
    for (const f of data.facets) for (const k of Object.keys(f)) names[k] = new Set([...(names[k] || []), ...data.facets.flatMap((x) => Object.keys(x[k] || {}))])
    // facets where the two refs are alike count for nobody: listed once, apart
    const shared = data.shared || []
    const rows = (owner) => {
      const line = (b, text) => { const row = el('div'); row.innerHTML = '<b></b> <span></span>'; row.firstChild.textContent = b; row.lastChild.textContent = text; map.append(row) }
      for (const r of [A, B]) line(host(r.ref), Object.entries(owner).filter(([f, i]) => i === r.i && !shared.includes(f)).map(([f]) => f).join(', ') || 'nothing')
      if (shared.length) line('alike', shared.join(', '))
    }
    const apply = (wA) => {
      box.querySelector('.cv-mix-a').textContent = `${host(A.ref)} ${wA}%`
      box.querySelector('.cv-mix-b').textContent = `${host(B.ref)} ${100 - wA}%`
      const owner = window.tasteAssign([{ i: A.i, w: wA / 100, s: A.s, L: A.L, d: data.diff }, { i: B.i, w: (100 - wA) / 100, s: B.s, L: B.L, d: data.diff }])
      const docs = [document.documentElement]
      for (const it of items) { const f = it.root?.querySelector?.('iframe'); try { if (f?.contentDocument?.documentElement) docs.push(f.contentDocument.documentElement) } catch {} }
      for (const [facet, keys] of Object.entries(names)) {
        const own = owner[facet] == null ? {} : data.facets[owner[facet]]?.[facet] || {}
        for (const k of keys) for (const d of docs) d.style.setProperty(k, own[k] ?? 'initial')
      }
      map.textContent = ''
      rows(owner)
      // entrances read their timing from the tokens: replay them
      for (const it of items) if (it.root?.querySelector?.('[data-anim*="enter"]')) { it.anims.forEach((a) => a.cancel()); it.anims = play(it.root) }
    }
    input.addEventListener('input', () => apply(+input.value))
    // first paint shows the map but keeps taste.md as written: tokens are only overridden once the slider moves
    const owner0 = data.owner || {}
    box.querySelector('.cv-mix-a').textContent = `${host(A.ref)} ${A.w}%`
    box.querySelector('.cv-mix-b').textContent = `${host(B.ref)} ${B.w}%`
    rows(owner0)
  }

  /* ---------- film: a deterministic tour, driven by one clock ---------- */
  function film(items, frameOf, set) {
    const by = (re) => items.filter((it) => re.test(it.id))
    // with measured moments the tour holds on the first one beside its source clip, then the scroll; otherwise type and the entrance
    const moments = by(/^moment-/)
    const shots = [
      { list: items, hold: 700, pad: 56 },
      { list: [...by(/^brief$/), ...by(/^source-\d$/)], hold: 1300 },
      { list: by(/^palette$/), hold: 1000, maxZ: 1.15 },
      ...(moments.length ? [] : [{ list: by(/^(fonts|type)$/), hold: 1200 }, { list: by(/^motion-enter$/), hold: 1700, maxZ: 1.25 }]),
      ...moments.slice(0, 1).map((it) => ({ list: [it], hold: 2600, maxZ: 1.15 })),
      { list: by(/^scroll$/), hold: 2200, maxZ: 1.3 },
      { list: by(/^signature$/), hold: moments.length ? 1500 : 2400 },
      { list: by(/^proof$/), hold: 1700, maxZ: 1.4 },
      { list: items, hold: 400, pad: 56 },
    ].filter((s) => s.list.length)
    const MOVE = 700
    const frames = shots.map((s) => frameOf(s.list, s.pad ?? 72, s.maxZ ?? 1))
    const plan = []
    let t = 0
    frames.forEach((f, i) => { if (i) { plan.push({ t0: t, t1: t + MOVE, a: frames[i - 1], b: f }); t += MOVE } plan.push({ t0: t, t1: t + shots[i].hold, a: f, b: f }); t += shots[i].hold })
    const total = t
    const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
    const anims = () => items.flatMap((it) => it.root?.getAnimations ? it.root.getAnimations() : [])
    let list = anims()
    list.forEach((a) => a.pause())
    for (const it of items) for (const c of it.clips || []) c.v.pause()
    const at = (ms) => {
      const p = plan.find((s) => ms < s.t1) || plan[plan.length - 1]
      const u = p.t1 > p.t0 ? io(Math.min(1, Math.max(0, (ms - p.t0) / (p.t1 - p.t0)))) : 1
      const z = p.a.z * Math.pow(p.b.z / p.a.z, u)
      // interpolate the world point at screen centre, so the zoom stays anchored
      const cx = innerWidth / 2, cy = innerHeight / 2
      const wa = { x: (cx - p.a.x) / p.a.z, y: (cy - p.a.y) / p.a.z }, wb = { x: (cx - p.b.x) / p.b.z, y: (cy - p.b.y) / p.b.z }
      const w = { x: wa.x + (wb.x - wa.x) * u, y: wa.y + (wb.y - wa.y) * u }
      set(cx - w.x * z, cy - w.y * z, z)
      for (const a of list) a.currentTime = ms
      for (const it of items) for (const v of it.root?.querySelectorAll?.('video:not([data-clip])') || []) { if (!v.paused) v.pause(); if (v.duration) v.currentTime = (ms / 1000) % v.duration }
      for (const it of items) for (const c of it.clips || []) { const want = c.at + (ms % c.cycle) / 1000; if (Math.abs(c.v.currentTime - want) > 0.01) c.v.currentTime = want }
      if (ms >= total) window.__filmDone = true
    }
    let clock = 0
    window.__filmDuration = total
    window.__filmStep = (ms = 1000 / 60) => { clock += ms; at(clock); return clock }
    window.__filmSeek = (ms) => { clock = ms; at(clock); return clock }
    at(0)
    window.__tasteReady = true
    if (STEP) return
    const t0 = performance.now()
    const loop = (now) => { at(now - t0); if (now - t0 < total + 100) requestAnimationFrame(loop) }
    setTimeout(() => { list = anims(); list.forEach((a) => a.pause()); requestAnimationFrame(loop) }, 0)
  }

  function el(tag, cls) { const e = document.createElement(tag); if (cls) e.className = cls; return e }
  function host(ref) { if (/^file:/.test(ref)) return String(ref).split('/').slice(-2, -1)[0]; return (/^https?:\/\//.test(String(ref)) ? String(ref).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : String(ref).replace(/\/$/, '').replace(/\/index\.html?$/i, '').split('/').pop()) }
})()
