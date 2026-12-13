# better-extract-taste

Drop a URL, get a breakdown of that site's design back: the philosophy behind it and the measured system, as a skill your agent can design from in its spirit. It measures colour roles and their share of the page, type scale and faces (licensed ones swapped for the nearest open face), layout at 390, 768 and 1440px, a page outline (the top bar and each section: what paints it, how the words sit, its actions, cards and pictures), components and their states, corners, shadows, imagery, voice, accessibility and drafted signature moves. Motion is measured, not guessed: easing curves and springs, smooth-scroll lerp, intro curtains (split ones too), text scrambles, hover effects, cursor followers and image trails, blend modes, marquees and page transitions, each exact when the page's own animations give it and fitted from frames otherwise. It writes a `SKILL.md`, tokens as CSS variables (motion as `--taste-*` durations and curves), a Tailwind config and W3C JSON with springs, plus a board that breaks the real site down in annotated 2x crops: philosophy, palette, type, layout, components in every state, motion, imagery, voice and signature moves.

![The harbour light board: philosophy, palette, type, layout, components and motion, each a 2x crop of the Tidepool demo page with redlines](assets/canvas.png)

## Install

One line, nothing to set up first:

```bash
npx https://github.com/qbeka/skills/releases/download/better-extract-taste-v0.5.0/better-extract-taste-0.5.0.tgz https://site.com
```

It writes `taste/site-com/` with `SKILL.md`, `tokens.css`, `tokens.json` and `tailwind.config.js`. Needs Node 18+ and Chrome (or `npx playwright install chromium`). Video references need `ffmpeg`.

To let your agent run it as a skill:

```bash
git clone https://github.com/qbeka/skills.git && (cd skills/better-extract-taste/scripts && pnpm install)
mkdir -p ~/.claude/skills && ln -s "$PWD/skills/better-extract-taste" ~/.claude/skills/better-extract-taste
```

From source: `pnpm dlx "github:qbeka/skills#main&path:/better-extract-taste" https://site.com`, or `node scripts/taste.mjs https://site.com` in a clone.

## Use

Ask your agent:

```
extract the taste of linear.app
blend linear.app 70 and emilkowal.ski 30 into one taste
use the taste in taste/linear to build a pricing page
```

The agent checks the drafted philosophy and rules against the screenshots and the board, and runs `check`, which audits all of it, the visuals included. Other commands:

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

One URL field. The dev server renders the site with the same headless capture and shows the report: colour by share, the type scale in its open faces, space and grid, corners, every curve and motion line replayable, the profile sections, signature moves, rules, and the files with copy, download and download all. A Tune panel corrects the numbers before you download: click any value to tune it, watch a live preview, flip between measured and tuned, see the changed lines highlighted in the files, then Save ⌘S. Shipped tastes (linear.app, emilkowal.ski, teenage.engineering, our own demo page, the Great Wave and a 70/30 blend) open with one click; `?film=1` plays the canvas tour.

Numbers are in [references/evidence.md](references/evidence.md). Inspired by ibelick's extract-taste (MIT).
