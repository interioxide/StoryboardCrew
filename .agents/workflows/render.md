---
description: Render a validated script.json and run the automated QA gate (npm run qa)
---

Follow `.claude/commands/render.md`: validate `script.json`, render via `npm run video -- videos/<channel>/<slug>/script.json`, and run `.claude/agents/qa-reviewer.md` (`npm run qa -- videos/<channel>/<slug>`). If `npm run video` exits **4**, the channel's ElevenLabs voice would spend credits: it printed which scenes would be voiced and how many characters. Show that list to the owner and ask with `AskUserQuestion` ("Spend ElevenLabs credits on these scenes?": `Yes, voice them` / `No, stop`). Only on yes, re-run the same command with `--spend-credits`. Never add `--spend-credits` without asking, and never add `--force` on an ElevenLabs video unless the owner asks (it re-voices every scene).
