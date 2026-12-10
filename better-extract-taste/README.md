# better-extract-taste

Drop a URL, get that site's taste back as a skill your agent can build from: measured colour roles and their share of the page, type scale and faces (licensed ones swapped for the nearest open face), spacing, grid, corners, shadows, motion curves, imagery and copy voice. It writes a `SKILL.md`, tokens as CSS variables, a Tailwind config and JSON, plus a canvas of every measured piece and an original proof screen.

![The harbour light canvas: brief, source, palette, a measured moment beside its source clip, Signature and proof](assets/canvas.png)

## Install

```bash
git clone https://github.com/qbeka/skills.git && cd skills/better-extract-taste/scripts && pnpm install
mkdir -p ~/.claude/skills && ln -s "$PWD/.." ~/.claude/skills/better-extract-taste
```

Needs Node 18+ and Chrome (or `npx playwright install chromium`). Video references need `ffmpeg`.

## Use

From the command line, with nothing installed but Node, pnpm and Chrome:

```bash
pnpm dlx "github:qbeka/skills#main&path:/better-extract-taste" https://site.com   # → taste/site-com/SKILL.md, tokens.css, tokens.json, tailwind.config.js
```

From a clone it is `node scripts/taste.mjs https://site.com`.

Or ask your agent:

```
extract the taste of linear.app
blend linear.app 70 and emilkowal.ski 30 into one taste
use the taste in taste/linear to build a pricing page
```

The agent checks the drafted rules against the screenshots, names the taste, writes a Signature piece and `proof.html` from `taste.md` alone, and runs `check`, which audits all of it, the visuals included. Other commands:

```bash
node scripts/taste.mjs capture a.com b.com --weights 70,30 --out taste/mix   # blend refs; images and videos work too
node scripts/taste.mjs blend taste/a taste/b --weights 60,40 --out taste/ab  # re-blend saved captures
node scripts/taste.mjs check taste/mix                                       # gate + contact sheet
node scripts/taste.mjs export taste/mix                                      # rewrite SKILL.md and tokens
```

A blend deals each facet (structure, ink, accent, display, body, measure, motion, scroll, shape, density) whole to one reference: alike facets are shared, the rest go by weight to the reference where each is most distinctive, and every reference at 30% or more keeps a signature.

## The page

```bash
cd examples && pnpm install && pnpm dev   # http://localhost:5174
```

One URL field. The dev server renders the site with the same headless capture and shows the report: colour by share, the type scale in its open faces, space and grid, corners, every curve replayable, the look in words, rules, and the files with copy, download and download all. A tune panel edits the numbers before you download, with undo, A·B against the measured values and Save ⌘S. Shipped tastes (linear.app, emilkowal.ski, teenage.engineering, our own demo page, the Great Wave and a 70/30 blend) open with one click; `?film=1` plays the canvas tour.

![The same pricing prompt without and with linear/taste.md](assets/before-after.png)

Numbers are in [references/evidence.md](references/evidence.md). Inspired by ibelick's extract-taste (MIT).
