---
description: End-to-end 20–45s Short workflow: scriptwriter -> owner approval -> art-director + animator + motion-graphics -> audio-engineer -> render -> qa-reviewer
argument-hint: "<topic>" [--channel <id>] [--host]
---

Arguments: `$ARGUMENTS`

Run the upgraded studio pipeline for a 20–45s vertical Short following `AGENTS.md` and `channels/<id>/style_bible.yaml`:
0. Unless `--channel <id>` was passed or only one channel exists, ask via `AskUserQuestion`: **"Which channel is this video for?"** (folders in `channels/`, default from `channels/index.json` first). Create the video with `npm run -s new-video -- --channel <id> …` so `brief.md` records `Channel: <id>`, and give every subagent that channel's folder (`channels/<id>/`).
1. Use `AskUserQuestion` / `ask_question` to confirm **Aspect ratio** (`9:16` vs `16:9`) and whether to include the **optional cartoon host character** (default: No) if not specified in `$ARGUMENTS`.
2. Run `researcher` → `scriptwriter` (enforcing `channels/<id>/style_bible.yaml` `words_per_second`, `hook_s <= 2`, `rehook_at_pct`, inline tags from `docs/SCRIPT_SYNTAX.md`).
3. **Owner Approval Checkpoint:** Present `script.md` and confirm via interactive prompt before freezing narration.
4. Run `art-director` (`style-bible.md`) → `scene-director` (`scene3d` + 2D characters + `geoMap`) + `animator` + `motion-graphics` → `historical-auditor` (`historical-audit.md`; on FIX send fixes to the `scene-director` / `art-director` once and re-audit, as in step 4c of `.agents/skills/make-video/SKILL.md`) → `check-scenes --sheet` + `scene-reviewer` → `publisher` (writes `titles.md` with 3 title + thumbnail options; ask the owner to pick one with `AskUserQuestion`, as in step 6b of `.agents/skills/make-video/SKILL.md`).
5. Run `audio-engineer` (check `channels/<id>/pronunciation.yaml`, audio tags, and `assets/LICENSES.csv`).
6. Run `npm run validate -- videos/<channel>/<slug>/script.json`, then `npm run video -- videos/<channel>/<slug>/script.json` (on exit 4: show the owner the ElevenLabs credit list, ask with `AskUserQuestion`, and re-run with `--spend-credits` only on yes), then `qa-reviewer` (`npm run qa -- videos/<channel>/<slug>`).
