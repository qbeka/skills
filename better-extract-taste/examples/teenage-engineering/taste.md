# Taste · grey tiles black band
site · captured 2026-12-09

Feels: an industrial catalogue; a black band of thin lowercase type over pale grey tiles where the objects do the talking

## Tokens
```css
:root {
  --taste-ground: #d3d4d7;                              /* 59%, page */
  --taste-band:   #000000;                              /* 35%, inverted sections */
  --taste-ink:    #272727;                              /* 6%, headings, body */
  --taste-sans:   "Inter Tight", system-ui, sans-serif; /* Univers TE20 → Inter Tight */
  --taste-radius: 9px;                                  /* controls */
  --taste-gap:    22px;                                 /* between items */
  --taste-hover:  200ms ease-in;                        /* added by hand */
}
```

## Type
| role | face | weight | size/line | tracking |
|---|---|---|---|---|
| body | Inter Tight (for Univers TE20) | 100 | 16/24 | 0 |

Load: `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@100;300;400;500&display=swap">`

## Shape and space
- Radius 9px on controls
- No drop shadows
- gaps 22px

## Rules
- One thin grotesk only: weight 100 for text, 300 for headings, never above 400
- Navigation is lowercase, 26px, white on black, each item a 1px line icon plus 3 small sub-links beneath
- Content lives on #d3d4d7 tiles that butt together with 3px black gutters; the black ground shows only there
- Tiles carry a single drawn object and a 16px thin number in the top-right corner, nothing else
- Notices are thin caps, centred, 3 lines at most; hover is 200ms ease-in and nothing else moves

## Avoid
Colour, bold, drop shadows on interface, pills, gradients on UI, sentence-case navigation, photos with backgrounds

## Copy
Lines in this taste's voice for the board's tiles, about an invented brand, never a source's words. Lists split with ;.
- brand: oddment
- headline: desk unit, grey
- title: pocket sampler, second run
- sentence: one dial, four tracks and a speaker you can hear across the room.
- action: add to cart
- label: instruments
- actions: specs; all products
- eyebrow: in the catalogue
- intro: every object does **one job well**. a dial you can find without looking, a case you can drop, and **a speaker that fills a room**.
- chips: instruments; audio; cases; parts
- stats: 4: tracks; 12 h: battery; 190 g: total weight; 1: dial
- list: aluminium case, anodised; usb-c power and sync; replaceable battery; lifetime firmware updates
- names: grey; orange; black
- products: ob-4: a speaker you carry by its handle; po-12: a sampler the size of a calculator
- dialog: choose a finish.; colour; grey; ships in two days.; grey = in stock | orange = in stock | black = sold out
