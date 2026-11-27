---
description: Render a validated script.json and immediately run the automated QA gate (npm run qa)
argument-hint: "videos/<slug>/script.json [--force]"
---

Arguments: `$ARGUMENTS`

1. Run `npm run validate -- $ARGUMENTS` (if a `.json` path was passed). Stop and report if validation fails.
2. Run `npm run video -- $ARGUMENTS` on CPU and note the wall-clock render time.
3. Run the `qa-reviewer` role (`.claude/agents/qa-reviewer.md`) which executes `npm run qa -- <videoDir>` and reports pass/fail plus any viewer-eye retention issues from `qa_report.md`.
