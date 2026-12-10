---
name: harbour-paper-taste
description: "Build UI in the harbour paper taste (site: warm paper, serif headlines and cards that land with a small bounce). Use for any page, component, screen or restyle that should look and move like it: hold its tokens, type scale, rules and motion."
---

# harbour paper

Measured from site. Before writing UI:
1. Paste tokens.css (or the :root block below and its Load link) into the global stylesheet, or use tailwind.config.js.
2. Set every text style from the Type table, every colour from a token, every duration and curve from Motion.
3. Hold each Rule and Avoid. Where this file is silent, choose the plainer option that keeps its numbers.
4. Never bring in the source's name, words, logo or pictures.

Feels: warm paper, serif headlines and cards that land with a small bounce

## Tokens
```css
:root {
  --taste-ground:      #f4f0e8;                               /* 27%, page */
  --taste-surface:     #fffdf8;                               /* 3%, cards, panels */
  --taste-band:        #22324a;                               /* 63%, inverted sections */
  --taste-ink:         #1c1a16;                               /* 1%, headings, body */
  --taste-ink-soft:    #6b655a;                               /* 1%, secondary text */
  --taste-line:        #ddd5c6;                               /* 1%, 1px borders */
  --taste-accent:      #d9482b;                               /* 2%, fills */
  --taste-accent-2:    #2e4262;                               /* 3%, fills */
  --taste-sans:        "Inter", system-ui, sans-serif;        /* Inter */
  --taste-display:     "Fraunces", Georgia, serif;            /* Fraunces */
  --taste-radius:      10px;                                  /* controls */
  --taste-radius-card: 18px;                                  /* cards, media */
  --taste-shadow:      rgb(221, 213, 198) 0px 0px 0px 1px;    /* 1px ring */
  --taste-measure:     1200px;                                /* content width */
  --taste-section:     72px;                                  /* between sections */
  --taste-gap:         28px;                                  /* between items */
  --taste-hover:       160ms ease-out;                        /* hover and state changes */
  --taste-ease:        cubic-bezier(0.3, 1.35, 0.6, 1);       /* entrances, exact */
  --taste-enter:       260ms;                                 /* entrance duration */
  --taste-stagger:     65ms;                                  /* between siblings */
  --taste-moment-1:    900ms cubic-bezier(0.2, 1.25, 0.4, 1); /* scales in from 0.06, overshooting */
  --taste-moment-2:    260ms cubic-bezier(0.3, 1.35, 0.6, 1); /* 3 items slides 90px left, overshooting, 65ms apart */
}
```

## Type
| role | face | weight | size/line | tracking |
|---|---|---|---|---|
| display | Fraunces | 400 | 76/74 | −0.03em |
| heading | Fraunces | 400 | 44/46 | −0.02em |
| body | Inter | 400 | 14/22 | 0 |
| label | Inter | 500 | 12/12 | 0.08em, caps |

Load: `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:wght@400;500&family=Inter:wght@400;500&display=swap">`

## Shape and space
- Radius 10px on controls, 18px on cards and media
- Raised: 1px ring (--taste-shadow)
- Sections 72px apart, gaps 28px, content 1200px wide

## Motion
- Enter: 260ms cubic-bezier(0.3, 1.35, 0.6, 1), fade, 90px slide, 65ms stagger (exact)
- Moment 1: scales in from 0.06, overshooting, 900ms cubic-bezier(0.2, 1.25, 0.4, 1) (exact) → --taste-moment-1
- Moment 2: 3 items slides 90px left, overshooting, 65ms apart, 260ms cubic-bezier(0.3, 1.35, 0.6, 1) (exact) → --taste-moment-2
- Hover: 160ms ease-out; press scales to 0.97
- Scroll: horizontal scroll: vertical scroll drives a sideways track 1179px long at 0.59× while its section is pinned for 1920px
- Ambient: 1% of the first screen keeps moving after load

## Rules
- Paper #f4f0e8 fills about 70% of a light screen; the navy band takes whole sections, never chips
- Headlines in Fraunces 400 at 44 to 76px, −0.03em; everything else Inter 14 to 19px
- Red #d9482b shows at most twice per screen, on a small mark or a label
- Cards get 18px corners and a 1px #ddd5c6 ring, no drop shadow
- Things arrive with a bounce: 260ms cubic-bezier(0.3, 1.35, 0.6, 1), 65ms apart; one hero piece scales in from 0.06 over 900ms
- At most 1 section per page pins and scrolls sideways

## Avoid
Gradients on text, pill buttons, grey cards on grey, any move longer than 900ms

## Copy
- headline: Charts for calm water
- title: Plans that hold in rough weather
- sentence: Each release lands quietly, with notes kept beside the work for whoever sails next.
- action: Plot a course
- label: Logbook
