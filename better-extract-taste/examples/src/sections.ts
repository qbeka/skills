// The report's profile sections: signature moves, type detail, colour roles, layout across widths, components, voice and
// accessibility, drawn from taste.md alone (the same text an agent reads). main.ts calls signatureSection and profileSections.
import './sections.css'

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const sec = (md: string, h: string) => ((md.match(new RegExp(`\\n## ${h}(?: \\(from [A-Z]\\))?\\n([\\s\\S]*?)(?=\\n## |$)`)) || [])[1] || '').trim()
/** "- Key: value" lines of a section, by key */
const bullets = (body: string) => Object.fromEntries([...body.matchAll(/^- ([^:]+): (.+)$/gm)].map((m) => [m[1].trim(), m[2].trim()]))
/** the first markdown table in a block of text, as header and rows */
const table = (body: string) => {
  const ls = body.split('\n').filter((l) => /^\|.*\|$/.test(l.trim()))
  if (ls.length < 3) return null
  const cells = (l: string) => l.trim().slice(1, -1).split('|').map((c) => c.trim())
  return { head: cells(ls[0]), rows: ls.slice(2).map(cells) }
}
/** every table, each a run of consecutive | lines */
const tables = (body: string) => {
  const blocks: string[][] = []
  let cur: string[] | null = null
  for (const l of body.split('\n')) { if (/^\|.*\|$/.test(l.trim())) { if (!cur) blocks.push((cur = [])); cur.push(l) } else cur = null }
  return blocks.map((b) => table(b.join('\n'))).filter(Boolean) as { head: string[]; rows: string[][] }[]
}
const hexes = (s: string) => s.match(/#[0-9a-f]{6}\b(?: at \d+%)?/gi) || []
const swatch = (c: string) => { const [h, a] = c.split(' at '); return `<i class="pf-sw" style="background:${esc(h)};${a ? `opacity:${parseInt(a) / 100}` : ''}"></i>` }
const withSw = (s: string) => esc(s).replace(/#[0-9a-f]{6}\b(?: at \d+%)?/gi, (m) => `<span class="pf-c">${swatch(m)}${m}</span>`)
const row = (k: string, v: string | undefined, extra = '') => (v ? `<div class="pf-row"><dt>${esc(k)}</dt><dd>${withSw(v)}${extra}</dd></div>` : '')

/** the design philosophy: why the site looks the way it does, each with its number */
export function philosophySection(md: string) {
  const lines = sec(md, 'Philosophy').split('\n').filter((l) => /^- /.test(l) && !/TODO/.test(l)).map((l) => l.slice(2))
  if (!lines.length) return ''
  return `<section class="r-sec pf"><h2>philosophy</h2>
    <ol class="pf-moves">${lines.map((m, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span><p>${withSw(m)}</p></li>`).join('')}</ol></section>`
}

/** how the site uses its pictures, logo, icons and motifs */
function imagery(md: string) {
  const lines = sec(md, 'Imagery').split('\n').filter((l) => /^- /.test(l)).map((l) => l.slice(2))
  if (!lines.length) return ''
  const b = Object.fromEntries(lines.map((l) => { const i = l.indexOf(': '); return i > 0 ? [l.slice(0, i), l.slice(i + 2)] : [l, ''] }))
  return `<section class="r-sec pf"><h2>imagery</h2><dl class="pf-dl">${Object.entries(b).map(([k, v]) => row(k.toLowerCase(), v as string)).join('')}</dl></section>`
}

export function signatureSection(md: string) {
  const body = sec(md, 'Signature moves')
  const moves = body.split('\n').filter((l) => /^\d+\.\s/.test(l)).map((l) => l.replace(/^\d+\.\s*/, ''))
  if (!moves.length) return ''
  const drafted = /^Drafted from the measurements/m.test(body)
  return `<section class="r-sec pf"><h2>signature moves${drafted ? ' <span class="pf-tag">drafted from the numbers</span>' : ''}</h2>
    <ol class="pf-moves">${moves.map((m, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span><p>${withSw(m)}</p></li>`).join('')}</ol></section>`
}

/** shots: the folder of the capture's pictures (w390.jpg, w768.jpg, source.png), or '' when there is none */
export function profileSections(md: string, shots = '') {
  return [typeDetail(md), colourRoles(md), layout(md, shots), components(md), imagery(md), voice(md), access(md)].join('')
}

function typeDetail(md: string) {
  const b = bullets(sec(md, 'Type detail'))
  if (!Object.keys(b).length) return ''
  const scale = (b.Scale || '').match(/^([\d → ]+)px/)?.[1].split('→').map((x) => +x.trim()).filter(Boolean) || []
  const max = Math.max(...scale, 1)
  const cpl = (b.Measure || '').match(/sets (\d+) characters/)?.[1]
  const chips = (s?: string) => (s ? s.split(/;\s*/).map((x) => `<span class="pf-chip">${esc(x)}</span>`).join('') : '')
  return `<section class="r-sec pf"><h2>type detail</h2><dl class="pf-dl">
    ${row('pairing', b.Pairing)}
    ${b['Weights in use'] ? `<div class="pf-row"><dt>weights</dt><dd>${chips(b['Weights in use'])}</dd></div>` : ''}
    ${b.OpenType ? `<div class="pf-row"><dt>OpenType</dt><dd>${chips(b.OpenType)}</dd></div>` : ''}
    ${row('optical size', b['Optical size'])}
    ${b.Measure ? `<div class="pf-row"><dt>measure</dt><dd>${esc(b.Measure)}${cpl ? `<div class="pf-measure" style="--ch:${cpl}" aria-hidden="true"><i></i><span>${cpl} ch</span></div>` : ''}</dd></div>` : ''}
    ${b.Scale ? `<div class="pf-row"><dt>scale</dt><dd>${esc(b.Scale)}${scale.length > 1 ? `<div class="pf-ladder" aria-hidden="true">${scale.map((s) => `<i style="height:${Math.max(6, (s / max) * 64)}px" title="${s}px"><b>${s}</b></i>`).join('')}</div>` : ''}</dd></div>` : ''}
    ${row('heading space', b['Heading space'])}
  </dl></section>`
}

function colourRoles(md: string) {
  const body = sec(md, 'Colour roles')
  if (!body) return ''
  const [roles, pairs] = tables(body)
  const b = bullets(body)
  const alt = (body.match(/```css\n([\s\S]*?)\n```/) || [])[1] || ''
  const altC = [...alt.matchAll(/--taste-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()])
  const altName = (alt.match(/\/\* (\w+) scheme/) || [])[1]
  const lvl = (s: string) => (/fail/.test(s) ? 'bad' : /AAA/.test(s) ? 'good' : 'ok')
  const grads = [...(b.Gradients || '').matchAll(/`([^`]+)` on ([^;]+)/g)].map((m) => [m[1], m[2]])
  return `<section class="r-sec pf"><h2>colour roles</h2>
    ${roles ? `<div class="pf-roles">${roles.rows.map(([role, c, ratio, where]) => `<div class="pf-role">${swatch(hexes(c)[0] || '#fff')}<div><b>${esc(role)}</b><code>${esc(c)}</code><span>${esc(ratio)} · ${esc(where)}</span></div></div>`).join('')}</div>` : ''}
    ${pairs ? `<h3 class="pf-h3">contrast pairs, most text first</h3><div class="pf-pairs">${pairs.rows.map(([fg, bg, ratio, share, level]) => `<div class="pf-pair" style="--fg:${esc(hexes(fg)[0]?.split(' ')[0] || '#000')};--bg:${esc(hexes(bg)[0]?.split(' ')[0] || '#fff')}"><span class="pf-aa">Aa</span><div><b>${esc(ratio)}</b> <em class="pf-lv ${lvl(level)}">${esc(level)}</em><span>${esc(share)} of text</span></div></div>`).join('')}</div>` : ''}
    ${grads.length ? `<h3 class="pf-h3">gradients</h3><div class="pf-grads">${grads.map(([css, where]) => `<div><i style="background:${esc(css)}"></i><code>${esc(css)}</code><span>${esc(where)}</span></div>`).join('')}</div>` : row('gradients', b.Gradients)}
    ${altC.length ? `<h3 class="pf-h3">${esc(altName || 'other')} scheme</h3><div class="pf-alt" style="background:${esc(altC.find(([k]) => k === 'ground')?.[1] || '#fff')};color:${esc(altC.find(([k]) => k === 'ink')?.[1] || '#111')}">${altC.map(([k, v]) => `<div><i style="background:${esc(v)}"></i><b>${esc(k)}</b><code>${esc(v)}</code></div>`).join('')}</div>` : ''}
    <dl class="pf-dl">${Object.entries(b).filter(([k]) => !/^Gradients$/.test(k)).map(([k, v]) => row(k.toLowerCase(), v)).join('')}</dl>
  </section>`
}

function layout(md: string, shots: string) {
  const body = sec(md, 'Layout')
  if (!body) return ''
  const b = bullets(body)
  const t = table(body)
  const bps = (b['Breakpoints in the CSS'] || '').match(/^([\d, ]+)px/)?.[1].split(',').map((x) => +x.trim()).filter(Boolean) || []
  const den = (b.Density || '').match(/text covers (\d+)%.*pictures (\d+)%.*\((\d+)%\)/)
  const shot = (w: string) => (shots ? `<img src="${shots}${w === '1440px' ? 'source.png' : 'w' + parseInt(w) + '.jpg'}" alt="" onerror="this.remove()">` : '')
  return `<section class="r-sec pf"><h2>layout across widths</h2>
    ${t ? `<div class="pf-widths">${t.rows.map((r) => `<figure class="pf-w" style="--w:${parseInt(r[0])}"><div class="pf-frame">${shot(r[0])}</div><figcaption><b>${esc(r[0])}</b>${t.head.slice(1).map((h, i) => `<span><em>${esc(h)}</em> ${esc(r[i + 1])}</span>`).join('')}</figcaption></figure>`).join('')}</div>` : ''}
    ${bps.length ? `<div class="pf-bps" aria-label="Breakpoints">${bps.map((w) => `<i style="left:${Math.min(100, (w / 1600) * 100)}%"><b>${w}</b></i>`).join('')}<span class="pf-bps-k">${esc((b['Breakpoints in the CSS'] || '').replace(/^[\d, ]+px,?\s*/, ''))}</span></div>` : ''}
    ${den ? `<div class="pf-den" aria-label="Density"><i style="flex:${den[1]}" class="t"></i><i style="flex:${den[2]}" class="m"></i><i style="flex:${den[3]}" class="e"></i></div><p class="note">text ${den[1]}% · pictures ${den[2]}% · empty ${den[3]}%, first three screens</p>` : ''}
    <dl class="pf-dl">${Object.entries(b).filter(([k]) => !/^(Breakpoints in the CSS|Density)$/.test(k)).map(([k, v]) => row(k.toLowerCase(), v)).join('')}</dl>
  </section>`
}

function components(md: string) {
  const body = sec(md, 'Components')
  if (!body) return ''
  const b = bullets(body)
  const t = table(body)
  const inv = (b.Inventory || '').split(';')[0].split(',').map((x) => x.trim().match(/^(\d+) (.+)$/)).filter(Boolean) as RegExpMatchArray[]
  const radii = (b['Corner scale'] || '').split(',').map((x) => x.trim()).filter(Boolean)
  return `<section class="r-sec pf"><h2>components</h2>
    ${inv.length ? `<div class="pf-inv">${inv.map((m) => `<div><b>${m[1]}</b><span>${esc(m[2])}</span></div>`).join('')}</div>` : ''}
    ${t ? `<table class="pf-states"><thead><tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${withSw(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
    ${radii.length ? `<div class="pf-radii">${radii.map((r) => `<div><i style="border-radius:${r === 'pill' ? '999px' : esc(r)}"></i><span>${esc(r)}</span></div>`).join('')}</div>` : ''}
    <dl class="pf-dl">${row('top bar', (b.Inventory || '').split(';').slice(1).join(';').trim())}${Object.entries(b).filter(([k]) => !/^(Inventory|Corner scale)$/.test(k)).map(([k, v]) => row(k.toLowerCase(), v)).join('')}</dl>
  </section>`
}

function voice(md: string) {
  const body = sec(md, 'Voice')
  if (!body) return ''
  const b = bullets(body)
  const refKey = Object.keys(b).find((k) => /^Reference only/.test(k))
  const refs = refKey ? [...b[refKey].matchAll(/"([^"]+)"/g)].map((m) => m[1]) : []
  return `<section class="r-sec pf"><h2>voice</h2>
    <dl class="pf-dl">${Object.entries(b).filter(([k]) => k !== refKey).map(([k, v]) => row(k.toLowerCase(), v)).join('')}</dl>
    ${refs.length ? `<div class="pf-ref"><span>reference only · the source's own words, never reuse them</span>${refs.map((r) => `<q>${esc(r)}</q>`).join('')}</div>` : ''}
  </section>`
}

function access(md: string) {
  const b = bullets(sec(md, 'Accessibility'))
  if (!Object.keys(b).length) return ''
  const bad = (k: string, v: string) => (k === 'Contrast' && /below WCAG/.test(v)) || (k === 'Focus' && !/every/.test(v)) || (k === 'Reduced motion' && /^no /.test(v)) || (k === 'Alt text' && /missing/.test(v)) || (k === 'Structure' && /\(no |skip|no lang|no landmarks/.test(v)) || (/^Tap/.test(k) && +(v.match(/^(\d+) of/)?.[1] || 0) > 0)
  return `<section class="r-sec pf"><h2>accessibility</h2><ul class="pf-acc">${Object.entries(b).map(([k, v]) => `<li class="${bad(k, v) ? 'warn' : 'pass'}"><b>${esc(k)}</b><span>${withSw(v)}</span></li>`).join('')}</ul></section>`
}
