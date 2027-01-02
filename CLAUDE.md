# CLAUDE.md

Claude Code entry point for this repository. Canonical standards live in **`AGENTS.md`** (kept in sync) and **`channels/<id>/style_bible.yaml`**.

## Core Rules (Always Enforce)
1. **Free, OSS, CPU-only:** Never add paid APIs, SaaS, GPU-only steps, or render-time network calls.
2. **Style bible is the single source of truth:** Read `channels/<id>/style_bible.yaml` and `channels/<id>/channel.json`. Never hardcode colors, safe zones, timings, audio levels, or channel names.
3. **No on-screen host:** The narrator is heard but never seen. Don't add a host, mascot or presenter to a video.
4. **License & QA gates:** Every imported asset must be logged in `assets/LICENSES.csv` (`npm run add-asset`). A render is not done until `npm run qa -- videos/<channel>/<slug>` passes (`qa_report.md`).
5. **Interactive choices:** Always use `AskUserQuestion` / `ask_question` when asking the owner to choose between options.
6. **Code rules:** `remotion/` only uses `import type` from `src/` (no Node imports). Run `npm run typecheck` and `npm test` before committing. After editing `.claude/agents/` or `.claude/commands/`, run `npm run sync-agents` to regenerate the Antigravity (`.agents/`) and Codex (`.codex/`) copies. Never commit `videos/`.
7. **Keep docs current:** When a change adds, removes or alters something people use (commands, settings, script fields, actions, workflow), update `README.md` and the matching file in `docs/` in the same change. Skip it for internal fixes.

## Commands & Sub-Agents
- **Commands (`.claude/commands/`):** `/make-video`, `/render <script>`, `/qa <video>`, `/visual-audit <video>`, `/add-asset <path>`, `/new-channel`, `/remove-channel <id>`.
- **Channels (`channels/<id>/`):** each channel has its own `channel.json`, `logo.png`, `style_bible.yaml` and `pronunciation.yaml`; the default is in `channels/index.json`. Videos live in `videos/<channel>/<slug>/`. A video records its channel (`Channel:` in `brief.md`, `"channel"` in `script.json`; its folder must match) and every command follows it. Check with `npm run validate-channel`; see what uses a channel with `npm run channel-usage -- <id>`.
- **Sub-agents (`.claude/agents/`):** `researcher`, `scriptwriter`, `art-director`, `scene-director`, `world-director`, `audio-engineer`, `scene-reviewer`, `script-auditor`, `visual-auditor`, `qa-reviewer`, `publisher`.
- **Render end to end:**
  - `npm run validate -- videos/<channel>/<slug>/script.json`
  - `npm run video -- videos/<channel>/<slug>/script.json`
  - `npm run qa -- videos/<channel>/<slug>`
- **OpenSpec:** plan larger code changes with `/openspec-propose`, then `/openspec-apply-change` after approval. Not for small fixes or videos. Run the CLI as `npm run -s openspec -- <args>` (see `AGENTS.md`).
- **Before changing code:** read `docs/ARCHITECTURE.md` (how the code fits together and which files to edit) instead of searching the whole repo.
- **References:** `AGENTS.md`, `docs/STYLE_GUIDE.md`, `docs/SCRIPT_SYNTAX.md`, `docs/CHARACTER_BIBLE.md`, `docs/ASSET_PIPELINE.md`.
