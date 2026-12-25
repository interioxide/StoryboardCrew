---
description: Fact-check the wardrobe, props, sets, locations, flags and era of a video (new or already made) with the visual-auditor
argument-hint: "videos/<channel>/<slug> | <slug> | --all [<channel>]"
---

Arguments: `$ARGUMENTS`

Run the `visual-auditor` role (`.claude/agents/visual-auditor.md`) as a subagent (`subagent_type: "visual-auditor"`).

1. **Find the video(s).**
   - A path `videos/<channel>/<slug>`: use it.
   - A bare slug: find it with Glob `videos/*/<slug>/`. If it exists under more than one channel, ask which one with `AskUserQuestion`.
   - `--all [<channel>]`: every folder under `videos/<channel>/` (or `videos/*/`) that has a `script.json`. Audit them one at a time.
   - Nothing given: list the videos that have a `script.json` and ask which one with `AskUserQuestion`.
   - A video needs `research.md` and `script.json`. If either is missing, say so and skip it.
2. **Run the auditor** with: "Slug: <slug>. Channel: <id> (channels/<id>/). Audit everything the viewer sees in videos/<channel>/<slug>/script.json and style-bible.md (and render/review/stills/ if present) against research.md and sources you open, and write videos/<channel>/<slug>/visual-audit.md."
3. **Report** to the owner: `PASS`/`FIX`, the counts per verdict, every **WRONG** and fixable **LIMITATION** item with its fix, and any **Narration / research issues**.
4. **Automatic Re-Illustration (no approval needed when visual fixes are specified):** If `visual-audit.md` has `Status: FIX` or any fixable `LIMITATION` item (resolvable via `characters[].appearance`, `flagSpec`, `envPalette`, or `setPieces`), automatically run the **`art-director`** in **Re-Illustration Mode** to dynamically patch both `style-bible.md` and the visual fields of `script.json` (never touching narration, shots, camera, choreography, sources, or metadata), run `npm run -s style-toc -- videos/<channel>/<slug>` (refreshes the table of contents) and `npm run -s validate -- videos/<channel>/<slug>/script.json`, and re-run `visual-auditor` (max **2** rounds).
   For a video that is already rendered, after fixes are applied, tell the owner to re-render and re-run QA: `npm run video -- videos/<channel>/<slug>/script.json` then `npm run qa -- videos/<channel>/<slug>`.
   Never change the narration. Narration / research issues go to the owner to decide.
