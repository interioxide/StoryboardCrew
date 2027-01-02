# AGENTS.md

Canonical instructions for every AI coding agent working in this repo (Claude Code, Antigravity, Codex, Cursor, Gemini CLI). `CLAUDE.md` mirrors and references this file.

## Purpose & Hard Constraints
- Faceless animated edutainment Shorts in English (`wizzy-en`) and Tagalog (`kahit-ano-tl`) (YouTube Shorts, Reels, TikTok first; YouTube long-form later) covering general facts and history.
- **Free & open-source tools only** (Node/TSX, Remotion, Three.js, FFmpeg/ffprobe, Kokoro/Edge TTS, Whisper.cpp, Rhubarb CLI). No paid APIs, subscriptions, or network calls at render time.
- **Unified visual mode:** Every video renders in **Three.js** (illustrated 2D people or, in the realistic look, realistic 3D people, in 3D environments with camera tracking, lighting, soft shadows, composable `setPieces`, and local CC0 `.glb` props) plus offline **`geoMap`** (`d3-geo`), in both `9:16` and `16:9`.
- **CPU-only friendly:** Keep renders fast; put heavier visual effects behind `render_flags` in `channels/<id>/style_bible.yaml`.
- **Single source of truth:** Read `channels/<id>/style_bible.yaml` (never hardcode colors, safe zones, timings, caption specs, or audio levels) and `channels/<id>/channel.json` (never hardcode channel names, tagline, outro line, or catchphrases — enforced by tests).
- **Licensing gate:** Never add an asset without a license entry in `assets/LICENSES.csv` (use `npm run add-asset`).
- **QA gate:** A rendered video is **not done** until `npm run qa -- videos/<channel>/<slug>` passes and writes `qa_report.md`.
- **Interactive choices:** Whenever asking the owner to choose between options (channel, voice, 9:16 vs 16:9, script approval, next steps), always use the interactive multiple-choice prompt (`ask_question` / `AskUserQuestion`) when available.

## Making a Video & Agent Roster
Follow **`.agents/skills/make-video/SKILL.md`** to make a video and **`.agents/skills/new-channel/SKILL.md`** / **`.agents/skills/remove-channel/SKILL.md`** to add or remove a channel (or commands `/make-video`, `/render`, `/qa`, `/visual-audit`, `/add-asset`, `/new-channel`, `/remove-channel`). Each channel lives in `channels/<id>/` (own `channel.json`, `logo.png`, `style_bible.yaml`, `pronunciation.yaml`; default in `channels/index.json`); a video records its channel and every command follows it.

| Role | Studio Skill Set | Instructions (single source of truth) |
|---|---|---|
| researcher | Documentary Researcher (URL-opened facts) | `.claude/agents/researcher.md` |
| scriptwriter | Short-Form Scriptwriter (`script-writer`, tagged scripts + Kokoro checks) | `.claude/agents/scriptwriter.md` |
| script-auditor | Independent Script Fact, Abbreviation & Clarity Auditor | `.claude/agents/script-auditor.md` |
| art-director | Art Director + Character Designer (`style-bible.md`, 3D mood & character sheets for 2D or 3D people) | `.claude/agents/art-director.md` |
| scene-director | Storyboard & Three.js Choreography Director (`scene3d` + `geoMap`) | `.claude/agents/scene-director.md` |
| world-director | Director of one-take videos whose place changes: one lasting 3D world, its events and camera stops (`world`); one-takes through several places go to the art-director and scene-director | `.claude/agents/world-director.md` |
| audio-engineer | TTS Profile, Voice Chain, SFX, Music & Mastering | `.claude/agents/audio-engineer.md` |
| visual-auditor | Independent Historical Accuracy Auditor (wardrobe, props, sets, locations, flags; new or already-made videos) | `.claude/agents/visual-auditor.md` |
| scene-reviewer | Visual Contact-Sheet Continuity Reviewer | `.claude/agents/scene-reviewer.md` |
| qa-reviewer | Automated QA Runner & Viewer-Eye Critic (reports only) | `.claude/agents/qa-reviewer.md` |
| publisher | Growth Strategist & Thumbnail/SEO Specialist | `.claude/agents/publisher.md` |

## Tool Compatibility (Claude Code, Antigravity, Codex)
The hand-edited source of every role and command is in `.claude/`. `npm run sync-agents` generates the copies the other tools read; never edit the generated copies (they say so in their first lines). After changing anything in `.claude/agents/` or `.claude/commands/`, run `npm run sync-agents` (the tests fail while a copy is stale).

| | Claude Code | Antigravity (`agy`) | Codex |
|---|---|---|---|
| Project rules | `CLAUDE.md` → this file | this file | this file |
| Roles (subagents) | `.claude/agents/<role>.md` | `.agents/agents/<role>.md` (`invoke_subagent`) | `.codex/agents/<role>.toml` (`name` uses underscores, e.g. `scene_reviewer`) |
| Commands | `/<cmd>` from `.claude/commands/` | `/<cmd>` from `.agents/skills/<cmd>/SKILL.md` (legacy `.agents/workflows/` still present) | `$<cmd>` or `/skills` from `.agents/skills/<cmd>/SKILL.md` |
| Web search (researcher, visual-auditor) | built in | built in | `.codex/config.toml` sets `web_search = "live"` (loaded once you trust the project) |
| Interactive questions | `AskUserQuestion` | `ask_question` | plain text with numbered options |

Each generated role starts with a `## Tool limits` list (read, write, shell, web) copied from its Claude `tools:` line. Tools that can't enforce it must follow it. If a tool can't start a subagent, read `.claude/agents/<role>.md` and play the role yourself.

## Commands & Repo Map
- **Agent pipeline commands:** `npm run new-video`, `npm run measure-hook`, `npm run validate`, `npm run format-script -- <script.json>` (compact layout), `npm run check-scenes -- <script.json> --sheet`, `npm run validate-rig`, `npm run add-asset`, `npm run fetch-models` (free CC0/CC-BY `.glb` models; research time only), `npm run fetch-map-data` (rebuilds the offline region borders; rarely needed).
- **Render-speed check:** `npm run bench:infographics` after changing `remotion/infographics/` or an infographic template.
- **Owner render & QA commands:** `npm run setup-render` (one time), `npm run video -- videos/<channel>/<slug>/script.json`, `npm run qa -- videos/<channel>/<slug>`.
- **Tests & typecheck:** Run `npm test` and `npm run typecheck` before committing (`KOKORO_E2E=1 npm test`, `RENDER_E2E=1 npm test`).
- **Key directories:** `channels/<id>/` (per channel: `channel.json`, `logo.png`, `style_bible.yaml`, `pronunciation.yaml`; default in `channels/index.json`), `config/` (shared engine: `rig.json`, `expressions.yaml`, `poses.yaml`, `templates.json`, `infographic-icons.json`, `map-regions.json`), `src/` (`cli/`, `config/`, `script/`, `rig/`, `tts/`, `assets/`, `render/`, `qa/`), `remotion/` (browser-pure React video — **only use `import type` from `src/`**), `assets/` (`LICENSES.csv`, `models/`, `images/`, `maps/`, `music/`, `sfx/`), `openspec/` (specs and change plans), `videos/<channel>/<slug>/` (git-ignored outputs, one folder per channel id).
- **Before changing code:** read `docs/ARCHITECTURE.md` (how the code fits together and which files to edit) instead of searching the whole repo.
- **Detailed docs:** `docs/HOOK_FORMULA.md`, `docs/THUMBNAIL_GUIDE.md`, `docs/STYLE_GUIDE.md`, `docs/SCRIPT_SYNTAX.md`, `docs/CHARACTER_BIBLE.md`, `docs/HISTORICAL_ATTIRE_GUIDE.md`, `docs/ASSET_PIPELINE.md`; history only: `docs/AUDIT.md`, `docs/UPGRADE_PLAN.md`.

## OpenSpec (planning code changes)
- Plan larger code changes with the `openspec-*` skills: `openspec-propose` → owner approves → `openspec-apply-change` → `openspec-archive-change`. Small fixes and videos (`/make-video`) don't need it.
- `openspec` is a dev dependency: wherever a skill says `openspec <args>`, run `npm run -s openspec -- <args>`.
- Current behaviour is in `openspec/specs/`, proposed changes in `openspec/changes/`. The `openspec-*` skills are generated by the OpenSpec CLI (not `sync-agents`); refresh them with `npm run -s openspec -- update`.

## Rules & Don't-Touch Guardrails
- **Keep docs current:** When a change adds, removes or alters something people use (commands, settings, script fields, actions, workflow), update `README.md` and the matching file in `docs/` in the same change. Skip it for internal fixes.
- Every fact needs a source URL the researcher actually opened. Hook follows `docs/HOOK_FORMULA.md` (≤12 words, no intro/weak openers, measured within the channel's `limits.hookSeconds` with the video's voice). After `script.md` is approved, narration is frozen.
- **Patch, don't rewrite:** change an existing `script.json` or `style-bible.md` with small edits, never by writing the whole file again (it costs tens of thousands of tokens).
- Keep timing decisions in `src/render/plan.ts`, never inside Remotion view components. Keep `tests/agents/agent-files.test.ts` passing whenever changing role files or `SKILL.md`, and run `npm run sync-agents` after editing `.claude/agents/` or `.claude/commands/`. Never commit `videos/` unless asked.
