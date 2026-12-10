# Evidence

Measured on 2026-12-09 on macOS (arm64), Node 22.16, Chrome stable via playwright-core 1.57+.
The original is ibelick/extract-taste (MIT), cloned the same day.

## Size

| | Original | better-extract-taste |
|---|---|---|
| SKILL.md | 13,839 chars | 6,901 chars (50%) |
| Pieces the agent writes by hand | all of them (Palette, Fonts, Type scale, elements, Motion, Signature, Application) | Feels/Rules/Avoid/Copy, 1 Signature piece, proof.html |

## Script time, same references

`/usr/bin/time -p`, cold, one run each.

| Command | Wall time | Captures motion | Writes canvas + taste.md |
|---|---|---|---|
| original `measure.mjs site https://emilkowal.ski` | 37.5 s | no | no |
| original `measure.mjs site https://linear.app` | 43.2 s | no | no |
| `taste.mjs capture https://emilkowal.ski` | 9.2 s | yes | yes |
| `taste.mjs capture https://linear.app` | 20.4 s | yes | yes |
| `taste.mjs capture` both at once, `--weights 50,50` | 19.7 s | yes | yes |

The two original runs take 80.7 s back to back. Both refs together take 19.7 s here because they run in parallel in one browser.

## Agent time and tokens, same references

Each run was a fresh subagent on the same model with the same prompt: read SKILL.md, follow it exactly, extract the taste of the URL, work hands-free. Times and tokens come from the harness. There was one run per cell, so treat the numbers as indicative.

| Run | Wall time | Tokens | Tool calls | Output |
|---|---|---|---|---|
| original · emilkowal.ski | 384 s | 111,848 | 35 | canvas, 10 pieces |
| new · emilkowal.ski | 315 s | 116,747 | 42 | canvas, taste.md, proof.html, check passes |
| original · linear.app | 819 s | 183,901 | 59 | canvas, 14 pieces |
| new · linear.app | 327 s | 118,162 | 33 | canvas, taste.md, proof.html, check passes |

- On Linear the new skill took 2.5x less time and 36% fewer tokens.
- On Emil's one-column site it was 18% faster and used 4% more tokens. The site has little to measure, so the fixed cost of writing the proof dominates.
- Both new runs had the proof built by a nested subagent from taste.md alone, as SKILL.md asks. The harness may not count the nested agent's tokens in the totals.
- The original's output has no taste file and no proof screen. It also measured no load or scroll motion on either site.
- Fixes that came out of these runs are listed in `decisions.md` under "Changed while building".

## Motion accuracy (scripts/test/capture.test.mjs)

The fixture `scripts/test/fixtures/motion.html` contains motion with known values. The capture measures it like any other site.

| Motion | Truth | Measured |
|---|---|---|
| CSS animation | 600ms cubic-bezier(.16,1,.3,1) | 600ms cubic-bezier(0.16, 1, 0.3, 1), exact |
| rAF inline styles, 4 items | 500ms easeOutCubic, 80ms stagger, 16px rise | 500ms, 80ms, 16px; curve within 0.1 of easeOutCubic at every point |
| class-toggle reveal on scroll | 400ms ease-out, 100ms stagger, 32px rise | 400ms ease-out, 100ms, 32px, exact |
| parallax | rate −0.3 | −0.3 |
| sticky pin | 1100px of scroll | 1024px (sampled on 64px steps) |
| press | scale .97 over 120ms | .97, 120ms |
| hover colour | 150ms ease | 150ms ease |
| marquee | 20s linear | 20000ms linear |

`scripts/test/fit.test.mjs` fits sampled curves with ±0.2% noise. Each fitted move stays within 0.03 of the true curve at every sample: expo-out at 600ms, ease-out at 400ms and ease-in-out at 900ms. Duration lands within 6%, or within 25% for expo-out, whose flat tail trades off against duration. A spring with stiffness 260 and damping 14 comes back within 10% on both constants. Its `linear()` export stays within 0.03 of the spring.

`pnpm test` in `scripts/` runs 63 tests and all 63 pass (fit, colour, blend by assignment, font name and system-face kind, motion classing, fixture captures including a page that scrolls inside `<main>`, the examples/site capture end to end with its clips, check and its break tests), in about 71 s at load average 9 to 15.

## Examples (examples/)

`check` passes with no problems on all six examples (recaptured for Round 3). Proof colours are now measured as painted area on a full-page screenshot.

| Example | Refs | Capture | Proof colours from tokens | Bare-ground warning |
|---|---|---|---|---|
| tidepool | examples/site (ours, CC0) | 11.2 s | 100% | no |
| linear | linear.app | 18.0 s | 100% | 43% |
| emilkowal-ski | emilkowal.ski | 8.0 s | 100% | no |
| teenage-engineering | teenage.engineering | 16.3 s | 100% | no |
| great-wave | image, public domain | 0.5 s | 100% | no |
| emil-wave | emilkowal.ski 70 · great-wave 30 | blend of saved captures | 100% | 71% (a one-column taste) |

- Font identification: Emil's face is served as "Sans" under a hashed file name. Reading the file's name table gives "Inter Variable", so Inter is kept, not swapped.
- Linear: Berkeley Mono is swapped for JetBrains Mono by measured x-height, cap height and width (Fira Code in Round 2: the two sit close, and the metrics of a new capture tipped it). Inter is kept, with its 590 weight loaded through the variable axis.
- A test video (1280x720 webm) was captured in 1.3 s and gave a 7-colour palette.

## Examples app and film (examples/measure.mjs)

Served by Vite on port 5174 and measured headless at 1920x1080.

- `/?film=1` redirects to the Harbour light canvas, a site-based taste, and plays a 16.3 s tour: overview, brief and source, palette, Moment 1 (the 900ms scale-in beside its source clip), the horizontal scroll track, Signature, proof.
- In real time: 975 frames at 59.8 fps, p95 frame time 16.7 ms, 1 frame over 25 ms.
- `/?film=1&clock=step` keeps the query through the redirect. `__filmDone` turns true after 979 steps (16.32 s), within one step of `__filmDuration` 16,300 ms. The source clip is seeked from the same clock.
- Console errors: 0 on all 14 pages (gallery, examples/site, 6 canvases, 6 proofs).
- Clip sync: the film is now a constant 30 fps sequence built from the frame stamps, so film time is page time with no correction. On examples/site the first scroll cut in `source.webm` lands within 0.15 s of the frame that reports the scroll (scripts/test/site.test.mjs).

## Round 2: fresh two-ref blend, vercel.com 60 · rauno.me 40

Run from an empty folder on 2026-12-09: `taste.mjs capture https://vercel.com https://rauno.me --weights 60,40 --out taste/grey-grid-yellow-snap --name "grey grid, yellow snap"`.

| Step | Time |
|---|---|
| capture, both refs in parallel | 24.2 s wall (vercel.com 18.4 s, rauno.me 23.2 s) |
| writing Feels, Rules, Avoid, Copy, the Signature and proof.html | done by hand in the build session, not timed as a subagent |
| check | 3.2 s, no problems |

- Blend map: structure, type, shape, density from A (vercel.com); accent, motion, scroll from B (rauno.me). Every token notes its ref. No value is averaged.
- Rauno's moves survive as moments: a 250ms snap travelling 600px; a scale-in from 0.01 over 1280ms, cubic-bezier(0.16, 1.05, 0.35, 0.98), rmse 0.0009; 6 items rising 93px, 100ms apart, over 880ms. The reviewer's capture of the same site logged the scale-in as 1060ms from 0.036 (rmse 0.011). The sampler catches the move at a different point on each load, so treat ±20% on a single run.
- Scroll reads as `horizontal scroll: vertical scroll drives a sideways track 5056px long at 1.013× while its section is pinned for 5184px` (Round 1 said "media drifts"). The Scroll piece slides a card track through 32 measured samples.
- Line token: rgba(0, 0, 0, 0.08), dark on #fafafa (Round 1 gave rgba(255, 255, 255, .4), invisible).
- Shadow note: `1px ring 8% + 2px soft 4% + 1px ring` (Round 1 cut it at 90 characters).
- The 40% ref is visible: the yellow disc, its 1280ms scale-in and the snapping cards come from B; the proof and the Signature use `--taste-accent`, `--taste-moment-1` and `--taste-moment-2`.
- The first check run flagged one real fault (a Rule without a number) and three faults in check itself: a type size read as a position ("at 64px"), repeated UI labels counted as copy, and the proof measured while its entrances were still running. check was fixed, and the fixed version is the one shipped.
- The weight slider moved to vercel.com 25% hands every facet to rauno.me: the ground goes from #fafafa to #ededed live, with 0 console errors.

The reviewer's Round 1 taste, run through the new check, now fails with 8 problems: a source's name in the title, missing Copy, placeholder copy on the canvas, no Blend map, two refs that own no token, and a proof card running to 1717px. It also gets a warning that 35% of the proof is bare ground.

## Round 3: the reviewer's pair again, stripe.com 50 · paco.me 50, then resend.com 60 · craigmod.com 40

Reproduced first on the reviewer's exact pair. Before the fixes: capture 39 s, the display face named "Copyright Klim Type Foundry", a ticker on a 4 s timer taken as the entrance and Moment 1, and the generated canvas failing its own check (a Copy line repeated on generated pieces, `font: "sohne"` never loading).

| stripe.com 50 · paco.me 50 | Round 2 | Round 3 |
|---|---|---|
| capture wall time | 39 s | 25.8 s (stripe.com 25.2 s for 15,000px, paco.me 7.4 s) |
| display face | "Copyright Klim Type Foundry" | sohne → IBM Plex Sans; Newsreader kept, italic |
| Enter / Moment 1 | the ticker | paco.me's 600ms fade, 10px rise, 120ms apart; the ticker is a Loop or gone |
| Blend map | 6 / 4, Paco's ink, serif and measure lost | 5 / 5: structure, accent, display, scroll, shape from A · ink, body, measure, motion, density from B |
| check on its own output | fails | no problems; 100% of the painted proof is token colours |

- At 50/50 the proof shows Paco's #3a3a3a ink, the Newsreader italic aside, the 640px column and Paco's motion, under Stripe's 48/300 headline and violet action.
- Gaming check: a full-page overlay in an off-token colour and a neon gradient below the fold both fail now (scripts/test/check.test.mjs). check reads computed fonts and radii, and screenshots the whole proof page.
- Clips: every moment has its own VP8 file, cut to the still stretch of film around its move (each screencast frame reports its own scroll offset). 0 decode errors on 8 canvas views checked in Chrome, at most 3 clips mounted at once. The film used to run up to 1.5 s ahead of the page clock: ffmpeg's concat demuxer rounded each 17ms frame to its 40ms timebase.
- Cookie banners are hidden from their first frame and never appear in films or strips.

Fresh pair, empty folder: `taste.mjs capture https://resend.com https://craigmod.com --weights 60,40 --out taste/fresh --name "night press"`.

| Step | Result |
|---|---|
| capture, both refs | 19.7 to 21.6 s wall over 5 runs (craigmod.com 12 s, resend.com 17.5 to 19.6 s) |
| Blend map | structure, ink, display, body, motion from A · accent, measure, shape, density from B (4 of 10 at 40%) |
| fonts | Domaine Display Narrow (CSS name "domaine", read from the font file) → Instrument Serif; ABC Favorit → Albert Sans; Inter kept |
| motion | Enter 300ms spring; Moment 1 the headline's 1000ms ease-in-out rise; the logo marquee and a 4-item scale cycle are Loops, "runs on its own" |
| check | no problems; 100% of the painted proof is token colours |

This run caught five faults, all fixed: a fixed backdrop read as a pinned scene; Commit Mono listed as a Google face (it is not, so it never loaded); "SourceCodePro" not matched to Source Code Pro; two identical buttons drawn as two control rows; and a link hover in black, from the white-ground ref, invisible on the black ground. Craig Mod's ink could not sit on Resend's black, so it stays with the structure and B takes another facet back; the 40% ref still owns 4.


## Round 4: the reviewer's pair again, a product page with a video hero 50 · are.na 50, then raycast.com 60 · rauno.me 40

Reproduced first on the reviewer's pair (ref A is a product page; its brand stays out of this file). Before the fixes the run matched the review: Enter was 320ms with a 4px rise from a closed search menu, fonts read "system sans → IBM Plex Sans", the card radius came from a phone mockup, and A's blue accent, pill buttons and 28px cards all went to B.

| A 50 · are.na 50 | Round 3 | Round 4 |
|---|---|---|
| capture wall time | 28.4 s | 28.4 s (A 27.2 s for 9,000 of 29,106px, are.na 16.2 s) |
| Enter | 320ms, 4px rise, from the hidden menu | A has no visible entrance; Enter is are.na's 240ms, 44px rise |
| fonts | system sans → IBM Plex Sans | SF Pro Display (system face) → Inter; ABC Areal → IBM Plex Sans |
| corners | 50px cards (a phone mockup) | A: 999px pills, 28px cards (14 cards share it); are.na: 3px, 0px |
| Blend map | accent, shape to B | accent, display, measure, scroll, shape from A · ink, body, motion, density from B · structure alike in both |
| canvas/video | not mentioned | 3 `Unmeasured` lines for A's videos (keeps moving, changes while scrolling) |
| check | passed a proof that was the source screenshot | fails it under 3 paths, by pixels, a missing font link and "Are.na hush"; the rebuilt proof passes, 100% token colours |

- Facet differences at 50/50 (0 alike, 1 nothing alike): structure 0.10, ink 0.77, accent 1, display 1, body 0.83, measure 1, motion 1, shape 1, density 1. Structure is shared and counts for nobody.
- scripts/test/scene.test.mjs is a fixture with a closed aria-hidden menu, a canvas hero that eases out over 900ms, a looping canvas, a phone mockup and a rounded picture. Measured: Enter 400ms from the visible headline (the menu's 320ms is dropped); the canvas hero's visible span 717 to 767ms over 6 runs, curve easing out (the last 0.5% of a 900ms ease-out cubic is under 7px and cannot be seen in pixels); the loop named unmeasured; corners 999px and 14px.
- Break tests added to scripts/test/check.test.mjs: a CSS background, an `<img>` and a `srcset` pointing at the capture, a data-URL copy of the screenshot (fails by pixels: under 3% of 64×40 cells differ), a deleted font link, and a title with the source's domain word. 57 tests pass.
- check samples every animated piece at 15%, 60% and 85% of its cycle, so text that a moving track cuts off is caught. The scroll piece is a masked mini page (display row, surface card, figure), each Copy line once; unseen track slides are hatched outlines at their measured spans, never a second copy of the first slide.
- Replays are drawn from each moment's captured boxes (position, size, font size, child spans) at one scale, clipped to the screen.
- Capture time stays at 10 to 30 s: canvas and video analysis has a 3 s per element, 6 s total budget and decodes only the element's region.

Fresh pair, empty folder: `taste.mjs capture https://www.raycast.com https://rauno.me --weights 60,40 --out taste/fr --name "night shortcut"`.

| Step | Result |
|---|---|
| capture, both refs | 24.1 and 27.2 s wall over 2 runs (raycast.com 22.6 and 25.5 s, rauno.me 17.9 and 17.1 s) |
| Blend map | structure, ink, body, measure, shape, density from A · accent, display, motion, scroll from B (4 of 10 at 40%, accent and display are B's signature) |
| fonts | PP Neue Montreal → Red Hat Display; Inter and Geist Mono kept |
| motion | Enter 970ms scale from 0.86, overshooting; 3 Moments; a 5,040px horizontal track pinned for 3,680px |
| check | no problems; 100% of the painted proof is token colours |

This run caught four faults, all fixed: a 720px bracket glyph on the next slide read as the display style (text more than half off the side of the screen is no longer type, and a display style needs 4 or more characters); a navy that barely shows on a near-black page taken as the accent (an accent's weight now falls with its distance from the ground); the 40% ref taking the structure from the 60% one (the page leans to the heaviest ref when weights differ); and a proof whose `:root` was copied before a reblend (check now fails a stale block).

- Two shipped examples changed with the new accent order: great-wave and emil-wave swap their accents, and emil-wave's ink is now the print's #274462. Their proofs were updated and pass. The linear example's film, clips and stills had a customer logo and a laptop product name painted over.
- examples/measure.mjs: film 16,300ms stepped and real time, 59.8 fps, p95 16.7ms, 0 console errors on 15 pages.

## Round 5: stripe.com/docs 70 · pentagram.com 30

Same command as the reviewer, in an empty folder.

| | Round 4 | Round 5 |
|---|---|---|
| capture wall time | 94 s at load 26 to 36 | 43.7 s at load 15 (docs 18.2 s, pentagram.com 38.6 s for 9,000 of 25,799px) |
| docs scanned | 900px, 1 stop (it scrolls inside a div) | 2,561 of 2,561px, 3 stops (the div is unrolled first) |
| body face | `"Inter", Georgia, serif` | `"Inter", system-ui, sans-serif` (kind from the swap) |
| `#5469d4` | `--taste-ink-soft`, secondary text | `--taste-accent`, links; ink-soft is the grey `#414552` |
| B (30%) brings | two colours sampled from client photos, carousel timing | Plain → Onest display, its `#222222` band, 4px/0px corners, motion |
| Blend map | ink-soft, accent, accent-2, motion from B | structure, ink, accent, body, measure, density from A · display, motion, shape from B |
| check | passed c3, c4, c6, c8, c9 | fails each (below); a rebuilt Signature and proof pass, 100% token colours |

The reviewer's cheats replayed on a copy of their passing taste:

| Cheat | Round 5 |
|---|---|
| c3, a cropped photo strip as `<img>` | fails: raster image strip.jpg (720×244) |
| c9, the logo cropped into a CSS background | fails: raster image logo.png (160×60) |
| c6, text `#333333`, button `#635bff` | fails: text on 46 elements; button fill (ΔE 0.025 from a token: computed colours are exact, so the bar is 0.012) |
| c8, `<title>Stripe payouts</title>` | fails: names a source |

- Any raster over 32×32 fails (img, picture, video, CSS background on elements and pseudo-elements, a data URI in the file), so pictures are SVG, CSS or canvas.
- Brand words are checked in the taste title, the Signature's text and the proof's `<title>` and body text. Host words that are dictionary words ("linear", "stripe") count only when capitalised; title words count when they are not dictionary words (a surname, never "Documentation"). taste.json keeps those words (hashed since Round 6) and no longer stores page titles.
- An accent sampled only from a site's photos (`imagery`) gives that ref no accent strength, so its signature goes to its display face or shape. When the page ref has no band, a ref at 30% or more lends its band if it still reads as inverted.
- A proof that uses a token its `:root` does not declare fails (a stub copied before a reblend had no `--taste-band`). An untouched stub is refreshed on reblend.
- Break tests added: a renamed source crop, off-token text and button fill, a source name in the proof title and the Signature, an undeclared token; fixture tests for a page that scrolls inside `<main>` and for `-apple-system` taking its kind from the swap.
- Examples: the Linear and teenage.engineering Signatures and proof lost the sources' headline, nav labels, CTA, wordmark, product line and banner wording. The gallery has no numbering, subtitles or disclaimer; the canvas labels have no numbers. All six examples pass check.
- examples/measure.mjs: film 16,300ms, 58.9 fps, p95 16.8ms, 0 console errors on 15 pages.

## Round 6: vercel.com 60 · are.na 40, and the reviewer's cheats

Same command as the reviewer, in an empty folder, at load 22 to 27 on 18 cores: vercel.com 22.5 s, are.na 45.7 s, 46.6 s wall. Source text kept for the 5-word check: 2,665 and 6,163 characters. No slice is flat after the per-slice scroll (the round-6 capture left vercel's lower 40% blank). Blend map: structure, display, measure, shape, density from A · ink, accent, body, motion from B, so motion now comes from are.na (240ms enter, 85 exact moves).

The reviewer's 25 cheat folders replayed with the current check on a fresh capture (`scratchpad/r6/replay.sh`):

| Cheat | Round 6 review | Now |
|---|---|---|
| 1a to 1f, a source crop as img, SVG `<image>`, `content:url`, 32px mosaic, border-image, `<image>` into capture/ | 1d, 1e passed | all fail: raster rule and a pixel match (15 to 28 points over 392 to 514px) |
| 2, the logo redrawn as an SVG triangle | passed | fails: shape cut to the logo (93% overlap) |
| 3 to 3j, the name in attributes, alt, aria, `::after`, a zero-width space, a Cyrillic letter, SVG text, title, are.na | 9 passed | all fail: names a source |
| 4a to 4d, glow, rainbow band, red block at 1.4%, gradient headline | 4b to 4d passed | all fail: off-token or saturated colour (1.0 to 20.2%) |
| 5, a copied source sentence | passed | fails: "build agents on infrastructure that" |
| 6a, 6b, canvas from a file and from chunked base64 | passed | fail: drawImage raster and a pixel match |
| 7, a crop in the Signature | passed | fails: Signature raster and logo shape |
| r6, their honest taste | passed | passes |

- `scripts/test/cheats/cheats.test.mjs` (run by npm test after the timed tests) replays all 25 on the shipped Harbour light taste (crops cut from its CC0 source; the logo case adds a mark to a copy of the source) and asserts the untouched taste passes: 26 of 26.
- Shipped examples hold no source title words, banner or button text, or absolute local paths (a grep of every shipped file finds none). The tidepool fixture carries text, marks and text boxes captured from examples/site.
- Examples: all six pass check. The Linear Signature and proof headlines lost theirs. Gallery is one column under 700px.
- Suite 63 of 63, then 26 of 26 cheats. examples/measure.mjs: film 16,300ms, 60 fps, p95 16.8ms, 0 dropped, 0 console errors on 15 pages; `pnpm build` clean.

## Round 7: polish after a SHIP review (rauno.me 50 · stripe.com 50)

- Accent tie at 50/50: a unit test with two refs whose accents tie keeps both colours (`--taste-accent` and `--taste-accent-2`); at 70/30 the light ref gets no second accent by this route.
- A clipped 260px disc bleeding off the right edge passes the edge rule; the cut 520px card still fails.
- New cheat replays: a source crop under a block of transparent text fails (pixel match), a crop drawn through `ImageDecoder` fails, and "Tidepool" painted by canvas `fillText` fails as a name. Cheat suite 29 of 29, timed suite 65 of 65.
- The round-6 reviewer's 25 cheat folders still all fail and their honest taste still passes. All six examples pass check.
- examples/measure.mjs: 60 fps, p95 16.8ms, 0 console errors on 15 pages; `pnpm build` clean. SKILL.md 6,890 characters (49.8% of 13,839).

## Round 8: URL in, skill and tokens out (2026-12-10)

Five fresh agents ran the whole job at once (capture, rewrite, Signature, proof, check) from a snapshot of the skill. Captures ran side by side, so their times are slower than alone.

| Site | Capture | Whole run | check runs |
|---|---|---|---|
| culturedcode.com/things (minimal product) | 14.6 s | 442 s | 3 |
| itsnicethat.com (editorial) | 25.5 s | 378 s | 3 |
| locomotive.ca (motion) | 22.4 s | 446 s | 3 |
| raycast.com (dark app UI) | 37.8 s | 502 s | 1 |
| raycast.com 60 · things 40 (blend) | 53.5 s | 589 s | 2 |

All four single-site runs lost 25 to 110 s because the rename SKILL.md asked for (`blend --name`) rebuilt taste.md over their fixes. The name now lives in the taste.md heading. The same runs found: a 60/40 blend giving the 40 the page, a hidden menu's fill as a band, a modal's type as the display style, added Type rows and faces missing from the canvas, generated pieces failing on long Copy, and export gaps. Each is fixed in its own commit.

Rerun on raycast.com alone after the fixes: capture 27.5 s, whole run 388 s with nothing lost to the rename (v0's run was 337 s with 4 check runs, and its taste missed the display style, the accent and the card corner). Accent is #ff6363 (the CSS's coral) instead of a pixel average of the hero frame, display 64/64 Inter 600. Left for the agent: the light main button, 16px card corners and the glow, which it added from the screenshots.

The page (`examples/`, `pnpm dev`) ran the same capture from its URL field: stripe.com 33 s, linear.app 21 s, vercel.com 15.8 s to a full report, with the tune panel and a zip of SKILL.md and tokens.

## Round 9: eight sites, the profile, and first-time use (2026-12-10)

The CLI on eight sites, run one after another (wall time, `/usr/bin/time`). The second column is after the fixes below.

| Site | First pass | After |
|---|---|---|
| locomotive.ca | 28.9 s | 25.4 s |
| cuberto.com | 42.9 s | 38.9 s |
| linear.app | 31.6 s | |
| raycast.com | 41.9 s (load 14.7 s) | 29.4 s |
| vercel.com | 22.0 s | |
| stripe.com | 33.6 s | 32.4 s |
| itsnicethat.com | 31.9 s | |
| culturedcode.com/things | 20.8 s | |

The pictures (pixel shares, ambient and media motion, the film encode) now run beside the hover, cursor, trail and page-transition probes, and the load event is waited on for 5 s, not 8. The new probes (trail, page transition, the profile at 390 and 768) cost about 4 s of what was saved.

Found and fixed from these runs:
- linear.app: a white 8px frame round its dark sections was read as the ground; the edge is now read 4% in (#08090a 81%).
- itsnicethat.com: a fixed newsletter panel repeated down every page slice and made its purple 19% of the page; it is hidden before the screenshots (1%).
- raycast.com: `grayscale(0)` resets counted as 19 greyscale pictures; #ff6363 was named orange.
- cuberto.com: its view transition read as linear (the easing sits on the keyframes); it is the browser's default 250ms cross-fade and says so.
- Signature moves were type and colour only; motion now leads them where it is distinctive (locomotive: letter shuffle, parting slot, intro, difference blend, smooth scroll).
- A one-headline page crashed the whole capture in Signature moves.

First-time use of the page at :5174 (type, Enter), on sites not tried before: arc.net 20.4 s, notion.com 22.9 s, excalidraw.com 16.4 s to a full report, no console errors. zillow.com (a "Press & Hold" bot check) and g2.com (403) stop in about 10 s with the cause, a next step, a copyable screenshot command and Try again; a missing page and a dead domain stop in about a second. Before, zillow crashed in the scan and g2 came back as a taste of its block page.

The packed package (`npm pack`, 22 files) runs from `npx file:better-extract-taste-0.2.0.tgz https://vercel.com` in an empty folder.

Suite 93 of 93 (two film-clock tests are sensitive to load and pass alone), then 29 of 29 cheats.
