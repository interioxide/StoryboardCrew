---
description: Research, script and plan one explainer short (2D vector, 2.5D Paper-Diorama, or 3D Blender), ending with a validated videos/<channel>/<slug>/script.json
argument-hint: "<topic>" [--channel <id>] [--voice <engine>:<id>] [--mode 2d|2.5d|3d] [--format 9:16|16:9] [--duration <seconds>] | --resume <slug>
---

Arguments: `$ARGUMENTS`

Always ask the owner **"Which channel is this video for?"** first (channels from `channels/`, default from `channels/index.json` listed first) unless `--channel <id>` or `--resume` was passed or only one channel exists. Then ask **"Which voice should narrate this video?"** with the channel's default voice from its `channel.json` first, marked (Recommended), unless `--voice` was passed. Then always ask the owner to choose the visual mode (**2D** — the default, listed first as Recommended — **2.5D Paper-Diorama**, or **3D**) and **Aspect ratio** (**9:16 — vertical Short** recommended, or **16:9 — landscape**) before proceeding (unless `--resume`, `--mode`, or `--format` was explicitly passed).

Read `.agents/skills/make-video/SKILL.md` and follow it as the coordinator, using these arguments as the topic (or `--resume <slug>`).

In Claude Code, run each role as a subagent with the Agent tool: `subagent_type` is the role name (`researcher`, `scriptwriter`, `scene-director`, `illustrator`, `publisher`). They are defined in `.claude/agents/`.
