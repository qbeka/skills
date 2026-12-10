// The tune panel: a dark floating inspector in the mini-editor "Tune" look. Rows are full-width fill bars (drag, or
// arrow keys), colours are a swatch with their hex; undo/redo, measured/tuned, theme, close, Download ⌘S. A live preview at
// the top renders the taste with the current values, so every drag shows at once.
export type Tunable = { group: string; id: string; label: string; kind: 'number' | 'colour'; value: number | string; min?: number; max?: number; step?: number; unit?: string }
type Side = 'A' | 'B'

const ICON = {
  logo: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2 12.5C5 12.5 5.5 3.5 8.5 3.5S12 9 14 9"/><circle cx="8.5" cy="3.5" r="1.6" fill="var(--bg)"/></svg>',
  undo: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 4 3 6.5 5.5 9"/><path d="M3 6.5h6.25a3.25 3.25 0 0 1 0 6.5H7"/></svg>',
  redo: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 4 13 6.5 10.5 9"/><path d="M13 6.5H6.75a3.25 3.25 0 0 0 0 6.5H9"/></svg>',
  moon: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5Z"/></svg>',
  sun: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="8" cy="8" r="2.75"/><path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1.05 1.05M11.35 11.35l1.05 1.05M3.6 12.4l1.05-1.05M11.35 4.65l1.05-1.05"/></svg>',
  close: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>',
}

export function mountPanel(o: { onChange: (values: Record<string, string | number>, side: Side) => void; onSave: () => void }) {
  let items: Tunable[] = [], values: Record<string, string | number> = {}, side: Side = 'B'
  let past: Record<string, string | number>[] = [], future: Record<string, string | number>[] = []
  const root = document.createElement('div')
  root.className = 'tune'
  root.dataset.theme = 'dark'
  root.hidden = true
  root.innerHTML = `
    <div class="t-panel" role="dialog" aria-label="Tune">
      <div class="t-head">
        <span class="t-title">${ICON.logo}Tune</span>
        <button class="t-icon" data-a="undo" aria-label="Undo" title="Undo ⌘Z" disabled>${ICON.undo}</button>
        <button class="t-icon" data-a="redo" aria-label="Redo" title="Redo ⇧⌘Z" disabled>${ICON.redo}</button>
        <button class="t-icon t-ab" data-a="ab" aria-label="Compare measured and tuned values" title="Compare measured and tuned"><b data-s="A">measured</b><b data-s="B" data-on="true">tuned</b></button>
        <button class="t-icon" data-a="theme" aria-label="Theme">${ICON.sun}</button>
        <button class="t-icon" data-a="close" aria-label="Close" title="Close">${ICON.close}</button>
      </div>
      <p class="t-what">Correct what was measured; the report and files follow.</p>
      <div class="t-preview" aria-label="Preview of the tuned taste"></div>
      <div class="t-body"></div>
      <div class="t-foot"><span class="t-status"></span><button class="t-btn ghost" data-a="revert" hidden>Revert</button><button class="t-btn" data-a="save" title="Download SKILL.md, tokens and taste.md with these values">Download <kbd>⌘S</kbd></button></div>
    </div>
    <button class="t-pill" data-a="open" hidden>${ICON.logo}<span>Tune</span></button>`
  document.body.append(root)
  const body = root.querySelector<HTMLElement>('.t-body')!

  const changed = () => items.filter((i) => values[i.id] !== i.value)
  const sync = () => {
    root.querySelector<HTMLButtonElement>('[data-a=undo]')!.disabled = !past.length
    root.querySelector<HTMLButtonElement>('[data-a=redo]')!.disabled = !future.length
    root.querySelectorAll<HTMLElement>('.t-ab b').forEach((b) => (b.dataset.on = String(b.dataset.s === side)))
    const n = changed().length
    root.querySelector('.t-status')!.textContent = side === 'A' ? 'showing measured' : n ? `${n} tuned` : 'as measured'
    root.querySelector<HTMLElement>('[data-a=revert]')!.hidden = !n
    for (const it of items) {
      const row = body.querySelector<HTMLElement>(`[data-id="${CSS.escape(it.id)}"]`)
      if (!row) continue
      const v = values[it.id]
      row.dataset.dirty = String(v !== it.value)
      if (it.kind === 'number') {
        const p = ((+v - it.min!) / (it.max! - it.min!)) * 100
        row.querySelector<HTMLElement>('.t-fill')!.style.width = Math.max(0, Math.min(100, p)) + '%'
        row.querySelector('.t-val')!.textContent = `${v}${it.unit || ''}`
        row.setAttribute('aria-valuenow', String(v))
      } else {
        row.querySelector<HTMLElement>('.t-sw')!.style.background = String(v)
        row.querySelector('.t-val')!.textContent = String(v)
        row.querySelector<HTMLInputElement>('input')!.value = String(v)
      }
    }
  }
  const emit = () => { sync(); o.onChange(values, side) }
  const set = (id: string, v: string | number, record = true) => {
    if (values[id] === v) return
    if (record) { past.push({ ...values }); future = [] }
    values = { ...values, [id]: v }
    side = 'B'
    emit()
  }

  const render = () => {
    const groups = [...new Set(items.map((i) => i.group))]
    body.innerHTML = groups.map((g) => `<div class="t-group">${g}</div>${items.filter((i) => i.group === g).map((i) => i.kind === 'number'
      ? `<div class="t-row t-bar" data-id="${i.id}" role="slider" tabindex="0" aria-label="${i.label}" aria-valuemin="${i.min}" aria-valuemax="${i.max}"><span class="t-fill"></span><span class="t-k"><i class="t-dot"></i>${i.label}</span><span class="t-val mono"></span></div>`
      : `<label class="t-row t-colour" data-id="${i.id}"><span class="t-k"><i class="t-dot"></i>${i.label}</span><span class="t-val mono"></span><span class="t-sw"></span><input type="color" aria-label="${i.label}"></label>`).join('')}`).join('')
    // a bar follows the pointer across its whole width; a grab snaps to the step
    body.querySelectorAll<HTMLElement>('.t-bar').forEach((row) => {
      const it = items.find((i) => i.id === row.dataset.id)!
      const at = (x: number) => { const r = row.getBoundingClientRect(); const v = it.min! + Math.max(0, Math.min(1, (x - r.left) / r.width)) * (it.max! - it.min!); return Math.round(v / it.step!) * it.step! }
      row.addEventListener('pointerdown', (e) => {
        row.setPointerCapture(e.pointerId); row.dataset.drag = 'true'
        past.push({ ...values }); future = []
        set(it.id, at(e.clientX), false)
        const move = (ev: PointerEvent) => set(it.id, at(ev.clientX), false)
        const up = () => { row.dataset.drag = 'false'; row.removeEventListener('pointermove', move); row.removeEventListener('pointerup', up) }
        row.addEventListener('pointermove', move); row.addEventListener('pointerup', up)
      })
      row.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
        if (!d) return
        e.preventDefault()
        set(it.id, Math.max(it.min!, Math.min(it.max!, +values[it.id] + d * it.step! * (e.shiftKey ? 10 : 1))))
      })
      // double-click puts the measured value back
      row.addEventListener('dblclick', () => set(it.id, it.value))
    })
    body.querySelectorAll<HTMLInputElement>('.t-colour input').forEach((inp) => inp.addEventListener('input', () => set(inp.closest<HTMLElement>('.t-row')!.dataset.id!, inp.value)))
    sync()
  }

  root.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')?.dataset.a
    if (a === 'undo' && past.length) { future.push(values); values = past.pop()!; emit() }
    if (a === 'redo' && future.length) { past.push(values); values = future.pop()!; emit() }
    if (a === 'ab') { side = side === 'A' ? 'B' : 'A'; emit() }
    if (a === 'theme') { const d = root.dataset.theme === 'dark'; root.dataset.theme = d ? 'light' : 'dark'; root.querySelector('[data-a=theme]')!.innerHTML = d ? ICON.moon : ICON.sun }
    if (a === 'close' || a === 'open') { const closed = a === 'close'; root.querySelector<HTMLElement>('.t-panel')!.dataset.open = String(!closed); root.querySelector<HTMLElement>('.t-pill')!.hidden = !closed }
    if (a === 'revert') { past.push(values); values = Object.fromEntries(items.map((i) => [i.id, i.value])); emit() }
    if (a === 'save') o.onSave()
  })
  addEventListener('keydown', (e) => {
    if (root.hidden || !(e.metaKey || e.ctrlKey)) return
    if (e.key === 's') { e.preventDefault(); o.onSave() }
    if (e.key === 'z' && !(e.target as HTMLElement).closest('input, textarea')) { e.preventDefault(); root.querySelector<HTMLButtonElement>(e.shiftKey ? '[data-a=redo]' : '[data-a=undo]')!.click() }
  })

  return {
    load(next: Tunable[]) {
      items = next; values = Object.fromEntries(items.map((i) => [i.id, i.value])); past = []; future = []; side = 'B'; root.hidden = !items.length; render()
      // a phone has no room beside the report: start as the Tune pill
      if (matchMedia('(max-width: 900px)').matches) { root.querySelector<HTMLElement>('.t-panel')!.dataset.open = 'false'; root.querySelector<HTMLElement>('.t-pill')!.hidden = false }
    },
    values: () => values,
    side: () => side,
    preview: root.querySelector<HTMLElement>('.t-preview')!,
    // a value clicked in the report opens its row here
    focus(id: string) {
      if (root.hidden) return
      root.querySelector<HTMLElement>('.t-panel')!.dataset.open = 'true'; root.querySelector<HTMLElement>('.t-pill')!.hidden = true
      const row = body.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)
      if (!row) return
      row.scrollIntoView({ block: 'nearest' })
      row.classList.remove('t-flash'); void row.offsetWidth; row.classList.add('t-flash')
      ;(row.matches('label') ? row.querySelector('input')! : row).focus({ preventScroll: true })
    },
  }
}
