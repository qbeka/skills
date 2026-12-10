// Motion previews for the report: each measured motion as a small stage that replays with its exact numbers. Values come
// from taste.md's tokens first (so the Tune panel moves them) and taste.json's measured motion for the rest.
// The words on the stages are placeholders, never a source's.

type Vars = { name: string; value: string }[]
type Card = { k: string; title: string; values: string; body: string; data?: Record<string, string | number> }

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const msOf = (v?: string) => { const m = String(v || '').match(/^([\d.]+)(m?s)\b/); return m ? +m[1] * (m[2] === 's' ? 1000 : 1) : 0 }
const easeOf = (v?: string) => String(v || '').replace(/^[\d.]+m?s\s+/, '').trim() || 'ease'
const attrs = (d: Record<string, string | number> = {}) => Object.entries(d).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')

const CSS = `
.mx { display: grid; grid-template-columns: repeat(auto-fill, minmax(232px, 1fr)); gap: 16px; margin: 20px 0 8px; }
.mx-card { all: unset; box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; cursor: pointer; }
.mx-card:focus-visible .mx-stage { outline: 2px solid currentColor; outline-offset: 2px; }
.mx-stage { position: relative; height: 132px; overflow: hidden; border-radius: 10px; background: #fff; box-shadow: inset 0 0 0 1px rgba(0,0,0,.08); color: #111; font: 500 15px/1.2 system-ui, sans-serif; }
.mx-card b { font: 600 13px/1.3 system-ui, sans-serif; }
.mx-card code { font: 12px/1.45 ui-monospace, monospace; opacity: .7; white-space: normal; }
.mx-c { position: absolute; inset: 0; display: grid; place-items: center; }
.mx-curtain { position: absolute; inset: 0; display: grid; place-items: center; color: #fff; }
.mx-curtain i { font-style: normal; font: 600 22px/1 Georgia, serif; }
.mx-curtain s { text-decoration: none; display: block; margin-top: 8px; font: 12px/1 ui-monospace, monospace; letter-spacing: .1em; }
.mx-lines { position: absolute; left: 18px; right: 18px; top: 26px; display: grid; gap: 8px; }
.mx-lines span { display: block; overflow: hidden; }
.mx-lines span i { display: block; height: 12px; border-radius: 3px; background: #111; }
.mx-words { display: flex; flex-wrap: wrap; gap: 6px; font: 600 22px/1.15 Georgia, serif; padding: 0 16px; }
.mx-words span { display: inline-block; overflow: hidden; } .mx-words span i { display: inline-block; font-style: normal; }
.mx-shuffle { font: 600 28px/1 Georgia, serif; letter-spacing: .02em; }
.mx-row { display: flex; align-items: center; justify-content: center; font: 600 30px/1 Georgia, serif; width: 100%; height: 100%; }
.mx-row .slot { display: inline-block; width: 0; height: 1em; background: #111; border-radius: 2px; margin: 0 .08em; }
.mx-scroll { position: absolute; inset: 0; overflow: hidden; }
.mx-scroll .pg { position: absolute; left: 18px; right: 18px; top: 0; will-change: transform; }
.mx-scroll .pg i { display: block; height: 14px; margin: 12px 0; border-radius: 3px; background: #e6e6e6; }
.mx-scroll .pg i:nth-child(4n+1) { background: #111; width: 60%; }
.mx-dot { position: absolute; left: 0; top: 0; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; background: #fff; pointer-events: none; }
.mx-half { position: absolute; inset: 0 50% 0 0; background: #111; }
.mx-strip { position: absolute; left: 0; top: 50%; transform: translateY(-50%); white-space: nowrap; font: 600 20px/1 Georgia, serif; will-change: transform; }
.mx-par { position: absolute; inset: 0; }
.mx-par .lay { position: absolute; left: 0; right: 0; will-change: transform; }
.mx-par .fg i { display: block; height: 12px; margin: 22px 20px; border-radius: 3px; background: #111; width: 46%; }
.mx-par .bg { top: 10px; height: 200px; margin: 0 0 0 56%; border-radius: 8px; background: #ddd; width: 36%; }
.mx-bar { position: absolute; left: 0; right: 0; top: 0; height: 22px; background: #111; }
.mx-curtain.split { background: transparent !important; }
.mx-curtain .mx-p { position: absolute; }
.mx-curtain.side .mx-p { top: 0; bottom: 0; width: 50%; } .mx-curtain.side .p1 { left: 0; } .mx-curtain.side .p2 { right: 0; }
.mx-curtain.stack .mx-p { left: 0; right: 0; height: 50%; } .mx-curtain.stack .p1 { top: 0; } .mx-curtain.stack .p2 { bottom: 0; }
.mx-curtain > div { position: relative; }
.mx-trail { position: absolute; width: 34px; height: 26px; margin: -13px 0 0 -17px; border-radius: 3px; pointer-events: none; }
.mx-page { position: absolute; inset: 0; display: grid; place-items: center; font: 600 18px/1 Georgia, serif; }
.mx-page .a { background: #fff; color: #111; } .mx-page .b { background: #111; color: #fff; }
.mx-page > * { position: absolute; inset: 0; display: grid; place-items: center; }
.mx-page .ov { background: var(--ov, #111); transform: translateY(100%); }
.mx-blend { position: absolute; inset: 0; background: linear-gradient(90deg, #111 0 50%, #fff 50%); isolation: isolate; }
.mx-blend em { position: absolute; left: 0; right: 0; top: 50%; margin-top: -15px; text-align: center; color: #fff; font: 700 30px/1 Georgia, serif; font-style: normal; }
`

/** the cards this taste has, in the order a page plays them: intro, entrance, hovers, scroll, cursor, loops */
export function motionCards(t: { vars: Vars }, json: any): Card[] {
  const v = (n: string) => t.vars.find((x) => x.name === '--taste-' + n)?.value
  const m = json?.motion || {}
  const cards: Card[] = []
  const it = m.intro
  if (it || v('intro-out')) {
    const out = v('intro-out') || (it?.leave?.duration ? `${it.leave.duration}ms ${it.leave.easing?.css || 'linear'}` : '')
    const inn = v('intro-in') || (it?.inner?.[0] ? `${it.inner[0].duration}ms ${it.inner[0].easing}` : '')
    const tx = it?.text
    cards.push({ k: 'intro', title: 'Intro', values: [inn && `mark ${inn}${it?.inner?.[0]?.delay ? ` +${it.inner[0].delay}ms` : ''}`, tx && `text ${tx.kind} ${tx.steps}×${tx.interval}ms`, out && `curtain ${it?.leave?.how || 'leaves'} ${out}`].filter(Boolean).join(' · '),
      body: it?.split ? `<div class="mx-curtain split ${it.split.side === 'side by side' ? 'side' : 'stack'}"><b class="mx-p p1" style="background:${esc(it.fill)}"></b><b class="mx-p p2" style="background:${esc(it.fill)}"></b><div style="text-align:center"><i>Aa</i></div></div>` : `<div class="mx-curtain" style="background:${esc(it?.fill || '#000')}"><div style="text-align:center"><i>Aa</i>${tx ? '<s>LOADING</s>' : ''}</div></div>`,
      data: { in: inn, out, how: it?.split ? (it.split.side === 'side by side' ? 'parts sideways' : 'parts up and down') : it?.leave?.how || 'fades', delay: it?.inner?.[0]?.delay || 0, s0: it?.inner?.[0]?.props?.s?.[0] ?? 1, o0: it?.inner?.[0]?.props?.o?.[0] ?? 1, steps: tx?.steps || 0, step: tx?.interval || 0 } })
  }
  const e = json?.motion?.enter
  const enter = v('enter') ? `${v('enter')} ${v('ease') === 'var(--taste-spring)' ? v('spring') : v('ease') || 'ease'}` : e ? `${e.duration}ms ${e.easing}` : ''
  if (enter) {
    const stagger = msOf(v('stagger')) || e?.stagger || 0, rise = parseFloat(v('rise') || '') || e?.rise || 0
    const words = e?.split === 'words' || e?.split === 'letters'
    cards.push({ k: 'reveal', title: e?.split ? `Reveal, split into ${e.masked ? 'masked ' : ''}${e.split}` : 'Reveal', values: `${enter}${stagger ? ` · ${stagger}ms stagger` : ''}${rise ? ` · ${rise > 0 ? rise + 'px rise' : -rise + 'px drop'}` : ''}${e?.fade ? ' · fade' : ''}`,
      body: words ? `<div class="mx-c"><div class="mx-words">${'Every word rises out of its mask'.split(' ').map((w) => `<span><i>${w}</i></span>`).join('')}</div></div>` : `<div class="mx-lines">${[92, 78, 86, 54].map((w) => `<span><i style="width:${w}%"></i></span>`).join('')}</div>`,
      data: { ease: enter, stagger, rise: rise || 16, fade: e?.fade || !rise ? 1 : 0, masked: e?.masked ? 1 : 0 } })
  }
  for (const fx of m.hoverFx || []) {
    if (fx.slot) {
      const ins = v('slot-in') || (fx.in ? `${fx.in.duration}ms ${fx.in.easing}` : '300ms ease'), outs = v('slot-out') || (fx.out ? `${fx.out.duration}ms ${fx.out.easing}` : ins)
      cards.push({ k: 'slot', title: 'Hover, row opens a slot', values: `${v('slot') || fx.slot.em + 'em'} · in ${ins} · out ${outs}`, body: `<div class="mx-row"><span>Left</span><span class="slot"></span><span>Right</span></div>`, data: { em: parseFloat(v('slot') || '') || fx.slot.em, in: ins, out: outs } })
    }
    if (fx.text && (fx.text.kind === 'shuffle' || fx.text.kind === 'scramble')) {
      const dur = msOf(v('shuffle')) || fx.text.duration, steps = +(v('shuffle-steps') || 0) || fx.text.steps
      if (!cards.some((c) => c.k === 'shuffle')) cards.push({ k: 'shuffle', title: `Hover, letters ${fx.text.kind}`, values: `${steps} steps · ${Math.round(dur / steps)}ms a step · ${dur}ms${fx.text.restored ? ' · the word returns' : ''}`, body: `<div class="mx-c"><span class="mx-shuffle">Taste</span></div>`, data: { steps, dur } })
    }
  }
  const sm = m.smooth
  if (v('scroll-lerp') || sm?.kind === 'lerp') {
    const lerp = +(v('scroll-lerp') || sm.lerp)
    cards.push({ k: 'lerp', title: 'Smooth scroll', values: `${sm?.lib && sm.lib !== 'custom' ? sm.lib + ' · ' : ''}lerp ${lerp} · half the gap every ${Math.round(Math.log(2) / (lerp * 60) * 1000)}ms · scroll inside`, body: `<div class="mx-scroll"><div class="pg">${'<i></i>'.repeat(40)}</div></div>`, data: { lerp } })
  } else if (sm?.kind === 'duration') cards.push({ k: 'lerp', title: 'Smooth scroll', values: `${sm.duration}ms ${sm.easing.css} a wheel turn`, body: `<div class="mx-scroll"><div class="pg">${'<i></i>'.repeat(40)}</div></div>`, data: { dur: sm.duration, ease: sm.easing.css } })
  const sc = (m.scrub || []).find((s: any) => (s.ch === 'ty' || s.ch === 'tx') && s.rate && !s.horizontal && !s.css)
  if (sc) cards.push({ k: 'parallax', title: 'Parallax', values: `media drifts at ${sc.rate > 0 ? '+' : ''}${sc.rate}× scroll`, body: `<div class="mx-par"><div class="lay bg"></div><div class="lay fg">${'<i></i>'.repeat(9)}</div></div>`, data: { rate: sc.rate } })
  if (m.header?.show || v('bar')) {
    const h = m.header || {}
    const bar = v('bar') || `${h.show.duration}ms ${h.show.easing}`
    cards.push({ k: 'bar', title: h.dom === 'o' ? 'Header fades in off the top' : 'Header hides on scroll', values: bar, body: `<div class="mx-scroll"><div class="pg" style="top:22px">${'<i></i>'.repeat(30)}</div></div><div class="mx-bar"></div>`, data: { ease: bar, dom: h.dom || 'ty' } })
  }
  const cu = m.cursor
  if (v('cursor-lerp') || (cu && !cu.lagless)) {
    const lerp = +(v('cursor-lerp') || cu.lerp)
    cards.push({ k: 'cursor', title: 'Cursor follower', values: `lerp ${lerp} a frame${cu?.blend ? ` · ${cu.blend}` : ''} · move over it`, body: `<div class="mx-half"></div><i class="mx-dot" style="mix-blend-mode:${esc(cu?.blend || 'difference')}"></i>`, data: { lerp } })
  }
  const bl = v('blend') || m.blend?.[0]?.mode
  if (bl) cards.push({ k: 'blend', title: 'Blend', values: `mix-blend-mode: ${bl}${m.blend?.[0] ? ' on the ' + m.blend[0].roles.join(', ') : ''}`, body: `<div class="mx-blend"><em style="mix-blend-mode:${esc(bl)}">Title</em></div>` })
  const tr = m.trail
  if (tr || v('trail-life')) {
    const life = msOf(v('trail-life')) || tr?.life || 800
    cards.push({ k: 'trail', title: 'Cursor image trail', values: `${tr?.n ? tr.n + ' pictures · ' : ''}each fades after ${life}ms · move over it`, body: '', data: { life } })
  }
  const pt = m.pageT
  if (pt && (pt.vt || pt.cover || pt.span)) {
    const ms = pt.vt ? pt.duration : pt.to - pt.from
    cards.push({ k: 'page', title: 'Page transition', values: `${ms}ms${pt.vt ? ' ' + pt.easing + ' · view transition' : pt.cover ? ' · an overlay covers the swap' : ' · from frames'} · click`,
      body: `<div class="mx-page" style="--ov:${esc(pt.cover || '#111')}"><div class="a">Page one</div><div class="b" style="opacity:0">Page two</div>${pt.cover ? '<div class="ov"></div>' : ''}</div>`, data: { ms, ease: pt.vt ? pt.easing : 'ease' } })
  }
  const mq = m.marquee?.[0]
  if (mq || v('marquee-speed')) {
    const speed = +(v('marquee-speed') || mq.speed)
    cards.push({ k: 'marquee', title: 'Marquee', values: `${speed}px/s ${mq?.dir || 'left'}${mq?.loop ? ` · ${mq.loop}ms a loop` : ''}`, body: `<div class="mx-strip">${'One more time · '.repeat(12)}</div>`, data: { speed, dir: mq?.dir || 'left' } })
  }
  return cards
}

/** the previews as HTML: drop it into the motion section */
export function motionPreviews(t: { vars: Vars }, json: any): string {
  const cards = motionCards(t, json)
  if (!cards.length) return ''
  if (!document.getElementById('mx-css')) { const s = document.createElement('style'); s.id = 'mx-css'; s.textContent = CSS; document.head.append(s) }
  return `<div class="mx">${cards.map((c) => `<button type="button" class="mx-card" data-k="${c.k}"${attrs(c.data)}><span class="mx-stage">${c.body}</span><b>${esc(c.title)}</b><code>${esc(c.values)}</code></button>`).join('')}</div>`
}

const stops = new WeakMap<Element, () => void>()
const loop = (el: Element, f: (dt: number, t: number) => void) => {
  let on = true, last = performance.now()
  const tick = (now: number) => { if (!on || !el.isConnected) return; f(Math.min(0.05, (now - last) / 1000), now); last = now; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  stops.set(el, () => { on = false })
}

/** make every card play: a click replays, the scroller, cursor and marquee run live */
export function wireMotion(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.mx-card').forEach((c) => {
    const d = c.dataset, play = PLAY[d.k!]
    if (!play) return
    c.addEventListener('click', () => play(c, d))
    // nothing plays by itself: a card plays while the pointer is on it, and a click replays it
    if (LIVE[d.k!]) LIVE[d.k!](c, d)
    else c.addEventListener('pointerenter', () => play(c, d))
  })
}

const scramble = (el: HTMLElement, word: string, steps: number, step: number, done?: () => void) => {
  const sym = '#%&*@!?<>/'
  let k = 0
  const id = setInterval(() => {
    k++
    if (k >= steps) { el.textContent = word; clearInterval(id); done?.(); return }
    el.textContent = [...word].map((_, i) => sym[(i * 3 + k * 7) % sym.length]).join('')
  }, Math.max(16, step))
}

const PLAY: Record<string, (c: HTMLElement, d: DOMStringMap) => void> = {
  intro(c, d) {
    const cur = c.querySelector<HTMLElement>('.mx-curtain')!, mark = cur.querySelector('i')!, code = cur.querySelector('s')
    cur.getAnimations().forEach((a) => a.cancel())
    const inn = msOf(d.in), out = msOf(d.out)
    if (inn) mark.animate([{ opacity: +d.o0!, transform: `scale(${d.s0})` }, { opacity: 1, transform: 'none' }], { duration: inn, delay: +d.delay!, easing: easeOf(d.in), fill: 'both' })
    if (code && +d.steps!) scramble(code, 'READY', +d.steps!, +d.step!)
    // the hold is shortened to 700ms; the curtain's own move keeps its exact duration and curve
    const at = +d.delay! + inn + 700
    const kf: Keyframe[] = d.how === 'slides up' ? [{ transform: 'none' }, { transform: 'translateY(-100%)' }] : d.how === 'slides down' ? [{ transform: 'none' }, { transform: 'translateY(100%)' }] : d.how === 'wipes' ? [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }] : [{ opacity: 1 }, { opacity: 0 }]
    const parts = cur.querySelectorAll<HTMLElement>('.mx-p')
    if (parts.length === 2 && out) {
      const ax = /sideways/.test(d.how!) ? 'X' : 'Y'
      parts.forEach((p, i) => { p.getAnimations().forEach((a) => a.cancel()); p.animate([{ transform: 'none' }, { transform: `translate${ax}(${i ? '' : '-'}100%)` }], { duration: out, delay: at, easing: easeOf(d.out), fill: 'both' }) })
      mark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: at, fill: 'forwards' })
    } else if (out) cur.animate(kf, { duration: out, delay: at, easing: easeOf(d.out), fill: 'both' })
  },
  page(c, d) {
    const ov = c.querySelector<HTMLElement>('.ov'), a = c.querySelector<HTMLElement>('.a')!, b = c.querySelector<HTMLElement>('.b')!
    const ms = +d.ms!, flip = c.dataset.on === '1'
    c.dataset.on = flip ? '0' : '1'
    const [from, to] = flip ? [b, a] : [a, b]
    if (ov) {
      // an overlay covers the screen, the page swaps under it, the overlay leaves
      ov.getAnimations().forEach((x) => x.cancel())
      ov.animate([{ transform: 'translateY(100%)' }, { transform: 'none', offset: 0.5 }, { transform: 'translateY(-100%)' }], { duration: ms, easing: 'cubic-bezier(.7,0,.3,1)' })
      setTimeout(() => { from.style.opacity = '0'; to.style.opacity = '1' }, ms / 2)
    } else {
      from.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: d.ease || 'ease', fill: 'forwards' })
      to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: d.ease || 'ease', fill: 'forwards' })
    }
  },
  reveal(c, d) {
    const items = [...c.querySelectorAll<HTMLElement>('.mx-lines i, .mx-words i')]
    items.forEach((el, i) => el.animate([{ transform: `translateY(${d.rise}px)`, opacity: +d.fade! ? 0 : 1 }, { transform: 'none', opacity: 1 }], { duration: msOf(d.ease), delay: i * +d.stagger!, easing: easeOf(d.ease), fill: 'both' }))
  },
  slot(c, d) {
    const s = c.querySelector<HTMLElement>('.slot')!, fs = parseFloat(getComputedStyle(s.parentElement!).fontSize)
    s.animate([{ width: '0px' }, { width: `${+d.em! * fs}px` }], { duration: msOf(d.in), easing: easeOf(d.in), fill: 'forwards' }).finished.then(() => setTimeout(() => s.animate([{ width: `${+d.em! * fs}px` }, { width: '0px' }], { duration: msOf(d.out), easing: easeOf(d.out), fill: 'forwards' }), 600)).catch(() => {})
  },
  shuffle(c, d) { const el = c.querySelector<HTMLElement>('.mx-shuffle')!; scramble(el, 'Taste', +d.steps!, +d.dur! / +d.steps!) },
  lerp(c) { (c as any).__jump?.() },
  parallax(c) { (c as any).__go?.() },
  bar(c) { (c as any).__go?.() },
  cursor() {},
  trail() {},
  // the title slides across a black and a white half: it inverts where it crosses
  blend(c) { c.querySelector<HTMLElement>('.mx-blend em')!.animate([{ transform: 'translateX(-30%)' }, { transform: 'translateX(30%)' }, { transform: 'translateX(-30%)' }], { duration: 3200, easing: 'ease-in-out' }) },
  marquee() {},
}

const LIVE: Record<string, (c: HTMLElement, d: DOMStringMap) => void> = {
  // wheel inside the box: the gap to the target closes as Lenis' damp() does, gap·e^(−lerp·60·dt); a click jumps 300px
  lerp(c, d) {
    const pg = c.querySelector<HTMLElement>('.pg')!, max = pg.scrollHeight - 132
    let target = 0, cur = 0
    const lerp = +(d.lerp || 0), dur = +(d.dur || 0)
    let from = 0, t0 = 0
    c.addEventListener('wheel', (e) => { e.preventDefault(); target = Math.max(0, Math.min(max, target + e.deltaY)); from = cur; t0 = performance.now() }, { passive: false })
    ;(c as any).__jump = () => { target = target > max / 2 ? 0 : Math.min(max, target + 300); from = cur; t0 = performance.now() }
    loop(c, (dt, now) => {
      if (lerp) cur += (target - cur) * (1 - Math.exp(-lerp * 60 * dt))
      else if (dur) { const x = Math.min(1, (now - t0) / dur); cur = from + (target - from) * x }
      pg.style.transform = `translateY(${-cur}px)`
    })
  },
  cursor(c, d) {
    const st = c.querySelector<HTMLElement>('.mx-stage')!, dot = c.querySelector<HTMLElement>('.mx-dot')!
    let mx = 116, my = 66, px = 116, py = 66
    st.addEventListener('pointermove', (e) => { const r = st.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top })
    const a = +d.lerp!
    loop(c, (dt) => {
      // the lerp is per 60fps frame: scaled to this frame's length
      const k = 1 - Math.pow(1 - a, dt * 60)
      px += (mx - px) * k; py += (my - py) * k
      dot.style.transform = `translate(${px}px, ${py}px)`
    })
  },
  trail(c, d) {
    const st = c.querySelector<HTMLElement>('.mx-stage')!, life = +d.life!
    const hues = ['#e5484d', '#3e63dd', '#f5d90a', '#30a46c', '#8e4ec6']
    let lx = -99, ly = -99, k = 0
    const drop = (x: number, y: number) => {
      if (Math.hypot(x - lx, y - ly) < 22) return
      lx = x; ly = y
      const p = document.createElement('i'); p.className = 'mx-trail'
      p.style.cssText = `left:${x}px;top:${y}px;background:${hues[k++ % hues.length]}`
      st.append(p)
      p.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: life, fill: 'forwards' }).onfinish = () => p.remove()
    }
    st.addEventListener('pointermove', (e) => { const r = st.getBoundingClientRect(); drop(e.clientX - r.left, e.clientY - r.top) })
  },
  marquee(c, d) {
    const s = c.querySelector<HTMLElement>('.mx-strip')!, half = s.scrollWidth / 2
    let x = 0
    let on = false
    c.addEventListener('pointerenter', () => { on = true })
    c.addEventListener('pointerleave', () => { on = false })
    loop(c, (dt) => { if (!on) return; x = (x + (d.dir === 'right' ? 1 : -1) * +d.speed! * dt) % half; s.style.transform = `translate(${x > 0 ? x - half : x}px, -50%)` })
  },
  // while hovered, a scroll down and back: media moves at (1 + rate)× the content
  parallax(c, d) {
    const fg = c.querySelector<HTMLElement>('.fg')!, bg = c.querySelector<HTMLElement>('.bg')!
    let t = 0, on = false
    ;(c as any).__go = () => { on = true; t = 0 }
    c.addEventListener('pointerenter', () => { on = true })
    c.addEventListener('pointerleave', () => { on = false })
    loop(c, (dt) => { if (!on) return; t += dt; const y = (1 - Math.cos(t * 1.2)) * 60; fg.style.transform = `translateY(${-y}px)`; bg.style.transform = `translateY(${-y * (1 + +d.rate!)}px)` })
  },
  // the page scrolls down then up; the bar leaves or arrives on each turn with the measured curve
  bar(c, d) {
    const pg = c.querySelector<HTMLElement>('.pg')!, bar = c.querySelector<HTMLElement>('.mx-bar')!
    let t = 0, last = 0, away: boolean | null = null, on = false
    ;(c as any).__go = () => { on = true }
    c.addEventListener('pointerenter', () => { on = true })
    c.addEventListener('pointerleave', () => { on = false })
    const set = (gone: boolean) => {
      if (gone === away) return
      away = gone
      const kf: Keyframe[] = d.dom === 'o' ? [{ opacity: gone ? 1 : 0 }, { opacity: gone ? 0 : 1 }] : [{ transform: gone ? 'none' : 'translateY(-100%)' }, { transform: gone ? 'translateY(-100%)' : 'none' }]
      bar.animate(kf, { duration: msOf(d.ease), easing: easeOf(d.ease), fill: 'forwards' })
    }
    loop(c, (dt) => {
      if (!on) return
      t += dt
      const y = (1 - Math.cos(t * 0.9)) * 90
      pg.style.transform = `translateY(${-y}px)`
      // a bar that fades in off the top shows when scrolled; one that hides goes away scrolling down
      if (d.dom === 'o') set(y < 4) ; else if (Math.abs(y - last) > 0.3) set(y > last && y > 10)
      last = y
    })
  },
}
