#!/usr/bin/env node
// Plan a gradient before writing it: how many 8-bit levels it has, how wide
// each band will be on screen, and CSS with dense Oklab-sampled stops.
//
//   node css_gradient.mjs --stops "#0b0b1a 0, #2a1f5c 0.6, #5b3fd1 1" \
//        --span 1200 --dpr 2 [--angle 160] [--type linear|radial] [--samples 16]
//
// --span is the CSS length the gradient is stretched over (px). For a
// full-screen hero use the viewport diagonal for angled gradients.

import { makeCurve, oklabToSrgb255, toHex } from './smooth-gradient.js';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') ? 'true' : all[i + 1]]);
    return acc;
  }, []),
);
if (!args.stops) {
  console.error('usage: css_gradient.mjs --stops "#a 0, #b 1" --span PX [--dpr 2] [--angle 180] [--type linear|radial] [--samples 16]');
  process.exit(2);
}

const stops = args.stops.split(/,(?![^(]*\))/).map((s) => {
  const parts = s.trim().split(/\s+(?![^(]*\))/);
  const pos = parts.length > 1 ? parseFloat(parts.at(-1)) : undefined;
  return [parts.length > 1 ? parts.slice(0, -1).join(' ') : parts[0], pos > 1 ? pos / 100 : pos];
});
const samples = parseInt(args.samples ?? '16', 10);
const type = args.type ?? 'linear';
const curve = makeCurve(stops, args.curve ?? 'smooth');

// Band budget: walk the curve at sub-pixel steps and find the widest stretch
// where the rounded 8-bit color does not change. That stretch is a flat band.
const span = parseFloat(args.span ?? '1000');
const dpr = parseFloat(args.dpr ?? '2');
const physical = span * dpr;
const N = Math.ceil(physical * 4);
let prev = oklabToSrgb255(curve(0)).map(Math.round).join();
let run = 0, widest = 0, codes = 1;
for (let i = 1; i <= N; i++) {
  const c = oklabToSrgb255(curve(i / N)).map(Math.round).join();
  if (c === prev) run++;
  else { widest = Math.max(widest, run); run = 0; codes++; prev = c; }
}
widest = Math.max(widest, run);
const bandPx = (widest * physical) / N;

const list = [];
for (let i = 0; i < samples; i++) {
  const t = i / (samples - 1);
  list.push(`${toHex(curve(t))} ${(t * 100).toFixed(2).replace(/\.?0+$/, '')}%`);
}
const head = type === 'radial' ? 'radial-gradient(circle at 50% 50%' : `linear-gradient(${args.angle ?? 180}deg`;

console.log(`distinct colors:  ${codes}`);
console.log(`physical span:    ${physical}px (${span}px x dpr ${dpr})`);
console.log(`widest band:      ${bandPx.toFixed(1)} device px`);
let verdict;
if (bandPx <= 2) verdict = 'OK: bands are 2px or less, CSS alone is fine.';
else if (bandPx <= 6) verdict = 'RISK: visible on large or dark areas. Add the grain overlay, or paint with smooth-gradient.js.';
else verdict = 'WILL BAND: CSS cannot fix this. Paint with smooth-gradient.js (dithered canvas) or a dithered shader.';
console.log(`verdict:          ${verdict}`);
console.log('');
console.log(`background: ${head},\n  ${list.join(',\n  ')});`);
