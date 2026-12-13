---
name: teenage-engineering-taste
description: "Design in the spirit of teenage.engineering (an industrial catalogue; a black band of thin lowercase type over pale grey tiles where the objects do the talking). Use for any page, component, screen or restyle that should look and move like it: hold its tokens, type scale, rules and motion."
---

# teenage.engineering

The design philosophy of teenage.engineering, and the system it is built with, measured from the live site. Design your own product in its spirit:
1. Read the Philosophy: it says why the site looks the way it does. Keep those reasons, in your product's own words and content.
2. Paste tokens.css (or the :root block below and its Load link) into the global stylesheet, or use tailwind.config.js.
3. Set every text style from the Type table, every colour from a token, every duration and curve from Motion.
4. Compose pages like the Page outline and use pictures, icons and motifs as Imagery says.
5. Hold each Rule and Avoid. Where this file is silent, choose the plainer option that keeps its numbers.
6. Never take the site's name, logo, words or pictures: write your own and draw or shoot your own.

Feels: an industrial catalogue; a black band of thin lowercase type over pale grey tiles where the objects do the talking

## Philosophy
- No accent: a #000000 ground, #e5e5e5 ink and greys carry everything, so the content is the colour
- Sections are told apart by ground (#000000 and #d3d4d7), never by shadows
- One face, te-20, at a single weight (300); size from 19.1 to 19.1px makes the hierarchy
- 9px corners on controls, 9px on cards and pictures, flat
- Imagery: many pictures (42) with 9px corners, no gradients, greyscale, full-bleed media
- Even sections inside a 1308px column, 22px between items

## Signature moves
1. Near-black ground #000000 with #e5e5e5 text
2. No accent colour: greys only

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
  --taste-ground: #000000; /* 37%, page */
  --taste-band: #d3d4d7; /* 60%, inverted sections */
  --taste-ink: #e5e5e5; /* 3%, headings, body */
  --taste-sans: "Red Hat Display", system-ui, sans-serif; /* te-20 → Red Hat Display */
  --taste-radius: 9px; /* controls */
  --taste-measure: 1308px; /* content width */
  --taste-gap: 22px; /* between items */
  --taste-hover: 200ms ease-in; /* added by hand */
}
```

## Type
| role | face | weight | size/line | tracking |
|---|---|---|---|---|
| body | Red Hat Display (for te-20) | 300 | 19.1/22 | 0 |

Load: `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Red+Hat+Display:wght@300;400;500&display=swap">`

## Page outline
Sections, top to bottom (height, what paints it, how the words sit, then its boxes and pictures):
1. 2512px on the ground; no headline; 24 picture cards, 4 a row, 358×358, 1px apart, 0px corners; each holds a picture inside (drawn interfaces in light grey and grey)
2. 147px on the ground; no headline

## Imagery
- Logo: 141×65 at the left of a 118px top bar
- Pictures: large pictures 1434×178 in the first screens
- Treatment: many pictures (42) with 9px corners, no gradients, greyscale, full-bleed media

## Type detail
- OpenType: no features set beyond the defaults
- Measure: running text sets 120 characters a line (120–120), 1308px wide

## Colour roles
| role | colour | contrast | where |
|---|---|---|---|
| text | #e5e5e5 | 16.67:1 on #000000 | headings, body |
| success | #006837 | 3.04:1 on #000000 | named in CSS (--success) |
| danger | #c0262c | 3.55:1 on #000000 | named in CSS (--error) |

- Gradients: none
- Other scheme: the CSS names .light, but switching changed nothing on the first screen (1 stylesheet could not be read)
- Focus ring: 1px auto #005fcc, offset 1px (on 5 of 5 controls the keyboard reached)

## Layout
- Grid: 4 columns, 1px gutters; content runs 66 to 1374px at 1440 (1308px wide, 66px gutters)
- Breakpoints in the CSS: 480, 600, 767, 1200px, mobile-first (min-width)
- Nav: 22 links at 1440px, 0 at 390px; the rest hide with no menu button found

| width | columns | display | h1 / h2 | body | nav | side gutter | section padding |
|---|---|---|---|---|---|---|---|
| 390px | 2 | 10.7px | – / – | 14.3px | 0 links | 18px | 36px |
| 768px | 4 | 19.5px | – / – | 14.1px | 22 links | 37px | – |
| 1440px | 4 | 19.5px | – / – | 19.1px | 22 links | 66px | – |

## Components
- Disabled: opacity 1, #000000 on #d3d4d7, cursor default
- Elevation: flat, no drop shadows
- Images: 39 pictures, 1:1 (37), panorama (1), 4:3 (1), shown whole, 9px corners, greyscale (7), graded (7)

| control | rest | hover | press |
|---|---|---|---|
| link, nav | #f1f2f2 | no change | same as hover |

## Shape and space
- Radius 9px on controls
- No drop shadows
- gaps 22px, content 1308px wide

## Voice
- Actions: 1 of 17 start with a verb, 1 word typical, lower case, no end punctuation

## Accessibility
- Contrast: all measured text passes WCAG AA; 75% sits on pictures or gradients, not measured
- Focus: visible on every control the keyboard reached, no skip link
- Reduced motion: 1 rule under prefers-reduced-motion
