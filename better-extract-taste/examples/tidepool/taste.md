# Taste · harbour light
site · captured 2026-12-12

Feels: clean white pages, serif headlines and cards that land with a small bounce

## Philosophy
Why it looks the way it does, each with the number that holds it.
- One red accent (#d9482b) on about 4% of the page, kept for fills
- Sections are told apart by ground (#ffffff, #f5f5f5 and #22324a), with one soft shadow to lift
- 2 faces, Fraunces and Inter, at weights 400/500/600; size from 12 to 76px makes the hierarchy, headlines set tight
- 10px corners on controls, 18px on cards and pictures, 1px hairlines where boxes need an edge
- Imagery: almost no pictures: type and colour carry the page, gradients
- 72px between sections inside a 1200px column, 28px between items
- Motion is quick: 160ms hovers, 260ms entrances

## Signature moves
Drafted from the measurements: keep the ones the screenshots show (6 at most, one line each), cut the rest.
1. Serif headlines over a sans body
2. Vertical scroll drives a sideways track
3. Display type tracked tight: -0.03em at 76px
4. Big type at a regular weight: 400 at 76px
5. Small all-caps labels tracked +0.08em, 12px
6. One saturated accent #d9482b kept to 4% of the page

## Tokens
```css
:root {
  --taste-ground: #ffffff; /* 32%, page */
  --taste-surface: #f5f5f5; /* 1%, cards, panels */
  --taste-band: #22324a; /* 56%, inverted sections */
  --taste-ink: #161616; /* 1%, headings, body */
  --taste-ink-soft: #666666; /* 1%, secondary text */
  --taste-line: #e2e2e2; /* 1%, 1px borders */
  --taste-accent: #d9482b; /* 4%, fills */
  --taste-accent-2: #2e4262; /* 5%, fills */
  --taste-sans: "Inter", system-ui, sans-serif; /* Inter */
  --taste-display: "Fraunces", Georgia, serif; /* Fraunces */
  --taste-radius: 10px; /* controls */
  --taste-radius-card: 18px; /* cards, media */
  --taste-shadow: rgb(226, 226, 226) 0px 0px 0px 1px; /* 1px ring */
  --taste-measure: 1200px; /* content width */
  --taste-section: 72px; /* between sections */
  --taste-gap: 28px; /* between items */
  --taste-hover: 160ms ease-out; /* hover and state changes */
  --taste-ease: cubic-bezier(0.3, 1.35, 0.6, 1); /* entrances, exact */
  --taste-enter: 260ms; /* entrance duration */
  --taste-stagger: 65ms; /* between siblings */
  --taste-moment-1: 900ms cubic-bezier(0.2, 1.25, 0.4, 1); /* scales in from 0.06, overshooting */
  --taste-moment-2: 260ms cubic-bezier(0.3, 1.35, 0.6, 1); /* 3 items slide 90px left, overshooting, 65ms apart */
}
```

## Type
| role | face | weight | size/line | tracking |
|---|---|---|---|---|
| display | Fraunces | 400 | 76/74 | −0.03em |
| heading | Fraunces | 400 | 44/46 | −0.02em |
| card-title-2 | Fraunces | 400 | 30/33 | −0.01em |
| card-title | Inter | 600 | 16/21 | 0 |
| lead | Inter | 400 | 19/29 | 0 |
| body | Inter | 400 | 14/22 | 0 |
| label | Inter | 500 | 12/12 | 0.08em, caps |

Load: `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:wght@400;500&family=Inter:wght@400;500;600&display=swap">`

## Shape and space
- Radius 10px on controls, 18px on cards and media
- Raised: 1px ring (--taste-shadow)
- Sections 72px apart, gaps 28px, content 1200px wide

## Look
- Layout: 4-column grid, 16px gutters, rows of 6 equal items 20px apart, about 23 words a screen (sparse)
- Imagery: almost no pictures: type and colour carry the page, gradients
- Components: text links, filled buttons at 10px, 42px tall, cards with 18px corners and a soft shadow, hairline 1px dividers
- Voice: short sentences (median 8 words), sentence-case headings, speaks as we (40%), no exclamation marks

## Page outline
Sections, top to bottom (height, what paints it, how the words sit, then its boxes and pictures):
1. 981px on the ground; left-aligned: 12px caps label → 76px display headline (400, 4 words) → 19px lead line in ink-soft #666666, 570px wide → 2 buttons: ink #161616 then ink #161616 (42px, 10px corners); 4 boxes in a row, 268×190, 16px apart, 14px corners, surface #f5f5f5, a shadow; each holds a 16px card-title title
2. 2880px on band #22324a, edge to edge; left-aligned: 44px heading headline (400, 2 words); 6 boxes in a row, 380×300, 20px apart, 18px corners, accent-2 #2e4262, a shadow; each holds a 30px card-title-2 title
3. 167px on the ground; no headline

## Type detail
- Pairing: Fraunces for display, heading, card-title-2; Inter for body, label, lead, card-title
- Weights in use: Inter 400, 500, 600; Fraunces 400, 600
- OpenType: no features set beyond the defaults
- Optical size: left to the browser (font-optical-sizing auto, no opsz set)
- Scale: 14 → 19 → 30 → 44px, no single ratio; display is 5.43× body

## Colour roles
| role | colour | contrast | where |
|---|---|---|---|
| text | #161616 | 18.1:1 on #ffffff | headings, body |
| muted | #666666 | 5.27:1 on #f5f5f5 | secondary text |
| action | #161616 | 18.1:1 on #ffffff | primary button fill, #ffffff text on it (18.1:1) |

Contrast pairs, most text first:
| text | on | ratio | share of text | WCAG |
|---|---|---|---|---|
| #666666 | #f5f5f5 | 5.27:1 | 30% | AA |
| #666666 | #ffffff | 5.74:1 | 28% | AA |
| #161616 | #ffffff | 18.1:1 | 13% | AAA |
| #161616 | #f5f5f5 | 16.6:1 | 7% | AAA |
| #ffffff | #161616 | 18.1:1 | 4% | AAA |
| #ffffff | #2e4262 | 10.14:1 | 3% | AAA |

- Gradients: `linear-gradient(160deg, #22324a, #3c5578)` on cards
- Other scheme: none (no prefers-color-scheme rule, no theme toggle in the CSS)
- Selection: browser default
- Focus ring: 1px auto #005fcc, offset 1px (on 5 of 5 controls the keyboard reached)

## Layout
- Grid: 4 columns, 16px gutters; content runs 120 to 1320px at 1440 (1200px wide, 120px gutters)
- Sections: 3 down the page, median 981px tall, 1 with their own background
- Density: text covers 7% of the first three screens, pictures 0%, the rest (93%) is empty
- Nav: 0 links stay out at every width

| width | columns | display | h1 / h2 | body | nav | side gutter | section padding |
|---|---|---|---|---|---|---|---|
| 390px | 1 | 76px | 76 / 44 | 14px | 0 links | 40px | 24px, scrolls sideways |
| 768px | 4 | 76px | 76 / 44 | 14px | 0 links | 40px | – |
| 1440px | 3 | 76px | 76 / 44 | 14px | 0 links | 120px | – |

## Components
- Inventory: 3 buttons, 2 button styles, 5 links, 11 cards
- Button styles: #161616 / #ffffff, 10px corners, 42px tall, 14px 500 (2); transparent / #161616, 10px corners, 42px tall, 14px 500 (1)
- Corner scale: 10px, 14px, 18px
- Borders: 1px #e2e2e2
- Elevation: 1) 1px ring, 2) 1px ring + 40px soft 35%
- Images: none big enough to have a treatment

| control | rest | hover | press |
|---|---|---|---|
| link, nav | #161616 | no change | same as hover |
| filled, nav | #161616 fill, #ffffff text | fill → #333333 | scale 0.97 |

## Voice
- Tone: short sentences (median 8 words), speaks as we (40%), contractions in 0%, 20% start with a verb, no exclamations, 4.76 letters a word
- Headlines: sentence case, 2–5 words (median 4), no full stops
- Actions: 2 of 2 start with a verb, 3 words typical, sentence case, no end punctuation
- Reference only, the source's own words (never reuse them): "Small boats, long voyages", "See the work", "Read the journal"

## Accessibility
- Contrast: 5% of text is below WCAG AA, worst 3.03:1 (#f6d1ca on #d9482b at 14px)
- Focus: visible on every control the keyboard reached, no skip link
- Reduced motion: 2 rules under prefers-reduced-motion
- Tap targets at 390px: 5 of 8 under 24px, 8 under 44px; the page scrolls sideways
- Structure: nav, footer (no header, main); one h1, heading levels in order

## Motion
- Enter: 260ms cubic-bezier(0.3, 1.35, 0.6, 1), fade, 90px slide, 65ms stagger (exact)
- Moment 1: scales in from 0.06, overshooting, 900ms cubic-bezier(0.2, 1.25, 0.4, 1) (exact) → --taste-moment-1
- Moment 2: 3 items slide 90px left, overshooting, 65ms apart, 260ms cubic-bezier(0.3, 1.35, 0.6, 1) (exact) → --taste-moment-2
- Hover: 160ms ease-out; press scales to 0.97
- Scroll: horizontal scroll: vertical scroll drives a sideways track 1179px long at 0.59× while its section is pinned for 1920px
- Ambient: 2% of the first screen keeps moving after load

## Imagery
How the site uses pictures, its logo, icons and motifs.
- Logo: 84×20 at the left of a 72px top bar
- Treatment: almost no pictures: type and colour carry the page, gradients

## Rules
- White #ffffff fills about 70% of a screen; the navy band takes whole sections, never chips
- Headlines in Fraunces 400 at 44 to 76px, −0.03em; everything else Inter 14 to 19px
- Red #d9482b shows at most twice per screen, on a small mark or a label
- Cards get 18px corners and a 1px #e2e2e2 ring, no drop shadow
- Things arrive with a bounce: 260ms cubic-bezier(0.3, 1.35, 0.6, 1), 65ms apart; one hero piece scales in from 0.06 over 900ms
- At most 1 section per page pins and scrolls sideways

## Avoid
Gradients on text, pill buttons, grey cards on grey, any move longer than 900ms
