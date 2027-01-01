---
description: Research, script and plan one explainer video (Three.js 2D or 3D people in 3D environments + geoMap), ending with a validated videos/<channel>/<slug>/script.json
---

Ask the owner for the topic if they didn't give one (or a slug to resume). Then ask **"Which channel is this video for?"** with `ask_question` (folders in `channels/`, the default from `channels/index.json` first) unless `--channel <id>` or `--resume` was passed or only one channel exists. Then ask **"Which voice should narrate this video?"** (the channel's default voice from its `channel.json` first, marked Recommended) unless `--voice` was passed. Then ask **Aspect ratio** — "Which screen shape should the video use?" (**9:16 — vertical Short** recommended, or **16:9 — landscape**) unless `--resume` or `--format` was explicitly passed.

Then read `.agents/skills/make-video/SKILL.md` and follow it as the coordinator. Word every question and option the way the skill shows (a short plain label plus a one- or two-sentence description of what the owner gets). Run each role by reading its file in `.claude/agents/` (as a subagent if you can, otherwise yourself), exactly as the skill describes.
