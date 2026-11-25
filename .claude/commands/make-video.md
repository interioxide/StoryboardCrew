---
description: Research, script and plan one explainer short, ending with a validated videos/<slug>/script.json
argument-hint: "<topic>" | --resume <slug>
---

Arguments: `$ARGUMENTS`

Read `.agents/skills/make-video/SKILL.md` and follow it as the coordinator, using these arguments as the topic (or `--resume <slug>`).

In Claude Code, run each role as a subagent with the Agent tool: `subagent_type` is the role name (`researcher`, `scriptwriter`, `scene-director`, `illustrator`, `publisher`). They are defined in `.claude/agents/`.
