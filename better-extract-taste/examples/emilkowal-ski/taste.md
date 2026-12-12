# Taste · quiet notebook
site · captured 2026-12-09

Feels: quiet and literate; one narrow column of 16px text, two greys and almost nothing else

## Tokens
```css
:root {
  --taste-ground:   #fdfdfc;                                        /* 93%, page */
  --taste-ink:      #21201c;                                        /* 2%, headings, body */
  --taste-ink-soft: #63635e;                                        /* 2%, secondary text */
  --taste-line:     #e9e9e7;                                        /* 3%, 1px borders */
  --taste-sans:     "Inter", system-ui, sans-serif;                 /* Inter */
  --taste-features: "cv01", "ss03";                                 /* font-feature-settings on body */
  --taste-radius:   8px;                                            /* controls */
  --taste-measure:  692px;                                          /* content width */
  --taste-gap:      8px;                                            /* between items */
  --taste-ease:     var(--taste-spring);                            /* entrances, exact */
  --taste-spring:   linear(0, 0.059, 0.181, 0.321, 0.455, 0.573, 0.671, 0.75, 0.812, 0.86, 0.896, 0.924, 0.944, 0.96, 0.971, 0.979, 0.985, 0.989, 0.992, 0.994, 0.996, 0.997, 0.998, 0.999, 1); /* spring as linear() */
  --taste-enter:    550ms;                                          /* entrance duration */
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
- Enter: 550ms spring (--taste-spring), fade (exact)

## Rules
- Every line is 16/24; hierarchy comes from ink (#21201c titles, #63635e text), never from size or weight above 500
- One left-aligned column 692px wide, centred in the page; nothing breaks out of it, not even media
- Sections sit about 6× the 24px line apart; a title and its one-line description stack with 0 gap
- Links are underlined in --taste-line, 1px, with the text in ink; hover changes nothing but the cursor
- The page fades in once in 550ms on the spring; no stagger, no movement on scroll

## Avoid
Cards, borders around content, icons, images in the flow, colour, bold, centred text, hover motion

## Copy
Lines in this taste's voice for the board's tiles, about an invented brand, never a source's words. Lists split with ;.
- brand: Margin
- headline: Notes on small details
- title: Why the drawer feels heavy
- sentence: A short essay about easing, written slowly and read in one sitting.
- action: Read it
- label: Essay
- actions: Subscribe; All notes
- eyebrow: Recent writing
- intro: I write about the parts of an interface you feel before you see. **Easing, timing and weight** decide whether a drawer **feels heavy or kind**.
- chips: Easing; Springs; Drawers; Toasts
- stats: 24: essays so far; 6 min: average read; 2: posts a month; 1: column of text
- list: Every essay fits one sitting; Demos you can drag yourself; No tracking and no pop-ups; Notes at the end, not in the way
- names: Graphite; Paper; Ink
- products: Margin Notes: Short essays on interface craft; Margin Course: A slow course on motion that feels right
- dialog: Get new essays.; Email; you@inbox.com; One email per essay, nothing else.; Essays = Monthly | Course news = Rarely
