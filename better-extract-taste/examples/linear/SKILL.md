---
name: linear-app-taste
description: "Design in the spirit of linear.app (precise and nocturnal; near-black ground, two inks, light-lifted panels and motion that settles rather than bounces). Use for any page, component, screen or restyle that should look and move like it: hold its tokens, type scale, rules and motion."
---

# linear.app

The design philosophy of linear.app, and the system it is built with, measured from the live site. Design your own product in its spirit:
1. Read the Philosophy: it says why the site looks the way it does. Keep those reasons, in your product's own words and content.
2. Paste tokens.css (or the :root block below and its Load link) into the global stylesheet, or use tailwind.config.js.
3. Set every text style from the Type table, every colour from a token, every duration and curve from Motion.
4. Compose pages like the Page outline and use pictures, icons and motifs as Imagery says.
5. Hold each Rule and Avoid. Where this file is silent, choose the plainer option that keeps its numbers.
6. Never take the site's name, logo, words or pictures: write your own and draw or shoot your own.

Feels: precise and nocturnal; near-black ground, two inks, light-lifted panels and motion that settles rather than bounces

## Philosophy
- No accent: a #08090a ground, #f7f8f8 ink and greys carry everything, so the content is the colour
- Sections are told apart by ground (#08090a, #101112 and #ffffff), with one soft shadow to lift
- 2 faces, Inter and Berkeley Mono, at weights 400/510/590; size from 12 to 72px makes the hierarchy, headlines set tight
- Two-part headlines: the claim in ink, then the explanation in the same size at 100% ink
- Pill corners on controls, 8px on cards and pictures, 1px hairlines where boxes need an edge
- Imagery: several pictures (34) with square corners, drawn icons (335 SVG), gradients, frosted overlays
- 128px between sections inside a 1330px column, 8px between items
- Motion is quick: 100ms hovers, 1000ms entrances

## Signature moves
1. Stylistic alternates on the body face: "cv01", "ss03"
2. Two-sentence headlines (5 of 7): a statement, then a second line that explains
3. Small all-caps labels in mono, 12px
4. Pill-shaped controls, 8px cards
5. A narrow reading measure: 48 characters a line

## Rules
- Headings come in two inks: the claim in #f7f8f8, its follow-on in #8a8f98, same size and weight
- Headings at weight 590 with slight negative tracking, 44px at most; body 18/28 at 400 in ink-soft; nothing bolder
- Panels are lifted by a 1px rgba(255,255,255,.08) line on #101112 with 20px radius, never by shadow or glow
- Controls are pills: primary #f7f8f8 with ground-coloured text, secondary a 1px line; 100ms ease on hover
- Eyebrows are 12px mono caps at ink-soft, about 1 per section, set above the heading
- Content fades in at 700ms cubic-bezier(.455,.03,.515,.955), 200ms apart, top to bottom

## Avoid
Colour beyond tiny status marks, gradients, glows, drop shadows, square buttons, centred hero copy, bold

## Tokens
```css
:root {
  --taste-ground: #08090a; /* 81%, page */
  --taste-surface: #101112; /* 8%, cards, panels */
  --taste-band: #ffffff; /* 7%, inverted sections */
  --taste-ink: #f7f8f8; /* 2%, headings, body */
  --taste-ink-soft: #8a8f98; /* 1%, secondary text */
  --taste-line: rgba(255, 255, 255, 0.08); /* 1%, 1px borders */
  --taste-sans: "Inter", system-ui, sans-serif; /* Inter */
  --taste-mono: "JetBrains Mono", ui-monospace, monospace; /* Berkeley Mono → JetBrains Mono */
  --taste-features: "cv01", "ss03"; /* font-feature-settings on body */
  --taste-radius: 999px; /* controls */
  --taste-radius-card: 8px; /* cards, media */
  --taste-shadow: rgba(255, 255, 255, 0.14) 0px 0px 0px 1px, rgba(0, 0, 0, 0.3) 0px 0.5px 1px 1px; /* 1px ring 14% + 1px soft 30% */
  --taste-measure: 1330px; /* content width */
  --taste-section: 128px; /* between sections */
  --taste-gap: 8px; /* between items */
  --taste-hover: 100ms ease; /* hover and state changes */
  --taste-ease: cubic-bezier(0.25, 0.1, 0.25, 1); /* entrances, exact */
  --taste-enter: 1000ms; /* entrance duration */
  --taste-rise: 20px; /* entrance travel */
  --taste-moment-1: 500ms ease-in-out; /* fades in */
  --taste-moment-2: 1400ms cubic-bezier(0.23, 1, 0.32, 1); /* rises 32px */
}
```

## Type
| role | face | weight | size/line | tracking |
|---|---|---|---|---|
| title | Inter | 510 | 72/72 | −0.02em |
| display | Inter | 590 | 44/44 | −0.01em |
| heading | Inter | 590 | 32/40 | −0.005em |
| body | Inter | 400 | 18/28 | 0 |
| small | Inter | 400 | 15/24 | 0 |
| label | JetBrains Mono (for Berkeley Mono) | 400 | 12/17 | 0, caps |

Load: `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400..600&family=JetBrains+Mono:wght@400;500&display=swap">`

## Page outline
Top bar: 72px static bar, see-through with blur(20px), 1px line #ffffff at 8% line below; logo left; on the right 7 text links (2 opening a menu), a button filled #e5e5e6 (buttons 32px, pill)
Sections, top to bottom (height, what paints it, how the words sit, then its boxes and pictures):
1. 1123px on the ground, an inset 1305px panel with 0px corners; left-aligned: 44px display headline (590) → one button: #e5e5e6 (40px, pill); 3 boxes, 2 a row, 188×103, 45px apart, 0px corners
2. 1086px on the ground; left-aligned: 32px heading headline (590), its second part in ink-soft #8a8f98; 4 boxes in a row, 285×174, 63px apart, 0px corners; 3 cards in a row, 442×435, 1px apart, 0px corners, ground #08090a; each holds a 18px body two-tone title, an arrow button and a picture inside (flat blocks in near-black)
3. 1046px on the ground; left-aligned: 32px heading headline (590), its second part in ink-soft #8a8f98; 4 pictures, the biggest 886×633, 886px wide, under the words (flat blocks in near-black)
4. 487px on #e6eeff, an inset 870px panel with 0px corners; centred, text left, picture right: 32px heading headline (400); one picture, 593×593, 593px wide, right of the words (flat blocks in white and near-black)
5. 967px on the ground; left-aligned: 32px heading headline (590), its second part in ink-soft #8a8f98; 2 photo cards in a row, 663×554, 1px apart, 0px corners; each holds a 18px body two-tone title, an arrow button and a photo behind the words (flat blocks in near-black)
6. 1046px on the ground; left-aligned: 32px heading headline (590), its second part in ink-soft #8a8f98; 2 photo cards in a row, 663×633, 1px apart, 0px corners; each holds a 18px body two-tone title and a photo behind the words
7. 575px on the ground; left-aligned: 32px heading headline (590); 3 boxes in a row, 443×139, touching, 0px corners
8. 1040px on the ground; centred: 72px title headline (510) → one button: #e5e5e6 (40px, pill); one picture, 1187×1187, 1187px wide, overlapping the words

## Imagery
- Logo: 87×22 at the left of a 72px top bar ("Linear")
- Icons: line glyphs at 1.5px stroke, round caps
- Treatment: several pictures (34) with square corners, drawn icons (335 SVG), gradients, frosted overlays

## Type detail
- OpenType: "cv01", "ss03" on display, heading, body, small, title; "cv01", "ss02" on label
- Measure: running text sets 48 characters a line (48–106), 332px wide

## Colour roles
| role | colour | contrast | where |
|---|---|---|---|
| text | #f7f8f8 | 18.73:1 on #08090a | headings, body |
| muted | #8a8f98 | 6.13:1 on #08090a | secondary text |
| action | #e5e5e6 | 13.56:1 on #1b1c1d | primary button fill, #08090a text on it (15.83:1) |

- Gradients: `linear-gradient(-4.24deg, #08090a 36.73%, rgba(0, 0, 0, 0) 70.47%)` on sections; `linear-gradient(180deg, rgba(11, 11, 11, 0.8) 0%, rgba(11, 11, 11, 0.76) 100%)` on details
- Light scheme: switched by a [data-theme=light] toggle; tokens below
- Selection: #ffffff on #555fbb
- Focus ring: 1px solid #5e69d1, offset 2px (on 5 of 5 controls the keyboard reached)

```css
/* light scheme, measured by switching the [data-theme=light] toggle */
:root[data-theme=light] {
  --taste-ground: #ffffff;
  --taste-ink: #282a30;
  --taste-ink-soft: #6f6e77;
  --taste-line: rgba(0, 0, 0, 0.08);
}
```

## Layout
- Grid: 2 columns, 1px gutters; content runs 55 to 1385px at 1440 (1330px wide, 55px gutters)
- Breakpoints in the CSS: 640, 768, 1024, 1280px, desktop-first (max-width); 12 container queries
- Sections: 8 down the page, median 1046px tall, none with their own background
- Nav: 7 links at 1440px fold into a menu button at 390px and 768px

| width | columns | display | h1 / h2 | body | nav | side gutter | section padding |
|---|---|---|---|---|---|---|---|
| 390px | 2 | 24px | 24 / 20 | 15px | menu button + 3 links | 31px | 64px |
| 768px | 2 | 44px | 44 / 32 | 18px | menu button + 3 links | 32px | 48px |
| 1440px | 3 | 44px | 44 / 32 | 15px | 7 links | 55px | 128px |

## Components
- Button styles: #1b1c1d / #959597, pill, 28px tall, 12px 510 (3); #1b1c1d / #e3e4e6, pill, 28px tall, 12px 510 (3); #e5e5e6 / #08090a / 1px #e5e5e6, pill, 40px tall, 15px 510 (2); #ffffff at 5% / #f7f8f8, pill, 40px tall, 15px 510 (2)
- Tabs: 4; the selected one has text #e3e4e6, underline #e3e4e6
- Borders: 1px #ffffff at 8%, 1px #23252a, 1px #e5e5e6, 1px #ffffff at 2%
- Elevation: 1) 2px ring, 2) 1px ring 14% + 1px soft 30%, 3) 2px soft 1% + 2px soft 4% + 1px soft 7% + 1px soft 8%, 4) 1px ring 60% + 4px soft 10%
- Images: 9 pictures, 1:1 (3), 3:2 (2), 4:3 (2), shown whole, 0px corners, no filters

| control | rest | hover | press |
|---|---|---|---|
| link, nav | #8a8f98 | text → #f7f8f8, fill → #ffffff at 8%, border → #f7f8f8 | same as hover |
| filled, nav | #e5e5e6 fill, #08090a text, 1px solid #e5e5e6 | fill → #ffffff | scale 0.972 |
| filled | #e5e5e6 fill, #08090a text, 1px solid #e5e5e6 | fill → #ffffff | scale 0.972 |

## Shape and space
- Radius pill on controls, 8px on cards and media
- Raised: 1px ring 14% + 1px soft 30% (--taste-shadow); blur(8px) on overlays
- Sections 128px apart, gaps 8px, content 1330px wide

## Motion
- Enter: 1000ms cubic-bezier(0.25, 0.1, 0.25, 1), fade, 20px rise (exact)
- Moment 1: fades in, 500ms ease-in-out (exact) → --taste-moment-1
- Moment 2: rises 32px, 1400ms cubic-bezier(0.23, 1, 0.32, 1) (exact) → --taste-moment-2
- Hover: 100ms ease; press scales to 0.972
- Page transitions: view transitions; the new page is in place 49ms after the click
- Scroll: y 40 → 0 on a CSS scroll timeline
- Loop: fades in, 1000ms ease on opacity, runs on its own

## Voice
- Tone: medium sentences (median 11 words), talks to you (26%), contractions in 15%, 15% start with a verb, no exclamations, 5.19 letters a word
- Headlines: sentence case, 6–13 words (median 8), 5 of 7 are two sentences, 5 end with a full stop
- Actions: 3 of 11 start with a verb, 2 words typical, sentence case, no end punctuation, 4 carry an arrow or icon
