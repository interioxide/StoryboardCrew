# 2D Studio Pipeline & Agent Upgrade Plan

Each step is independently shippable, covered by unit tests, leaves the existing render pipeline green, and preserves the optional cartoon host constraint (host character is only enabled when asked in `/make-video`).

---

## Step 1 — Phase 1: Style Bible Single Source of Truth
- Add `js-yaml` + `@fontsource/montserrat` (free open-source).
- Create `channels/<id>/style_bible.yaml` containing canvas, safe zones, character tokens (`TODO(Mac)` where owner choice applies), 24fps timing tokens, alive-layer, pacing, captions, audio chain, and accessibility limits.
- Build `src/config/styleBible.ts` (Zod-validated loader with frame conversion helpers for 24/30 fps) and `remotion/lib/styleBible.ts` (pure runtime constants/helpers synced from config).
- Wire `Captions.tsx`, `theme.ts`, `format.ts`, and `finish.ts` to read from the style bible rather than hardcoded magic numbers.
- **Tests:** `tests/config/style-bible.test.ts`.

## Step 2 — Phase 2.1 & 2.2: Puppet Rig System, Expressions, Poses & Inline Script Tags
- Create data-driven configs:
  - `config/rig.json` (standard layer hierarchy `root > hips > torso > neck > head > ...`, pivots, hand library 12×L/R, 3 head angles `front`/`34L`/`34R`, flip-safety flags, costume accessory slots).
  - `config/expressions.yaml` (15 presets + 10 FX overlays).
  - `config/poses.yaml` (18 poses).
- Create `src/rig/validate.ts` & `src/cli/validate-rig.ts` (`npm run validate-rig`) to validate rig layers, pivots, flip flags, and naming conventions (`hand_R_point`, `mouth_E_happy`, `head_34L`).
- Create `src/script/tags.ts` to parse inline script tags (`[smug][point_viewer]`, `[sting]`, `[riser]`, `[record_scratch]`, `[silence]`, `[pause]`, `[reveal]`, `[freeze]`, `[ambience:market]`) and `*emphasized*` words, cleanly stripping tags for TTS while preserving exact performance cues and emphasis indices.
- Upgrade `remotion/characters/Character.tsx` (optional host puppet renderer) to consume rig pivots, head angles, hand library, 15 expressions, 18 poses, FX overlays, costume slots, and Preston Blair mouth shapes.
- **Tests:** `tests/rig/validate.test.ts`, `tests/script/tags.test.ts`.

## Step 3 — Phase 2.3 & 2.4: Rhubarb Lip-Sync Post-Processor & Alive Layer
- Build `src/render/rhubarb.ts`: runs free CPU `rhubarb` CLI when available, falls back deterministically to Preston Blair A–H+X mouth shape mapping from PCM energy/syllables when `rhubarb` is absent, then post-processes with `mouth_min_hold`, `lipsync_lead` shift, jitter collapse, emotional mouth sets (`talk_neutral`, `talk_happy`, `talk_angry`, `talk_scared`), and head-accent bobs on `*emphasized*` words.
- Build `remotion/lib/alive.ts`: seeded-random blinks (2–5 s + 15% double-blink), breathing scale (1.5% / 3.5 s), eye darts (1.5–4 s), micro head tilts, moving holds (`max_static_s` unless `[freeze]`), and 2–3 frame delayed secondary chain follow-through/settle.
- **Tests:** `tests/render/rhubarb.test.ts`, `tests/remotion/alive.test.ts`.

## Step 4 — Phase 2.5, 2.6, 2.7 & 2.8: Motion Easing, Camera, Templates, Cutouts & FX
- Build `remotion/lib/easing.ts`: `ease_in`, `ease_out`, `ease_in_out`, `back`, `elastic`, `bounce` (linear banned unless flagged `mechanical`), arc trajectories, and presets (`anticipate_then_move`, `squash_stretch`, `pop_in`, `slide_in_blur`, `stamp_slam`, `typewriter`, `highlight_sweep`, `counter_up`, `draw_on_arrow`, `draw_on_circle`).
- Build `remotion/lib/camera.ts`: shot presets (`ECU`, `CU`, `MS`, `WIDE`), moves (`push_in`, `pull_out`, `zoom_punch`, `whip_pan`, `shake`, `dutch_tilt`), 3–5 layer parallax multipliers, and a configurable shake/whip rate-limiter (max per 10 s).
- Extend templates & overlays in `remotion/templates/` and `remotion/fx/`:
  - Data-driven infographic templates: `host_plus_map` (route draw-on, pin drop bounce, region highlight, zoom), `host_plus_split`, `host_plus_document`, `host_plus_timeline`, `full_cutaway`, `size_comparison`, `myth_vs_fact`, plus `NumberCounter`, `GrowthGrid`, and public-domain `PaperCutout` (Ken Burns + mandatory `license` & `source_url` metadata).
  - Transitions (`match_cut`, `character_wipe`, `zoom_through`, `shape_morph`, `iris` capped at `transition_max`), subtle 3–5% grain/paper overlay (behind CPU-friendly config flag), and 11 reusable FX components (`smoke_puff`, `dust_cloud`, `speed_lines`, `impact_stars`, `bonk`, `sparkle`, `sweat`, `heart_pop`, `explosion`, `splash`, `smear_frame`) + flash rate enforcement.
- **Tests:** `tests/remotion/easing.test.ts`, `tests/remotion/camera.test.ts`.

## Step 5 — Phase 2.9, 2.10 & 2.11: Captions, Pro Audio Chain, License Ledger & Platform Export
- Upgrade `remotion/captions/Captions.tsx` & `src/render/captions.ts`: Montserrat Black font, configurable `max_words_on_screen` (≤5), `position_y_pct` (`0.62`, strictly above bottom safe zone & clear of right safe zone), `stroke_px`, and `*keyword*` highlighting.
- Create `channels/<id>/pronunciation.yaml` and `src/tts/pronunciation.ts` (pre-TTS phonetic substitution for historical names/places).
- Upgrade `src/render/ffmpeg.ts`, `src/render/voice.ts`, `src/render/sfx.ts`, and `src/render/finish.ts`:
  - Voice EQ/dynamics chain (`highpass=80`, light `250 Hz` mud cut, `4 kHz` presence lift, de-ess, `3.5:1` compressor, limiter, silence gap trim > `0.3s` respecting `[pause]`).
  - Expanded SFX auto-placement (`pop`, `whoosh`, `impact`, `cartoon`, `sting`, `riser`, `record_scratch`, `fact_ding`, `opener`, `loop_end`) placed `sfx_sync_lead_frames` early, with 3–4 pitched variants per category and `sfx_lowcut_hz` highpass.
  - Music sidechain ducking (`sidechaincompress`) + `[reveal]` cut support + optional BPM beat-snap helper.
  - Two-pass FFmpeg `loudnorm` to `integrated_lufs` (-14) and `true_peak_dbtp` (-1) at 48 kHz AAC, H.264 High profile master + platform preset metadata (`youtube_shorts`, `instagram_reels`, `tiktok`).
- Create `assets/LICENSES.csv` + `src/assets/licenses.ts` (ledger parser, strict validation, automatic video description attribution generator) and `src/cli/add-asset.ts` (`npm run add-asset`).
- **Tests:** `tests/tts/pronunciation.test.ts`, `tests/assets/licenses.test.ts`, `tests/render/audio-chain.test.ts`.

## Step 6 — Phase 3: Automated QA Gate (`src/cli/qa.ts` / `npm run qa`)
- Implement `src/qa/validate.ts` and `src/cli/qa.ts` outputting `<videoDir>/qa_report.md` (and optional `out/<slug>/qa_report.md`) with clear PASS/FAIL checks for:
  - Video format (resolution, fps, H.264 codec, duration within `short_target_s`).
  - Audio loudness (`ebur128` / `loudnorm` measurement within ±1 LUFS, true peak ≤ -1 dBTP) and silence gaps via FFmpeg `silencedetect`.
  - Pacing (max stretch between visual changes ≤ 3s, frame-1 hook motion, re-hook in 40–55% window).
  - Static character check (`max_static_s` unless `[freeze]`).
  - Safe-zone bounds check for captions & key elements.
  - Captions (`max_words_on_screen` & contrast ratio).
  - Accessibility (`max_flashes_per_second <= 3`).
  - Licensing ledger check & attribution presence.
  - Script words-per-second (`2.5–3.0`) + extracted factual claims & sources table for owner review.
- **Tests:** `tests/qa/validate.test.ts`.

## Step 7 — Phase 4: Agents, Workflows, Commands & Supporting Docs
- Create synced `CLAUDE.md` and tighten `AGENTS.md` (~140 lines max, referencing detailed docs).
- Create/upgrade specialist sub-agents in `.claude/agents/` (`script-writer`, `art-director`, `animator`, `motion-graphics`, `audio-engineer`, `qa-reviewer` — keeping existing `/make-video` roles intact & compatible, with host character strictly optional).
- Add commands in `.claude/commands/` and matching workflows in `.agents/workflows/`: `/new-short`, `/render`, `/qa`, `/add-asset`, `/new-costume`.
- Create `docs/CHARACTER_BIBLE.md`, `docs/SCRIPT_SYNTAX.md`, `docs/STYLE_GUIDE.md`, and `docs/ASSET_PIPELINE.md` with explicit `TODO(Mac)` placeholders for owner creative decisions.
- Update `tests/agents/agent-files.test.ts` to verify all new agent contracts and zero hardcoded channel identity.

## Step 8 — End-to-End Sample Short & CPU Benchmark
- Produce one complete **~30-second history fact Short** end to end using the upgraded pipeline (`style_bible.yaml`, inline tags, Rhubarb/fallback lip-sync, alive layer, motion presets, Montserrat captions, two-pass loudnorm, `assets/LICENSES.csv`).
- Run `npm run qa` on the rendered Short, confirm `qa_report.md` passes, measure CPU render time vs baseline, and visually spot-check rendered frames & thumbnail.
