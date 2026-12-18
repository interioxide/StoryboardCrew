---
description: Research, script and plan one explainer or original fiction video (unified Three.js 2D characters in 3D environments + offline geoMap), ending with a validated videos/<channel>/<slug>/script.json
argument-hint: "<topic>" [--fiction] [--channel <id>] [--voice <engine>:<id>] [--format 9:16|16:9] [--duration <seconds>] [--structure story|explainer|top-n|versus|mystery|then-vs-now] | --resume <slug>
---

Arguments: `$ARGUMENTS`

Always ask the owner **"Which channel is this video for?"** first (channels from `channels/`, default from `channels/index.json` listed first) unless `--channel <id>` or `--resume` was passed or only one channel exists. Then ask **"Which voice should narrate this video?"** with the channel's default voice from its `channel.json` first, marked (Recommended), unless `--voice` was passed. Then ask **Aspect ratio** — "Which screen shape should the video use?" (**9:16 — vertical Short** recommended, or **16:9 — landscape**) unless `--resume` or `--format` was explicitly passed.

Read `.agents/skills/make-video/SKILL.md` and follow it as the coordinator. Word every question and option the way the skill shows (a short plain label plus a one- or two-sentence description of what the owner gets), using these arguments as the topic (or `--resume <slug>`).

In Claude Code, run each role as a subagent with the Agent tool: `subagent_type` is the role name (`researcher`, `scriptwriter`, `script-auditor`, `art-director`, `scene-director`, `visual-auditor`, `scene-reviewer`, `publisher`, `audio-engineer`). They are defined in `.claude/agents/`.
