---
description: Research, script and plan one explainer or original fiction video (unified Three.js 2D or 3D people in 3D environments + offline geoMap), ending with a validated videos/<channel>/<slug>/script.json
argument-hint: "<topic>" [--fiction] [--channel <id>] [--voice <engine>:<id>] [--format 9:16|16:9] [--duration <seconds>] [--structure story|explainer|top-n|versus|mystery|then-vs-now] [--camera one-take|one-take-cuts|scenes] [--characters 2d|3d|cutout] | --resume <slug>
---

Arguments: `$ARGUMENTS`

Always ask the owner **"Which channel is this video for?"** first (channels from `channels/`, default from `channels/index.json` listed first) unless `--channel <id>` or `--resume` was passed or only one channel exists. Then always ask **"How should the camera move?"** (One-take, One-take with a few cuts, Separate scenes) with the option that suits this story recommended first and why, unless `--resume` or `--camera` was passed. Every story gets all three, indoors or outdoors, in 9:16 and 16:9. Never make a one-take the owner didn't pick. In the same prompt ask the story type, **Aspect ratio** — "Which screen shape should the video use?" (**9:16 — vertical Short** recommended, or **16:9 — landscape**) unless `--format` was passed — and **"Which voice should narrate this video?"** with the channel's default voice from its `channel.json` first, marked (Recommended), unless `--voice` was passed. Right after that, for one-takes too, ask **"What should the people look like?"** (3D characters recommended, 2D characters, 2D with cutout photo heads for documentaries) unless `--resume` or `--characters` was passed; the skill says what changes for a place that is dug, flooded or broken, and for the illustrated look. The other questions follow in the skill's order.

Read `.agents/skills/make-video/SKILL.md` and follow it as the coordinator. Word every question and option the way the skill shows (a short plain label plus a one- or two-sentence description of what the owner gets), using these arguments as the topic (or `--resume <slug>`).

In Claude Code, run each role as a subagent with the Agent tool: `subagent_type` is the role name (`researcher`, `scriptwriter`, `script-auditor`, `art-director`, `scene-director`, `world-director`, `visual-auditor`, `scene-reviewer`, `publisher`, `audio-engineer`). They are defined in `.claude/agents/`.
