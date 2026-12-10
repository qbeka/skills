# better-extract-taste

Turn 1 to 5 references (sites, images, videos) into a taste your agent can build with. It writes three things: a canvas of measured palette, type, motion and scroll, a short `taste.md`, and one original screen built from `taste.md` alone.

![The Harbour paper canvas: brief, source, palette, a measured moment beside its source clip, Signature and proof](assets/canvas.png)

## Install

```bash
git clone https://github.com/qbeka/skills.git
cd skills/better-extract-taste/scripts && pnpm install
mkdir -p ~/.claude/skills
ln -s "$PWD/.." ~/.claude/skills/better-extract-taste
```

Needs Node 18+ and Chrome (or `npx playwright install chromium`). Video references need `ffmpeg`.

## Use

Ask your agent:

```
extract the taste of linear.app
blend linear.app 70 and emilkowal.ski 30 into one taste
use the taste in taste/linear to build a pricing page
```

Or run the script yourself:

```bash
T="node scripts/taste.mjs"
$T capture https://linear.app https://emilkowal.ski --weights 70,30 --out taste/quiet-night --name "quiet night"
$T blend taste/linear taste/emilkowal-ski --weights 60,40 --out taste/mix   # re-blend saved captures
$T check taste/quiet-night                                                # gate + contact sheet
```

`capture` runs every reference in parallel, 10 to 30 s in all. It measures palette shares by role, type and font metrics, controls in every state, entrance and hover timing, springs, stagger, scroll reveals, scrubs, pins, horizontal tracks and loops, and keeps the strongest moves whole as moments. The canvas replays each moment beside its own source clip on one clock. A blend deals each facet (structure, ink, accent, display, body, measure, motion, scroll, shape, density) whole to one reference: facets where the references are alike are shared, the rest go by weight to the reference where each is most distinctive, every reference at 30% or more keeps a signature (accent, display type or shape), and a slider on the canvas re-assigns them live. A canvas or video scene is timed from the film or listed as unmeasured. The agent adds Feels, Rules, Avoid and Copy, one Signature piece and `proof.html`, and `check` audits all of it, the visuals included.

![The same pricing prompt without and with linear/taste.md](assets/before-after.png)

## Examples

```bash
cd examples && pnpm install && pnpm dev   # http://localhost:5174, ?film=1 for the tour
```

Harbour paper (from `examples/site`, a page written for this repo, so its capture ships and the film can show it), linear.app, emilkowal.ski, teenage.engineering, the Great Wave (image) and a 70/30 blend, plus the before and after above. Each row shows the source, the live Signature and the proof. Numbers are in [references/evidence.md](references/evidence.md).

Inspired by ibelick's extract-taste (MIT).
