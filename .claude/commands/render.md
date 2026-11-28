---
description: Render a validated script.json and immediately run the automated QA gate (npm run qa)
argument-hint: "videos/<channel>/<slug>/script.json [--force]"
---

Arguments: `$ARGUMENTS`

1. Run `npm run validate -- $ARGUMENTS` (if a `.json` path was passed). Stop and report if validation fails.
2. Run `npm run video -- $ARGUMENTS` on CPU and note the wall-clock render time. If `npm run video` exits **4**, the channel's ElevenLabs voice would spend credits: it printed which scenes would be voiced and how many characters. Show that list to the owner and ask with `AskUserQuestion` ("Spend ElevenLabs credits on these scenes?": `Yes, voice them` / `No, stop`). Only on yes, re-run the same command with `--spend-credits`. Never add `--spend-credits` without asking, and never add `--force` on an ElevenLabs video unless the owner asks (it re-voices every scene).
3. Run the `qa-reviewer` role (`.claude/agents/qa-reviewer.md`) which executes `npm run qa -- <videoDir>` and reports pass/fail plus any viewer-eye retention issues from `qa_report.md`.
