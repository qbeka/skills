# skills

Skills for Claude Code and other agents that read `SKILL.md`.

| Skill | What it does |
|---|---|
| [better-extract-taste](better-extract-taste/SKILL.md) | Drop a URL, get its taste back as a SKILL.md an agent builds from, with tokens as CSS variables, Tailwind and JSON: colour roles by share, type, layout at three widths, components, corners, measured motion (curves, springs, smooth scroll, intros, hovers, cursor, page transitions), voice and accessibility, plus a canvas and a proof screen. Blends up to five sites, images or videos. One line: `npx <release .tgz> https://site.com` (below). |
| [smooth-gradients](smooth-gradients/SKILL.md) | Gradients without banding or blocks, on screen and in exported video. Oklab color mixing, dithered canvas and shader rendering, CSS grain, ffmpeg presets, and a checker that measures the final pixels. |

## Install

```bash
git clone https://github.com/qbeka/skills.git
mkdir -p ~/.claude/skills
ln -s "$PWD/skills/smooth-gradients" ~/.claude/skills/smooth-gradients
ln -s "$PWD/skills/better-extract-taste" ~/.claude/skills/better-extract-taste && (cd skills/better-extract-taste/scripts && pnpm install)
```

better-extract-taste also runs on its own, with nothing cloned:

```bash
npx https://github.com/qbeka/skills/releases/download/better-extract-taste-v0.2.0/better-extract-taste-0.2.0.tgz https://site.com
```

Scripts need Python 3 with `numpy` and `Pillow`, Node 18+, and `ffmpeg` for video.
