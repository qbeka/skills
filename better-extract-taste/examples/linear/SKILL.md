---
name: midnight-ledger-taste
description: "Build UI in the midnight ledger taste (precise and nocturnal; near-black ground, two inks, light-lifted panels and motion that settles rather than bounces). Use for any page, component, screen or restyle that should look and move like it: hold its tokens, type scale, rules and motion."
---

# midnight ledger

Measured from linear.app. Before writing UI:
1. Paste tokens.css (or the :root block below and its Load link) into the global stylesheet, or use tailwind.config.js.
2. Set every text style from the Type table, every colour from a token, every duration and curve from Motion.
3. Compose pages like the Page outline: its top bar, its order of sections, how each one is painted, aligned and boxed.
4. Hold each Rule and Avoid. Where this file is silent, choose the plainer option that keeps its numbers.
5. Never bring in a source's name, words, logo or pictures.

Feels: precise and nocturnal; near-black ground, two inks, light-lifted panels and motion that settles rather than bounces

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
  --taste-ground:      #08090a;                                        /* 72%, page */
  --taste-surface:     #101112;                                        /* 14%, cards, panels */
  --taste-band:        #ffffff;                                        /* 10%, inverted sections */
  --taste-ink:         #f7f8f8;                                        /* 2%, headings, body */
  --taste-ink-soft:    #8a8f98;                                        /* 1%, secondary text */
  --taste-line:        rgba(255, 255, 255, 0.08);                      /* 1%, 1px borders */
  --taste-sans:        "Inter", system-ui, sans-serif;                 /* Inter */
  --taste-mono:        "JetBrains Mono", ui-monospace, monospace;      /* Berkeley Mono → JetBrains Mono */
  --taste-features:    "cv01", "ss03";                                 /* font-feature-settings on body */
  --taste-radius:      999px;                                          /* controls */
  --taste-radius-card: 20px;                                           /* cards, media */
  --taste-shadow:      rgba(255, 255, 255, 0.14) 0px 0px 0px 1px, rgba(0, 0, 0, 0.3) 0px 0.5px 1px 1px; /* 1px ring 14% + 1px soft 30% */
  --taste-measure:     1250px;                                         /* content width */
  --taste-section:     128px;                                          /* between sections */
  --taste-gap:         8px;                                            /* between items */
  --taste-hover:       100ms ease;                                     /* hover and state changes */
  --taste-ease:        cubic-bezier(0.455, 0.03, 0.515, 0.955);        /* entrances, exact */
  --taste-enter:       700ms;                                          /* entrance duration */
  --taste-stagger:     200ms;                                          /* between siblings */
  --taste-moment-1:    1600ms cubic-bezier(0.23, 1, 0.32, 1);          /* 2 items rises 48px, unblurs from 6px */
  --taste-moment-2:    1000ms cubic-bezier(0.25, 0.1, 0.25, 1);        /* 9 items rises 20px */
}
```

## Type
| role | face | weight | size/line | tracking |
|---|---|---|---|---|
| display | Inter | 590 | 44/44 | −0.01em |
| heading | Inter | 590 | 32/40 | −0.005em |
| body | Inter | 400 | 18/28 | 0 |
| small | Inter | 400 | 15/24 | 0 |
| label | JetBrains Mono (for Berkeley Mono) | 400 | 12/17 | 0, caps |

Load: `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400..600&family=JetBrains+Mono:wght@400;500&display=swap">`

## Shape and space
- Radius pill on controls, 20px on cards and media; pills for tags
- Raised: 1px ring 14% + 1px soft 30% (--taste-shadow); blur(8px) on overlays
- Sections 128px apart, gaps 8px, content 1250px wide

## Motion
- Enter: 700ms cubic-bezier(0.455, 0.03, 0.515, 0.955), fade, 200ms stagger (exact)
- Moment 1: 2 items rises 48px, unblurs from 6px, 1600ms cubic-bezier(0.23, 1, 0.32, 1) (exact) → --taste-moment-1
- Moment 2: 9 items rises 20px, 1000ms cubic-bezier(0.25, 0.1, 0.25, 1) (exact) → --taste-moment-2
- Hover: 100ms ease; press scales to 0.972
- Scroll: y 40 → 0 on a CSS scroll timeline
- Loop: fades in, 1000ms ease on opacity, runs on its own

## Copy
- brand: Lantern
- headline: Ship the quiet release
- title: Every issue in its lane
- sentence: Triage, sprints and notes line up before the first standup of the week.
- action: Open sprint
- label: Backlog
- actions: Book a walkthrough; Changelog
- eyebrow: Teams run Lantern for
- intro: Lantern keeps the week legible. **Triage takes minutes**, sprints close when they should and **every note stays** with the issue it explains.
- chips: Issues; Sprints; Notes; Insights
- stats: 4×: faster triage; 40ms: to open any issue; 9K: teams on Lantern; 99.99%: uptime last year
- list: Keyboard first, mouse optional; Sprints that roll over on their own; Notes threaded with the issue; Sync with your repo in one step
- names: Midnight; Slate; Signal
- products: Lantern Plan: Roadmaps that stay true to the work underneath; Lantern Notes: Specs and decisions beside the issue
- dialog: Invite your team.; Work email; ada@northbeam.dev; They join as members.; Member = Free | Admin = Billing | Guest = One project
