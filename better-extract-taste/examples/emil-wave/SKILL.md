---
name: paper-and-prussian-blue-taste
description: "Build UI in the paper and prussian blue taste (a quiet letter with a woodblock print tucked inside; one narrow column, two greys, and the print's blues as the only colour). Use for any page, component, screen or restyle that should look and move like it: hold its tokens, type scale, rules and motion."
---

# paper and prussian blue

Measured from emilkowal.ski 70% + great-wave.jpg 30% ("from A" marks the first of these, "from B" the second). Before writing UI:
1. Paste tokens.css (or the :root block below and its Load link) into the global stylesheet, or use tailwind.config.js.
2. Set every text style from the Type table, every colour from a token, every duration and curve from Motion.
3. Compose pages like the Page outline: its top bar, its order of sections, how each one is painted, aligned and boxed.
4. Hold each Rule and Avoid. Where this file is silent, choose the plainer option that keeps its numbers.
5. Never bring in a source's name, words, logo or pictures.

Feels: a quiet letter with a woodblock print tucked inside; one narrow column, two greys, and the print's blues as the only colour

## Rules
- 1 column of 16px Inter at 400 in the #274462 print ink from B; headings differ by tone, never by size
- Colour comes only as flat blocks: 1 #42647f field per screen, #ead8b7 behind a single picked item
- Lines are 1px #e9e9e7, controls have 8px corners, nothing casts a shadow
- Pictures are flat woodblock fields in the 4 print colours, as wide as the column
- Things enter on the 550ms spring, fade only, 60ms apart

## Avoid
Gradients, bold, shadows, a second blue field, icons, centred text, wide layouts

## Tokens
```css
:root {
  --taste-ground:   #fdfdfc;                                        /* 75%, page, from A */
  --taste-ink:      #274462;                                        /* 9%, marks, lettering, from B */
  --taste-line:     #e9e9e7;                                        /* 2%, 1px borders, from A */
  --taste-accent:   #42647f;                                        /* 7%, colour fields, from B */
  --taste-accent-2: #ead8b7;                                        /* 7%, colour fields, from B */
  --taste-sans:     "Inter", system-ui, sans-serif;                 /* Inter, from A */
  --taste-features: "cv01", "ss03";                                 /* font-feature-settings on body */
  --taste-radius:   8px;                                            /* controls, from A */
  --taste-measure:  692px;                                          /* content width, from A */
  --taste-gap:      8px;                                            /* between items, from A */
  --taste-ease:     var(--taste-spring);                            /* entrances, exact, from A */
  --taste-spring:   linear(0, 0.059, 0.181, 0.321, 0.455, 0.573, 0.671, 0.75, 0.812, 0.86, 0.896, 0.924, 0.944, 0.96, 0.971, 0.979, 0.985, 0.989, 0.992, 0.994, 0.996, 0.997, 0.998, 0.999, 1); /* spring as linear() */
  --taste-enter:    550ms;                                          /* entrance duration, from A */
}
```

## Type
| role | face | weight | size/line | tracking |
|---|---|---|---|---|
| body | Inter | 400 | 16/24 | 0 |
| small | Inter | 500 | 14/23 | 0 |

Load: `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&display=swap">`

## Shape and space
- Radius 8px on controls
- No drop shadows
- gaps 8px, content 692px wide

## Motion
- Enter: 550ms spring (--taste-spring), fade (exact), from A

## Copy
- brand: Folio
- headline: Letters with a print inside
- title: A column that keeps its margins
- sentence: Two greys carry the words and the blue only arrives for one thing.
- action: Keep reading
- label: Folio
- actions: Subscribe; All letters
- eyebrow: Recent letters
- intro: Each letter is one column of text with **one print tucked inside**. The greys carry the words and **the blue arrives once**.
- chips: Letters; Prints; Margins; Notes
- stats: 18: letters sent; 1: print in each; 5 min: to read; 2: greys
- list: One column, wide margins; One print per letter; Sent on the first of the month; No tracking pixels
- names: Prussian; Graphite; Paper
- products: Folio Letters: A monthly letter with a print inside; Folio Prints: The prints alone, on heavy paper
- dialog: Get the letters.; Email; you@inbox.com; One letter a month.; Letters = Monthly | Prints = Quarterly
