# Repository & Pipeline Audit

> **Historical snapshot.** This audit describes the project as it was on an older branch. Since then the Blender pipeline (`blender.ts`, `assets/blender/`, the `blender-artist` agent, `catalog-models`) was removed and replaced by the Three.js renderer; see `README.md` for how it works today.

> Audited on branch `feat/2d-studio-upgrade` (CPU-only macOS environment: Node, FFmpeg `/opt/homebrew/bin/ffmpeg`, ffprobe, Python 3; `rhubarb` CLI not yet installed on host).
> **Baseline CPU Render Time (cached TTS/timings):** `59.85 s` wall-clock for a `48.7 s` 1080×1920 30 fps 2D Short (`1,461` frames, `~41 ms/frame`, `1.23×` real-time).

---

## 1. Current Pipeline Diagram

```text
Topic / Prompt
   │
   ▼
[Agent Pipeline: .agents/skills/make-video/SKILL.md]
   ├─ 0. new-video CLI ────────────► videos/<slug>/brief.md (Mode: 2d|3d)
   ├─ 1. researcher ───────────────► videos/<slug>/research.md (URL-verified facts)
   ├─ 2. scriptwriter ─────────────► videos/<slug>/script.md (Kokoro-measured hook & total)
   ├─ 3. Owner approval gate ──────► Status: approved (narration frozen)
   ├─ 4a. art-director (2D) ───────► videos/<slug>/style-bible.md (per-video prose)
   ├─ 4b. scene-director ──────────► videos/<slug>/script.json (scenes, templates, briefs)
   ├─ 5. illustrator / blender ────► videos/<slug>/assets/*.svg or scenes/*.py
   │     └─ check-scenes --sheet ──► render/review/sheet.png ─► scene-reviewer
   └─ 6. publisher ────────────────► script.json metadata (title, description, thumbnailText)
   │
   ▼
[Deterministic Render Pipeline: npm run video -- videos/<slug>/script.json]
   ├─ 1. Validate script.json & assets (src/cli/validate.ts, src/script/checks.ts)
   ├─ 2. TTS per scene (src/render/voice.ts → kokoro-js / msedge-tts → trimSilence → 16k mono)
   ├─ 3. Word timings (src/render/whisper.ts + align.ts) & RMS lip-sync (src/render/lipsync.ts)
   ├─ 4. Build RenderPlan (src/render/plan.ts → render/plan.json: timing, captions, SFX, music)
   ├─ 5. Remotion CPU render (remotion/Short.tsx + remotion/Thumbnail.tsx → video.mp4 + thumbnail.png)
   └─ 6. FFmpeg single-pass loudnorm (-14 LUFS / -1 dBTP) + ffprobe check → <slug>-2d.mp4 + upload.txt
```

---

## 2. Repository Map

| Area | Files | Responsibility |
|---|---|---|
| **CLI entry points** | `src/cli/{new-video,measure-hook,validate,check-scenes,video,setup-render,catalog-models}.ts` | Video scaffolding, Kokoro hook/narration measurement, validation, contact sheets, deterministic render |
| **Config** | `channels/<id>/channel.json`, `channels/<id>/channel.json`, `config/templates.json`, `src/config/{channel,style,templates}.ts` | Channel identity, voice ID, word/duration limits, palette defaults, template registry |
| **Script & timeline format** | `src/script/{scriptMd,scriptJson,checks,svg,blender,urls}.ts`, `src/render/{plan,types,format}.ts` | Markdown script parser, Zod `ScriptJsonSchema`, `RenderPlan` (`width=1080, height=1920, fps=30`) |
| **Characters & rigs** | `remotion/characters/{Character,CharacterCast,props}.tsx`, `remotion/mascot/` | Hardcoded inline SVG body parts, 6 expressions, 10 actions, 6 costumes, basic `isBlinking()` + sinusoidal bob |
| **2D Illustration & Motion** | `remotion/Illustration.tsx`, `remotion/lib/{illustration,motion,thumbnail,fit}.ts` | Scoped SVG layer CSS animation (`layer-bg/mid/main/accent-1/2/pulse/arrows/spin/drop/split-*`), camera zoom/pan/shake |
| **Templates & Captions** | `remotion/templates/*.tsx`, `remotion/captions/Captions.tsx`, `remotion/Thumbnail.tsx`, `remotion/FollowBadge.tsx` | 9 infographic templates, cinematic word-highlighted captions (Nunito), 2-line accented thumbnail |
| **TTS & Audio** | `src/tts/`, `src/render/{voice,whisper,align,timings,lipsync,sfx,music,ffmpeg,finish}.ts` | Per-scene Kokoro/Edge TTS, Whisper word alignment, RMS amplitude lip-sync, 3 lavfi SFX (`pop`/`whoosh`/`blip`), Remotion volume ducking, single-pass FFmpeg `loudnorm` |
| **Assets** | `assets/music/`, `assets/blender/`, `videos/<slug>/assets/` | Background tracks, 3D studio helpers/catalog, per-video SVGs (no structured 2D rig/hand/FX/icon/SFX/cutout library or `LICENSES.csv`) |

### Agent Instruction Files & Tool Compatibility

| Tool | Currently Read Files | Status |
|---|---|---|
| **Claude Code** | `.claude/agents/{researcher,scriptwriter,art-director,scene-director,illustrator,blender-artist,scene-reviewer,publisher}.md`, `.claude/commands/make-video.md` | **Missing root `CLAUDE.md`**; missing specialist agents (`animator`, `motion-graphics`, `audio-engineer`, `qa-reviewer`) and `/new-short`, `/render`, `/qa`, `/add-asset`, `/new-costume` commands |
| **Antigravity / Gemini / Codex** | `AGENTS.md`, `.agents/skills/make-video/SKILL.md`, `.agents/workflows/make-video.md` | Root `AGENTS.md` exists; missing synced workflows for `/new-short`, `/render`, `/qa`, `/add-asset`, `/new-costume` and `docs/{CHARACTER_BIBLE,SCRIPT_SYNTAX,STYLE_GUIDE,ASSET_PIPELINE}.md` |

---

## 3. What Already Meets the Standards

- **100% free & local CPU-only stack:** Node/TSX, Remotion, FFmpeg/ffprobe, Kokoro TTS, Whisper.cpp — zero paid APIs or GPU requirements.
- **Deterministic render separation:** No AI executes at render time (`npm run video` is repeatable from `script.json`).
- **Channel identity decoupling:** `channels/<id>/channel.json` isolates channel/mascot names; `tests/agents/agent-files.test.ts` enforces zero hardcoding in prompts.
- **Fast 2D layered SVG animation:** 3-plane parallax, snappy spring popovers, `#layer-spin`, `#layer-drop`, `#layer-split-left`/`right`.
- **Strong captions & thumbnail baseline:** Word-level Whisper alignment with bright yellow active-word highlighting, 2-line accented `Thumbnail.tsx`, social-media safe zones.
- **Per-scene TTS caching & −14 LUFS mastering:** Cached by voice+narration hash in `voice-index.json`, output normalized to −14 LUFS / −1 dBTP at 48 kHz AAC.
- **Strong automated test suite:** 280 passing Vitest tests covering schema validation, captions, alignment, planning, Remotion math, and agent file contracts.

---

## 4. Gaps Ranked by Impact (Retention First, Production Speed Second)

| Rank | Gap | Retention Impact | Speed Impact | Current State |
|---|---|---|---|---|
| **1** | **No machine-readable `channels/<id>/style_bible.yaml`** | High (inconsistent pacing, safe zones, audio, captions) | Very High (values hardcoded in 8+ TS files) | Scattered across `theme.ts`, `format.ts`, `Captions.tsx`, `finish.ts`, `illustration.ts` |
| **2** | **No automated post-render QA gate (`qa/validate`)** | Very High (dead stretches, LUFS drift, flash risk, static holds slip through) | High (manual frame-by-frame inspection) | Only checks `duration <= 60s` and stream count in `finish.ts` |
| **3** | **Basic audio chain & SFX** | Very High (flat voice, repetitive 3-SFX set, single-pass loudnorm, no pronunciation dictionary, no sidechain music ducking or sonic branding) | High (no inline `[sting]`/`[riser]`/`[pause]`/`[ambience]` tags) | `trimSilence` only; 3 fixed lavfi SFX; no voice EQ/comp/de-ess or `pronunciation.yaml` |
| **4** | **No inline script performance tags (`[expr][pose] *emphasis*`)** | Very High (misses accent beats, emotional shifts, and emphasis highlights) | Very High (manual JSON editing for acting/emphasis) | Plain narration strings only |
| **5** | **Limited 2D puppet rig, expressions (6 vs 15+), poses (10 vs 18+), & lip-sync** | High (optional host feels stiff without Preston Blair A–H+X mouth swaps, eye darts, double blinks, breathing, moving holds, secondary lag, and full hand/costume library) | Very High (no data-driven `rig.json`/`expressions.yaml`/`poses.yaml` or rig validator) | Hardcoded 6 expressions / 10 actions in `Character.tsx`; RMS openness only; no Rhubarb integration |
| **6** | **Limited motion/camera/FX/infographic template presets** | High (no ECU/CU/MS/WIDE camera presets, shake rate-limiter, 3–5 layer parallax config, cutout Ken Burns, map route draw-on, transitions, grain overlay, or 11-item FX library) | High (re-authoring SVGs instead of data-driven presets) | Only 6 basic SVG camera motions and 9 legacy card templates |
| **7** | **No asset license ledger (`assets/LICENSES.csv`) or metadata gate** | Medium (copyright strikes destroy channel) | High (manual attribution tracking) | Zero license tracking for images, audio, or CC0 rigs |
| **8** | **Caption font, position & emphasis highlighting** | Medium-High (uses Nunito at y=71% instead of Montserrat Black at configurable mid-screen y=62% with `*keyword*` highlights) | Medium | Hardcoded Nunito & `top: 1360` |
| **9** | **Agent & workflow organization** | Medium (sessions drift without synced `CLAUDE.md` + `AGENTS.md`, specialist roles, and reusable commands) | Very High (one-command `/new-short`, `/render`, `/qa`, `/add-asset`, `/new-costume`) | Missing `CLAUDE.md`, `animator`, `motion-graphics`, `audio-engineer`, `qa-reviewer`, and supporting bibles |

---

## 5. Risks & Mitigations

1. **Licensing Risk (Critical):** Public-domain cutouts, CC0 character parts, SFX, and music have no automated attribution ledger. **Mitigation:** Introduce `assets/LICENSES.csv` + strict validator check that fails render/QA if any cutout or media asset lacks `license` + `source_url`, and auto-generate the description's attribution block.
2. **CPU Render Time Risk:** Adding film grain, motion-blur filters, heavy SVG filters, or multi-layer FX on a CPU-only machine can double Remotion Chromium frame times. **Mitigation:** Keep effects pure CSS/SVG transforms or lightweight pre-generated tile patterns, benchmark CPU render time before & after, and put expensive visual effects behind config flags in `channels/<id>/style_bible.yaml`.
3. **Missing Optional Binary (`rhubarb`):** `rhubarb` is not installed on this host yet. **Mitigation:** Integrate real `rhubarb` CLI execution (JSON output) when installed, with a deterministic, zero-cost Preston Blair A–H+X phonetic/energy post-processor fallback so CPU renders never break even before `rhubarb` is installed.
4. **Optional Cartoon Host Constraint:** The cartoon host character must remain **optional** (only applied when requested in `/make-video`), so all puppet-rig, alive-layer, and host-template features must activate cleanly per scene/script without forcing the host onto non-host cinematic videos.
5. **Backwards Compatibility:** Existing `script.json` videos and all 280 existing Vitest tests (including `tests/agents/agent-files.test.ts` channel-identity checks) must continue passing without wholesale rewrites.
