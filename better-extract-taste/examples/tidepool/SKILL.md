---
name: harbour-light-taste
description: "Build UI in the harbour light taste (clean white pages, serif headlines and cards that land with a small bounce). Use for any page, component, screen or restyle that should look and move like it: hold its tokens, type scale, rules and motion."
---

# harbour light

Measured from site. Before writing UI:
1. Paste tokens.css (or the :root block below and its Load link) into the global stylesheet, or use tailwind.config.js.
2. Set every text style from the Type table, every colour from a token, every duration and curve from Motion.
3. Compose pages like the Page outline: its top bar, its order of sections, how each one is painted, aligned and boxed.
4. Hold each Rule and Avoid. Where this file is silent, choose the plainer option that keeps its numbers.
5. Never bring in a source's name, words, logo or pictures.

Feels: clean white pages, serif headlines and cards that land with a small bounce

## Rules
- White #ffffff fills about 70% of a screen; the navy band takes whole sections, never chips
- Headlines in Fraunces 400 at 44 to 76px, −0.03em; everything else Inter 14 to 19px
- Red #d9482b shows at most twice per screen, on a small mark or a label
- Cards get 18px corners and a 1px #e2e2e2 ring, no drop shadow
- Things arrive with a bounce: 260ms cubic-bezier(0.3, 1.35, 0.6, 1), 65ms apart; one hero piece scales in from 0.06 over 900ms
- At most 1 section per page pins and scrolls sideways

## Avoid
Gradients on text, pill buttons, grey cards on grey, any move longer than 900ms

## Tokens
```css
:root {
  --taste-ground:      #ffffff;                               /* 32%, page */
  --taste-surface:     #f5f5f5;                               /* 1%, cards, panels */
  --taste-band:        #22324a;                               /* 56%, inverted sections */
  --taste-ink:         #161616;                               /* 1%, headings, body */
  --taste-ink-soft:    #666666;                               /* 1%, secondary text */
  --taste-line:        #e2e2e2;                               /* 1%, 1px borders */
  --taste-accent:      #d84a2d;                               /* 4%, fills */
  --taste-accent-2:    #2e4262;                               /* 5%, fills */
  --taste-sans:        "Inter", system-ui, sans-serif;        /* Inter */
  --taste-display:     "Fraunces", Georgia, serif;            /* Fraunces */
  --taste-radius:      10px;                                  /* controls */
  --taste-radius-card: 18px;                                  /* cards, media */
  --taste-shadow:      rgb(226, 226, 226) 0px 0px 0px 1px;    /* 1px ring */
  --taste-measure:     1200px;                                /* content width */
  --taste-section:     72px;                                  /* between sections */
  --taste-gap:         28px;                                  /* between items */
  --taste-hover:       160ms ease-out;                        /* hover and state changes */
  --taste-ease:        cubic-bezier(0.3, 1.35, 0.6, 1);       /* entrances, exact */
  --taste-enter:       260ms;                                 /* entrance duration */
  --taste-stagger:     65ms;                                  /* between siblings */
  --taste-moment-1:    900ms cubic-bezier(0.2, 1.25, 0.4, 1); /* scales in from 0.06, overshooting */
  --taste-moment-2:    260ms cubic-bezier(0.3, 1.35, 0.6, 1); /* 4 items slides 90px left, overshooting, 65ms apart */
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

## Look
- Layout: 4-column grid, 16px gutters, rows of 6 equal items 20px apart, about 23 words a screen (sparse)
- Imagery: almost no pictures: type and colour carry the page, gradients
- Components: text links, filled buttons at 10px, 42px tall, cards with 18px corners and a soft shadow, hairline 1px dividers
- Voice: short sentences (median 8 words), sentence-case headings, speaks as we (40%), no exclamation marks

## Shape and space
- Radius 10px on controls, 18px on cards and media
- Raised: 1px ring (--taste-shadow)
- Sections 72px apart, gaps 28px, content 1200px wide

## Motion
- Enter: 260ms cubic-bezier(0.3, 1.35, 0.6, 1), fade, 90px slide, 65ms stagger (exact)
- Moment 1: scales in from 0.06, overshooting, 900ms cubic-bezier(0.2, 1.25, 0.4, 1) (exact) → --taste-moment-1
- Moment 2: 4 items slides 90px left, overshooting, 65ms apart, 260ms cubic-bezier(0.3, 1.35, 0.6, 1) (exact) → --taste-moment-2
- Hover: 160ms ease-out; press scales to 0.97
- Scroll: horizontal scroll: vertical scroll drives a sideways track 1179px long at 0.59× while its section is pinned for 1920px
- Ambient: 2% of the first screen keeps moving after load

## Copy
- brand: Tidepool
- headline: Charts for calm water
- title: Plans that hold in rough weather
- sentence: Each release lands quietly, with notes kept beside the work for whoever sails next.
- action: Plot a course
- label: Logbook
- actions: Read the log; All charts
- eyebrow: Crews use Tidepool for
- intro: A good plan reads like a chart. Tidepool keeps **every decision on the map** and the notes **beside the work**, so the next crew can sail without asking.
- chips: Charts; Logbook; Tides; Crew
- stats: 14: harbours charted; 3 min: to plot a course; 98%: plans kept on time; 6: crews aboard
- list: Notes pinned to the step they explain; Plans that bend without breaking; One log for every release; A calm view of what is next
- names: Harbour; Kelp; Sand
- products: Tidepool Charts: Plans drawn as routes, not lists; Tidepool Log: Release notes written as you go
- dialog: Plot a new course.; Destination; Spring release; The crew sees it when you save.; Calm = 2 weeks | Brisk = 1 week | Storm = 3 days
