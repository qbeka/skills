---
name: great-wave-taste
description: "Build UI in the great wave taste (great-wave.jpg: a woodblock print; flat cream paper, two Prussian blues doing all the drawing, and one curve that owns the page). Use for any page, component, screen or restyle that should look and move like it: hold its tokens, type scale, rules and motion."
---

# great wave

Measured from great-wave.jpg. Before writing UI:
1. Paste tokens.css (or the :root block below and its Load link) into the global stylesheet, or use tailwind.config.js.
2. Set every text style from the Type table, every colour from a token, every duration and curve from Motion.
3. Hold each Rule and Avoid. Where this file is silent, choose the plainer option that keeps its numbers.
4. Never bring in the source's name, words, logo or pictures.

Feels: a woodblock print; flat cream paper, two Prussian blues doing all the drawing, and one curve that owns the page

## Tokens
```css
:root {
  --taste-ground:   #f8f0da;                           /* 50%, largest field */
  --taste-ink:      #274462;                           /* 11%, marks, lettering */
  --taste-accent:   #42647f;                           /* 8%, colour fields */
  --taste-accent-2: #ead8b7;                           /* 8%, colour fields */
  --taste-tone:     #e0e3d4;                           /* 8%, midtones */
  --taste-tone-2:   #c4c0b1;                           /* 7%, midtones */
  --taste-tone-3:   #7b868a;                           /* 7%, midtones */
  --taste-serif:    "Shippori Mincho", Georgia, serif; /* chosen by eye for the cartouche lettering */
  --taste-radius:   0px;                               /* added by hand */
}
```

Load: `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@400;600&display=swap">`

## Rules
- Cream #f8f0da is the paper and covers about half of every screen; nothing sits on white
- Two blues draw everything: #274462 for outlines and lettering, #42647f for filled fields
- Shapes are flat fills with a 2px #274462 outline; no gradients, no shadows, corners at 0
- Titles sit in a cartouche: a 1px framed block, 12px inset, in the top-left corner
- 1 sweeping curve per screen carries the motion; everything else stays still and square

## Avoid
White, black, shadows, gradients, rounded cards, more than 1 ornament per screen, sans-serif headings

## Copy
- headline: Ink rising over cream
- title: Three boats under the crest
- sentence: Blue does all the drawing while the paper stays flat and warm.
- action: View print
- label: Woodblock
