---
description: End-to-end 20–45s Short workflow: scriptwriter -> owner approval -> art-director + animator + motion-graphics -> audio-engineer -> render -> qa-reviewer
argument-hint: "<topic>" [--host]
---

Arguments: `$ARGUMENTS`

Run the upgraded studio pipeline for a 20–45s vertical Short following `AGENTS.md` and `config/style_bible.yaml`:
1. Use `AskUserQuestion` / `ask_question` to confirm 2D vs 3D mode and whether to include the **optional cartoon host character** (default: No) if not specified in `$ARGUMENTS`.
2. Run `researcher` → `scriptwriter` (enforcing `config/style_bible.yaml` `words_per_second`, `hook_s <= 2`, `rehook_at_pct`, inline tags from `docs/SCRIPT_SYNTAX.md`).
3. **Owner Approval Checkpoint:** Present `script.md` and confirm via interactive prompt before freezing narration.
4. Run `art-director` (`style-bible.md`) → `scene-director` + `animator` + `motion-graphics` + `illustrator` (or `blender-artist` in 3D) → `publisher`.
5. Run `audio-engineer` (check `config/pronunciation.yaml`, audio tags, and `assets/LICENSES.csv`).
6. Run `npm run validate -- videos/<slug>/script.json`, then `npm run video -- videos/<slug>/script.json`, then `qa-reviewer` (`npm run qa -- videos/<slug>`).
