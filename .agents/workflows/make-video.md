---
description: Research, script and plan one explainer short, ending with a validated videos/<channel>/<slug>/script.json
---

Ask the owner for the topic if they didn't give one (or a slug to resume). Then ask **"Which channel is this video for?"** with `ask_question` (folders in `channels/`, the default from `channels/index.json` first) unless `--channel <id>` or `--resume` was passed or only one channel exists. Then ask **"Which voice should narrate this video?"** (the channel's default voice from its `channel.json` first, marked Recommended) unless `--voice` was passed. **Always ask** which visual mode they want before proceeding: **2D (full-bleed vector SVGs) — the default, listed first as Recommended**, **2.5D (Paper-Diorama — 2D sticker characters in lit 3D Blender sets)**, or **3D (full Blender PBR)**, and **Aspect ratio** (**9:16 — vertical Short** recommended, or **16:9 — landscape**) unless `--resume`, `--mode`, or `--format` was explicitly passed.

Then read `.agents/skills/make-video/SKILL.md` and follow it as the coordinator. Run each role by reading its file in `.claude/agents/` (as a subagent if you can, otherwise yourself), exactly as the skill describes.
