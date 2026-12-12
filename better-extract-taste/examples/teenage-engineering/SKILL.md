---
name: grey-tiles-black-band-taste
description: "Build UI in the grey tiles black band taste (an industrial catalogue; a black band of thin lowercase type over pale grey tiles where the objects do the talking). Use for any page, component, screen or restyle that should look and move like it: hold its tokens, type scale, rules and motion."
---

# grey tiles black band

Measured from teenage.engineering. Before writing UI:
1. Paste tokens.css (or the :root block below and its Load link) into the global stylesheet, or use tailwind.config.js.
2. Set every text style from the Type table, every colour from a token, every duration and curve from Motion.
3. Compose pages like the Page outline: its top bar, its order of sections, how each one is painted, aligned and boxed.
4. Hold each Rule and Avoid. Where this file is silent, choose the plainer option that keeps its numbers.
5. Never bring in a source's name, words, logo or pictures.

Feels: an industrial catalogue; a black band of thin lowercase type over pale grey tiles where the objects do the talking

## Rules
- One thin grotesk only: weight 100 for text, 300 for headings, never above 400
- Navigation is lowercase, 26px, white on black, each item a 1px line icon plus 3 small sub-links beneath
- Content lives on #d3d4d7 tiles that butt together with 3px black gutters; the black ground shows only there
- Tiles carry a single drawn object and a 16px thin number in the top-right corner, nothing else
- Notices are thin caps, centred, 3 lines at most; hover is 200ms ease-in and nothing else moves

## Avoid
Colour, bold, drop shadows on interface, pills, gradients on UI, sentence-case navigation, photos with backgrounds

## Tokens
```css
:root {
  --taste-ground: #d3d4d7;                              /* 59%, page */
  --taste-band:   #000000;                              /* 35%, inverted sections */
  --taste-ink:    #272727;                              /* 6%, headings, body */
  --taste-sans:   "Inter Tight", system-ui, sans-serif; /* Univers TE20 → Inter Tight */
  --taste-radius: 9px;                                  /* controls */
  --taste-gap:    22px;                                 /* between items */
  --taste-hover:  200ms ease-in;                        /* added by hand */
}
```

## Type
| role | face | weight | size/line | tracking |
|---|---|---|---|---|
| body | Inter Tight (for Univers TE20) | 100 | 16/24 | 0 |

Load: `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@100;300;400;500&display=swap">`

## Shape and space
- Radius 9px on controls
- No drop shadows
- gaps 22px

## Copy
- brand: oddment
- headline: desk unit, grey
- title: pocket sampler, second run
- sentence: one dial, four tracks and a speaker you can hear across the room.
- action: add to cart
- label: instruments
- actions: specs; all products
- eyebrow: in the catalogue
- intro: every object does **one job well**. a dial you can find without looking, a case you can drop, and **a speaker that fills a room**.
- chips: instruments; audio; cases; parts
- stats: 4: tracks; 12 h: battery; 190 g: total weight; 1: dial
- list: aluminium case, anodised; usb-c power and sync; replaceable battery; lifetime firmware updates
- names: grey; orange; black
- products: ob-4: a speaker you carry by its handle; po-12: a sampler the size of a calculator
- dialog: choose a finish.; colour; grey; ships in two days.; grey = in stock | orange = in stock | black = sold out
