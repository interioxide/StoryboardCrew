---
description: Research, script and plan one explainer or original fiction video (unified Three.js 2D or 3D people in 3D environments + offline geoMap), ending with a validated videos/<channel>/<slug>/script.json
argument-hint: "<topic>" [--fiction] [--channel <id>] [--voice <engine>:<id>] [--format 9:16|16:9] [--duration <seconds>] [--structure story|explainer|top-n|versus|mystery|then-vs-now] [--camera one-take|one-take-cuts|scenes] [--characters 2d|3d] | --resume <slug>
---

Arguments: `$ARGUMENTS`

Always ask the owner **"Which channel is this video for?"** first (channels from `channels/`, default from `channels/index.json` listed first) unless `--channel <id>` or `--resume` was passed or only one channel exists. Then ask **"Which voice should narrate this video?"** with the channel's default voice from its `channel.json` first, marked (Recommended), unless `--voice` was passed. Then ask **Aspect ratio** — "Which screen shape should the video use?" (**9:16 — vertical Short** recommended, or **16:9 — landscape**) unless `--resume` or `--format` was explicitly passed. After the story structure, always ask **"How should the camera move?"** (One-take, One-take with a few cuts, Separate scenes) with the option that suits this story recommended first and why, unless `--resume` or `--camera` was passed. Every story gets all three, indoors or outdoors, in 9:16 and 16:9. Never make a one-take the owner didn't pick. The skill also holds a **Characters** question (2D or 3D people); follow what it says about when to ask, and ask about **Photo heads** only for 2D characters in separate scenes.

Read `.agents/skills/make-video/SKILL.md` and follow it as the coordinator. Word every question and option the way the skill shows (a short plain label plus a one- or two-sentence description of what the owner gets), using these arguments as the topic (or `--resume <slug>`).

In Claude Code, run each role as a subagent with the Agent tool: `subagent_type` is the role name (`researcher`, `scriptwriter`, `script-auditor`, `art-director`, `scene-director`, `world-director`, `visual-auditor`, `scene-reviewer`, `publisher`, `audio-engineer`). They are defined in `.claude/agents/`.
