# Taste · emilkowal.ski + great wave
A site 70% · B image 30% · captured 2026-12-12

Blend map: structure, body, measure, shape from A · ink, accent from B

Feels: a quiet letter with a woodblock print tucked inside; one narrow column, two greys, and the print's blues as the only colour

## Signature moves
Drafted from the measurements: keep the ones the screenshots show (6 at most, one line each), cut the rest.
1. Coloured text: #274462 instead of black or white
2. Square corners everywhere: 0px on controls and cards
3. Stylistic alternates on the body face: "cv01", "ss03"

## Tokens
```css
:root {
  --taste-ground: #fdfdfc; /* 75%, page, from A */
  --taste-ink: #274462; /* 9%, marks, lettering, from B */
  --taste-line: #e9e9e7; /* 2%, 1px borders, from A */
  --taste-accent: #42647f; /* 7%, colour fields, from B */
  --taste-accent-2: #ead8b7; /* 7%, colour fields, from B */
  --taste-sans: "Inter", system-ui, sans-serif; /* Inter, from A */
  --taste-features: "cv01", "ss03"; /* font-feature-settings on body */
  --taste-radius: 0px; /* controls, from A */
  --taste-measure: 692px; /* content width, from A */
}
```

## Type
| role | face | weight | size/line | tracking |
|---|---|---|---|---|
| body | Inter | 400 | 16/24 | 0 |
| small | Inter | 500 | 14/21 | 0 |

Load: `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&display=swap">`

## Shape and space
- Radius 0px on controls
- No drop shadows
- content 692px wide

## Look
- Layout: about 74 words a screen (moderate)
- Imagery: almost no pictures: type and colour carry the page, no gradients
- Components: text links, hairline 1px dividers
- Voice: medium sentences (median 12 words), talks to you (21% of sentences), exclamations in 7%

## Page outline (from A)
Top bar: 40px fixed bar, #f9f9f8, 1px line #e9e9e7 line below; logo left; on the right 1 text link (it opens a menu)

## Type detail (from A)
- Pairing: Inter for body, small
- Weights in use: Inter 400 (91%), 500 (9%)
- OpenType: "cv01", "ss03" + ligatures none on every role
- Optical size: left to the browser (font-optical-sizing auto, no opsz set)

## Colour roles (from A)
| role | colour | contrast | where |
|---|---|---|---|
| text | #21201c | 16.02:1 on #fdfdfc | headings, body |
| muted | #63635e | 5.93:1 on #fdfdfc | secondary text |
| link | #63635e | 5.93:1 on #fdfdfc | in running text, underlined |

Contrast pairs, most text first:
| text | on | ratio | share of text | WCAG |
|---|---|---|---|---|
| #63635e | #fdfdfc | 5.93:1 | 70% | AA |
| #21201c | #fdfdfc | 16.02:1 | 24% | AAA |
| #21201c | #f9f9f8 | 15.48:1 | 6% | AAA |

- Gradients: none
- Dark scheme: switched by a .dark toggle; tokens below
- Selection: text unchanged on #e2e1de
- Focus ring: 1px auto #63635e, offset 1px (on 5 of 5 controls the keyboard reached)

```css
/* dark scheme, measured by switching the .dark toggle */
:root.dark {
  --taste-ground: #111110;
  --taste-surface: #191918;
  --taste-ink: #eeeeec;
  --taste-ink-soft: #b5b3ad;
}
```

## Layout (from A)
- Grid: no multi-column grid measured; content max 692px
- Breakpoints in the CSS: 640, 768, 1024, 1280px, mobile-first (min-width)
- Density: text covers 8% of the first three screens, pictures 0%, the rest (92%) is empty
- Nav: 1 links stay out at every width

| width | columns | display | h1 / h2 | body | nav | side gutter | section padding |
|---|---|---|---|---|---|---|---|
| 390px | 1 | 16px | – / – | 16px | 1 links | 24px | 96px |
| 768px | 1 | 16px | – / – | 16px | 1 links | 62px | 112px |
| 1440px | 1 | 16px | – / – | 16px | 1 links | – | – |

## Components (from A)
- Inventory: 16 links; top bar scrolls away, 40px tall
- Links in text: #63635e, underlined 1.28px, weight 400
- Borders: 1px #e9e9e7
- Elevation: flat, no drop shadows
- Images: none big enough to have a treatment

| control | rest | hover | press |
|---|---|---|---|
| link | #21201c | no change | same as hover |

## Voice (from A)
- Tone: medium sentences (median 12 words), talks to you (21%), contractions in 14%, 0% start with a verb, exclamations in 7%, 4.56 letters a word

## Accessibility (from A)
- Contrast: all measured text passes WCAG AA
- Focus: visible on every control the keyboard reached, no skip link
- Reduced motion: 2 rules under prefers-reduced-motion
- Tap targets at 390px: 0 of 13 under 24px, 2 under 44px
- Structure: header, main (no nav, footer); 0 h1, heading levels in order

## Imagery
How the site uses pictures, its logo, icons and motifs.
- Logo: 103×24 at the left of a ?px top bar
- Treatment: almost no pictures: type and colour carry the page, no gradients

## Rules
- 1 column of 16px Inter at 400 in the #274462 print ink from B; headings differ by tone, never by size
- Colour comes only as flat blocks: 1 #42647f field per screen, #ead8b7 behind a single picked item
- Lines are 1px #e9e9e7, controls have 8px corners, nothing casts a shadow
- Pictures are flat woodblock fields in the 4 print colours, as wide as the column
- Things enter on the 550ms spring, fade only, 60ms apart

## Avoid
Gradients, bold, shadows, a second blue field, icons, centred text, wide layouts
