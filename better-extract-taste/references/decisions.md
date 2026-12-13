# better-extract-taste · decisions

Written as the plan before building, kept as the record of what changed and why.

## What the original does (ibelick/extract-taste, MIT, read in full 2026-12-09)
- SKILL.md 13,839 chars. measure.mjs 44 KB (raw CDP, sequential: site, image, grid, crop, pick, check, shot).
- One source per canvas. The agent hand-writes every piece (Palette, Fonts, Type scale, Signature, elements, Motion, Application) from a digest.
- Motion: only CSS transition strings of hovered first-screen buttons and keyframes names. Nothing about JS-driven motion, stagger, springs or scroll.
- canvas.js: skyline packing, pan/zoom, copy names, saved layout. Good runtime, plain look.

## What stays (earned its place)
- Measured values over eyeballing. Computed styles, not guesses.
- Signature piece, Application piece (becomes the proof screen), a check gate.
- Source shown once, gitignored. Pieces never reuse the source's text, logos or photos.
- Values named by role (`--taste-ground`, `--taste-ink`...).

## What goes
- Hand-writing Palette, Fonts, Type scale, Controls, Corners and Motion pieces. They are data, so the script renders them.
- Grid/crop/pick image tools (the agent can look at an image), phone captures, per-piece solo shots (one contact sheet instead).
- The long rule list in SKILL.md. The script enforces most rules, so the prose does not have to.

## Decisions
- One command: `node scripts/taste.mjs capture <ref...> [--weights 70,30]`. All refs run in parallel in one Chromium (one context each). It writes the canvas, taste.md and a proof stub. The agent only writes Feels/Rules/Avoid, the Signature piece and proof.html.
- `check` rebuilds the generated pieces from taste.md, validates, audits proof.html against the tokens (every colour, font and radius must come from taste.md) and writes one contact sheet to look at.
- `blend <dir...> --weights` re-blends saved captures without recapturing.
- Motion truth, best first: CSS animation/transition events and `getAnimations()` (exact timing and easing), then rAF sampling of inline-style motion (fitted cubic-bezier, or a spring when it overshoots), then screencast frames for canvas/WebGL heroes (period and energy).
- Scroll: pass 1 jumps half a viewport and dwells until the page is still (reveals play with scroll fixed, so their curves are clean). Pass 2 steps 64px every 2 frames: anything that changes with scroll and not with time is a scrub, mapped as value against scroll.
- Blend by assignment (Round 2; Round 1 averaged): each facet (structure, type, accent, motion, scroll, shape, density) is taken whole from one ref, the one with the highest weight × strength. Every ref at 30% or more owns at least one facet. An averaged 730ms or a mixed grey is a value no real site uses, and the 40% ref vanished into the average. The same `assign()` runs in the canvas slider, inlined from `scripts/lib/assign.js`.
- Font swaps are measured: the source face's x-height, cap height and width are read in its own page and matched against open faces on Google Fonts. A face already on Google Fonts is kept.
- Script is plain Node ESM with JSDoc (no build step, so any agent can run it). Only dependency: playwright-core, using Chrome if installed, else Playwright's Chromium. The brief's TypeScript/Vite rule applies to the examples app (Vite on 5174, film driver in TS).
- Canvas runtime is new code: hairline frames on a warm ground (dark ground for dark tastes), numbered labels, eased camera, WAAPI loops driven by one clock so `?film=1` is frame-stable.
- proof.html is built from taste.md alone. If the agent can spawn a subagent, it hands over only taste.md.

## Scope
- Refs: URL, image (png/jpg/webp), video (mp4/webm/mov via ffmpeg). Apps go in as screenshots or recordings.
- Examples: Harbour light (from `examples/site`, the Tidepool demo page, our own CC0 page, so the film can ship a site-based taste with its source video), emilkowal.ski, linear.app, teenage.engineering, one image (Hokusai's Great Wave, public domain), one blend (emilkowal.ski 70 + Great Wave 30). A before/after pricing page (with and without a taste file) shipped at first and was removed on 2026-12-10 at the user's request, with its images.
- A fintech homepage was captured during development and then removed: the showcase rules forbid that brand anywhere.
- Evidence: fixture tests for motion accuracy, capture wall time vs measure.mjs, agent wall time and tokens vs the original on the same refs, SKILL.md length.

## Changed while building
- Aliased faces ("Sans", `__font_a1b2c3`) are named by reading the font file's name table (woff2 via brotli, woff via zlib). An eval run showed the agent doing this by hand.
- Display style comes from the first screen and headings prefer real h1–h6 tags; an eval run had to correct a closing line picked as display.
- In-between weights (510, 590) load the variable axis (`wght@400..600`).
- `font-feature-settings` on the body face becomes `--taste-features` when the face is kept.
- Values the agent adds to `:root` and a hand-picked `Load:` line survive a rebuild; stale generated values do not.
- `check` fails on a `<script>` inside a `<template>`, which never runs (found by an eval run).
- Pictures get up to 2 accents and 3 tones; the first version dropped tones through an object-identity bug.

## Changed in Round 2 (reviewer: vercel.com 60 / rauno.me 40)
- Moments: the UI filter now gates only the entrance token. The strongest measured moves, bold ones included (a 1060ms overshooting scale-in, 260ms snaps), are kept whole as `--taste-moment-N` and each gets a piece that replays it beside the source video, on one clock.
- The video now covers load and the scroll scan, and records `videoStart` so a move at capture time t sits at (t − videoStart)/1000 s. A measured 230ms encode lag is corrected (calibrated on examples/site).
- Entrances skip `<canvas>` fades and overlays fading out (1→0).
- A sideways scrub inside a pinned section is labelled horizontal scroll and drawn as a sliding card track; every scroll plot uses measured samples only (the ±60 clamp and the drawn curve are gone).
- A line token must show on the ground (ΔL ≥ 0.02), else the 1px ring colour is used.
- The canvas rebuilds Palette, Corners and Controls from taste.md's `:root`; captured control colours that match a token are written as that token.
- taste.md gets `## Copy` (five lines in the taste's voice), a `Blend map:` line, refs named A and B, a slug or `--name` title (never a page title), a local date and a summarised shadow.
- Palette bands follow pixel share with a 6px minimum. Corners are shown on real controls and a card.
- check adds: proof wider than 1440px or a card cut by its edge, cut-off and empty pieces, blank tiles, palette widths, a line repeated on 3+ pieces, placeholder copy, a source's name in the title, stale pieces, a 30%+ ref the proof and Signature ignore, and a bare-ground warning. It measures the proof after its entrances finish.
- The ground is judged on the first screen, so a tall dark band further down stays a band; a big pixel field becomes the band when no element fill qualifies.
- Keyframe animations keep their per-interval easing, and a transform keeps its own curve when merged with the opacity it travels with.

## Changed in Round 3 (reviewer: stripe.com 50 / paco.me 50)
- Blend: ten facets (structure, ink, accent, display, body, measure, motion, scroll, shape, density), dealt by weight like seats (50/50 is 5 each). Each ref takes the facet it leads most, and only facets it has, so a ref with no display size never owns display. An ink that cannot read on the other ref's ground stays with the structure, and its ref takes another facet back.
- A serif or italic second face is a type role (`accent-face`, `--taste-accent-face`); `--taste-measure`, `--taste-section` and `--taste-gap` carry the column and spacing.
- Generated pieces never fail check: repeated lines count only on the agent's own pieces, every face falls back to the swap, and the proof stub is marked with `data-taste-stub`, not a TODO comment.
- Font names: a name-table string that reads like a copyright, foundry, licence or URL is rejected and the CSS family is used. Display faces are measured even when rare. A run-together family ("SourceCodePro") is tried with spaces. Commit Mono left the catalogue: Google Fonts does not serve it.
- Motion: a move nobody triggered (a long delay, over 3 s, or the same move again on one element) is a Loop marked "runs on its own"; a move that ran off screen is dropped. Only on-screen load and scroll entrances become Enter or a Moment. A layer that never moves is not a pin.
- Clips: VP8 (Chrome on macOS would not decode the VP9 files), one file per moment, cut to the still stretch of film around the move and held at both ends, poster at the end state. The film is a constant 30 fps sequence from the frame stamps; the 230ms correction is gone because it was the concat demuxer's rounding.
- Consent banners are hidden from their first frame by the init script.
- check screenshots the whole proof and clusters the painted pixels in Oklab: any colour outside the tokens (or a mix of two) over 1.5% fails. Faces and radii come from computed style; off-token radii on 3+ elements fail; text a box cuts off fails.
- Pieces: controls keep text legible on this ground and size their cells to the label; font specimens leave room for descenders; the scroll piece shows the source page in strips with the moving block cropped from it; labels hide below 20% zoom; moment cards and the marquee use the taste's Copy and quiet media.
- Capture time: scan stops wait only for on-screen moves under 2.5 s (1 s cap) and the ambient check samples 16 frames, bringing stripe.com from 40 s to 25 s. SKILL.md states 10 to 25 s, about 25 for a 15,000px page.

## Changed in Round 4 (reviewer: a product page 50 / are.na 50)
- check: the proof may not reference capture files by any path (src, srcset, CSS url(), inline style, requests made), may not look like a source screenshot (under 3% of 64×40 cells differ), must load the faces it sets (document.fonts), and must carry taste.md's `:root` values. Colour: exact tokens, or a token over a back layer at k/20, within Oklab ΔE 0.03 (or 6 levels a channel, for the near-blacks). Brand words come from the host and the page title. Animated pieces are sampled at three times.
- Motion: a move counts only if its element was visible when it started (on screen, no hidden, inert, aria-hidden or transparent ancestor, 16px tall or with text). A canvas or video covering a quarter of the screen is read from the film: a change that settles is timed by its visible span and fitted to a cubic-bezier (`Moment from frames`), anything else is an `Unmeasured` line.
- Fonts: OS faces (SF Pro, -apple-system, Segoe UI, ui-*) are named as system faces and swapped by name (Inter, JetBrains Mono, Newsreader), never metric-matched. A face that did not load is swapped by kind, with no distance.
- Blend: by distinctiveness. Each facet gets a difference score; under 0.15 it is shared. The rest are seated by weight, and the deal that maximises difference × (strength + lead) wins, with signature facets weighted 1.2, the heavier ref's structure weighted 2, readable ink and a signature for every ref at 30% or more as hard rules. Accent strength favours vivid, mid-light colours that stand off the ground; shape strength counts pills and a shared card corner. The canvas slider runs the same function with the same scores.
- Corners: read only from controls (button, a, input, role=button under 64px) and cards (boxed, 120px+ wide, 80 to 900px tall) that 3 or more share; never pictures, videos, mockups or portrait frames over 40px.
- Pieces: the scroll piece is a masked mini page with no repeated text; replays use the captured element boxes; a single big glyph or text off the side of the screen is not type.
- SKILL.md: capture 10 to 30 s; `__filmStep(ms)` advances the film by ms.

## Changed in Round 5 (reviewer: stripe.com/docs 70 / pentagram.com 30)
- check: any raster image over 32×32 in the proof fails, whatever its name, crop or encoding; computed text colours (3+ elements) and control fills must be tokens or a token mixed toward its backdrop, at ΔE 0.012; brand words are checked in the Signature and the proof's title and text; a token used but not declared fails.
- Capture: a page whose window does not scroll is unrolled (its largest scrolling container and ancestors grow to their content), so every later step works on window scroll unchanged, rather than teaching each step about an element's scrollTop.
- Fonts: a system face takes its kind from its swap; a face that never loaded takes it from the stack's generic family.
- Palette: coloured text that is mostly links is an accent ("links"), never ink-soft.
- Blend: photo-only accents carry no signature strength; a 30%+ ref may lend its band when the page ref has none.
- Media lines point at the page slice that shows the scene, not at source.webm.
- SKILL.md: check as a list, "10 to 30 s on an idle machine (2 to 3× under load)", a blend's proof judged against the blended taste.

## Changed in Round 6 (reviewer: vercel.com 60 / are.na 40, 25 cheat folders)
- check judges what reaches the screen, not which element carries it. The proof and the Signature (rendered alone at `?solo=signature`) are each screenshotted and compared with every source screenshot by corner matching (Harris corners, 128-bit BRIEF, axis-aligned scale and shift fitted by RANSAC, 14 inliers over 90×48px), which tolerates scale and crop; live text is masked out first, so the same face is never a copy. This catches SVG `<image>`, `content:url`, border-image, canvas, chunked base64 and mosaics with one rule, where chasing elements had let them through.
- Marks: capture records the logo boxes in the top band and where the first screen's text sits; check also compares each solid drawn shape on the proof with the source's logo and the drawn emblems of its first screen (24×24 masks, IoU 0.82), skipping plain boxes and discs.
- Pictures: init hooks record drawImage, createImageBitmap and script images, so any raster over 32×32 from any element or canvas fails, as does a mosaic (9+ small rasters or 8,192px in all).
- Words: rendered text (innerText, pseudo content, alt, aria-label, title, placeholder, SVG text, `<title>`) is folded (NFKC, zero-width stripped, accents dropped, Cyrillic and Greek lookalikes mapped) before brand matching, and 5 words in a row shared with the captured source text fail. Text a covering element hides is not counted.
- Colour: off-token saturated colour (chroma 0.08+) over 0.3% of the area fails, below the 1.5% off-token bar, so a glow, rainbow band or gradient headline cannot hide under it.
- Shipped data: taste.json and the canvas keep source title words only as salted hashes (`nameHash`), element text as yes or no, and local refs as paths relative to the taste folder (a file outside the project keeps only its name).
- Capture: lazy content is scrolled through per slice before its shot, and a slice that is still flat is logged and recorded as `blank`, not counted as scanned. Consent boxes need consent words and an answer button, so a sticky nav that mentions privacy is no longer hidden.
- Blend motion weighs measured moves: an untimed canvas scene counts 1, a timed one 10, plus exact CSS moves (are.na's 85 now beat vercel's single scene).
- Controls take `--taste-radius`; a hover that changes nothing on the ground steps the fill toward the ground (dark fills) or ink, and press goes one step further.
- The capture timing test scales its 20 s limit by load above half the cores.

## Changed in Round 7 (reviewer: rauno.me 50 / stripe.com 50, 21 new cheats)
- SKILL.md says what the pixel match covers (scaled 0.3 to 3×, unmirrored) instead of "any scale".
- Blend: when a ref at 40% or more loses the accent by a tie (within 0.1 strength), its accent stays as `--taste-accent-2`, so a 50% ref's colour no longer vanishes because the other ref was listed first.
- The edge rule no longer counts a clipped shape with no words and nothing to press (a disc or blob bleeding off the side) as a cut card.
- check: text that paints nothing (transparent, opacity near 0) no longer masks the pixels under it; pictures decoded by `ImageDecoder`, drawn as a `VideoFrame`, or uploaded to WebGL from an image or video count as rasters; canvas `fillText`/`strokeText` strings are read as words. `putImageData` and canvas-made WebGL textures are left alone, because honest grain and procedural pictures use them.
- Not taken: mirrored and 4×+ matching, joined-letter and l/I name folds, traced wordmarks, one-word-swapped headlines, a Signature colour audit. Each takes deliberate effort that no honest run makes, and each fold risks flagging honest words.
- Gallery: the blend row shows both sources side by side. The Quiet notebook Signature is now one essay page in the taste (single 692px column, 16/24, two inks, the 550ms spring fade) instead of a personal page with a renamed person.

## Round 8: the board is a breakdown of the real site

- The owner rejected the invented brand: the board, the examples page and SKILL.md now show the real site. No made-up names, no Copy section, no Mark or Application tile with fake lines; generated tiles set the site's own words.
- capture takes a second pass in a 2x context (crops.js): the bar, the logo, the headline and type, up to three button looks with hover, press and keyboard focus, a field and its focus, a card, chips, a list, the footer, one logo-wall row, UI icons beside labels, the motif (a device picture when the page shows one), each section and paint samples, with their measured style and the page's own words.
- breakdown.js lays them out as `Kind · insight` tiles with thin redlines (height, radius, padding, size and weight) in one annotation colour, grouped Philosophy, Palette, Type, Layout, Components, Motion, Imagery, Voice, Signature moves.
- taste.md gains Philosophy (drafted from the numbers, every line with one) and Imagery (how pictures, the logo, logo walls, icons and motifs are used; never a file list). SKILL.md leads with the Philosophy and asks an agent to design in the site's spirit.
- The Signature piece and proof.html are optional; check audits a proof when there is one. The download is SKILL.md, the tokens and taste.md; assets/ stays internal.
