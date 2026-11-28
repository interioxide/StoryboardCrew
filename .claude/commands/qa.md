---
description: Run automated QA (npm run qa) and viewer-eye retention review on an existing rendered video
argument-hint: "videos/<channel>/<slug> | videos/<channel>/<slug>/<file>.mp4"
---

Arguments: `$ARGUMENTS`

Run the `qa-reviewer` role (`.claude/agents/qa-reviewer.md`) against `$ARGUMENTS`:
1. Execute `npm run qa -- $ARGUMENTS`.
2. Read the generated `qa_report.md` (written to both `videos/<channel>/<slug>/qa_report.md` and `out/<slug>/qa_report.md`).
3. Report every PASS/WARN/FAIL check, list factual claims for owner verification, and route any failures back to the responsible specialist agent without modifying files directly.
