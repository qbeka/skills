# skills

Skills for Claude Code and other agents that read `SKILL.md`.

| Skill | What it does |
|---|---|
| [smooth-gradients](smooth-gradients/SKILL.md) | Gradients without banding or blocks, on screen and in exported video. Oklab color mixing, dithered canvas and shader rendering, CSS grain, ffmpeg presets, and a checker that measures the final pixels. |

## Install

```bash
git clone https://github.com/qbeka/skills.git
mkdir -p ~/.claude/skills
ln -s "$PWD/skills/smooth-gradients" ~/.claude/skills/smooth-gradients
```

Scripts need Python 3 with `numpy` and `Pillow`, Node 18+, and `ffmpeg` for video.
