type Ref = { label: string; href: string; w?: number }
type Example = { dir: string; name: string; refs: Ref[]; source: string[]; dark?: boolean }

// The film tours the Harbour paper canvas: its source is examples/site, a page written for this repo (CC0), so its capture ships.
const FILM = '/tidepool/index.html?film=1'
const WAVE = 'https://commons.wikimedia.org/wiki/File:Tsunami_by_hokusai_19th_century.jpg'

const EXAMPLES: Example[] = [
  { dir: 'tidepool', name: 'Harbour paper', refs: [{ label: 'examples/site', href: '/site/index.html' }], source: ['capture/site/source.png'] },
  { dir: 'linear', name: 'Midnight ledger', refs: [{ label: 'linear.app', href: 'https://linear.app' }], source: ['capture/linear-app/source.png'], dark: true },
  { dir: 'emilkowal-ski', name: 'Quiet notebook', refs: [{ label: 'emilkowal.ski', href: 'https://emilkowal.ski' }], source: ['capture/emilkowal-ski/source.png'] },
  { dir: 'teenage-engineering', name: 'Grey tiles, black band', refs: [{ label: 'teenage.engineering', href: 'https://teenage.engineering' }], source: ['capture/teenage-engineering/source.png'], dark: true },
  { dir: 'great-wave', name: 'Great wave', refs: [{ label: 'great-wave.jpg', href: WAVE }], source: ['capture/great-wave/source.jpg'] },
  { dir: 'emil-wave', name: 'Paper and Prussian blue', refs: [{ label: 'emilkowal.ski', href: 'https://emilkowal.ski', w: 70 }, { label: 'great-wave.jpg', href: WAVE, w: 30 }], source: ['capture/emilkowal-ski/source.png', '/great-wave/capture/great-wave/source.jpg'] },
]

// ?film=1 goes to the canvas film and keeps the rest of the query (the recorder adds &clock=step)
const filming = new URLSearchParams(location.search).get('film') === '1'
if (filming) location.replace(FILM + location.search.replace('?film=1', ''))

const list = document.getElementById('list')!
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

if (!filming) EXAMPLES.forEach((e, i) => {
  const row = document.createElement('article')
  row.className = 'row' + (e.dark ? ' dark' : '')
  row.style.setProperty('--i', String(i))
  const weights = e.refs.some((r) => r.w) ? `<span class="w">${e.refs.map((r) => r.w).join(' · ')}</span>` : ''
  row.innerHTML = `
    <div class="meta">
      <h2>${e.name}${weights}</h2>
      <div class="links">${e.refs.map((r) => `<a href="${r.href}">${r.label}</a>`).join('')}<a href="/${e.dir}/index.html">canvas</a><a href="/${e.dir}/proof.html">proof</a><a href="/${e.dir}/taste.md">taste.md</a></div>
    </div>
    <figure><div class="frame src${e.source.length > 1 ? ' two' : ''}">${e.source.map((s) => `<img src="${s.startsWith('/') ? s : `/${e.dir}/${s}`}" alt="" loading="lazy">`).join('')}<span class="gone"><b>${e.refs[0].label}</b></span></div><figcaption>${e.source.length > 1 ? 'sources' : 'source'}</figcaption></figure>
    <figure><a class="frame sig" href="/${e.dir}/index.html" aria-label="${e.name} canvas"><iframe src="/${e.dir}/index.html?solo=signature" loading="lazy" tabindex="-1" title="${e.name} signature"></iframe></a><figcaption>signature</figcaption></figure>
    <figure><a class="frame proof" href="/${e.dir}/proof.html" aria-label="${e.name} proof screen"><iframe src="/${e.dir}/proof.html" loading="lazy" tabindex="-1" title="${e.name} proof"></iframe></a><figcaption>proof</figcaption></figure>`
  // a capture that is not on this machine (live sites are never committed) shows the ref's name instead
  row.querySelector('img')!.addEventListener('error', () => row.querySelector('.src')!.classList.add('missing'))
  list.append(row)
})

if (!reduce) requestAnimationFrame(() => document.body.classList.add('in'))
else document.body.classList.add('in', 'still')

// scale each iframe to its frame: proofs are 1440 wide, signatures 960
const fit = () => {
  document.querySelectorAll<HTMLElement>('.proof').forEach((t) => t.style.setProperty('--k', String(t.clientWidth / 1440)))
  document.querySelectorAll<HTMLElement>('.sig').forEach((t) => t.style.setProperty('--k', String(t.clientWidth / 960)))
}
addEventListener('resize', fit)
fit()
