# 16:9 landscape videos: design

Date: 2026-11-29 · Status: draft, awaiting owner approval (builder-check questions answered)

## Intent

Today every video is a 9:16 vertical Short (1080×1920). The owner wants to choose, per video, between **9:16 vertical** and **16:9 landscape (1920×1080)** when running `/make-video`, in every visual mode (2D, 2.5D paper-diorama, 3D Blender). A 16:9 video is composed and drawn wide from the start: it is not a crop, pad or re-flow of a vertical video, and there is no paired vertical cut.

Why: landscape is the native shape for regular YouTube videos (and longer explainers), which the pipeline cannot make today, while keeping one crew, one channel set-up and one workflow for both.

## Goals

- A new `/make-video` question picks the frame; the choice is recorded with the video and every later step (resume, validate, check-scenes, render, QA, thumbnail) follows it.
- All three visual modes produce correct 16:9 output: 2D SVG illustrations, 2.5D sticker dioramas, 3D Blender scenes.
- Layout values (canvas, safe zones, caption band, headline band, stage area) come from the channel's style bible per format; nothing new is hard-coded.
- Agents compose for the chosen frame (wide staging rules for 16:9) and reviewers judge against it.
- QA checks each format against its own targets.

## Non-goals

- Producing both a 9:16 and a 16:9 cut of the same video.
- Converting or re-rendering existing 9:16 videos to 16:9.
- Other ratios (1:1, 4:5) — the design must not block them, but they are not built.
- Changing durations: the existing duration choice (30 s … 180 s, up to 3600 s) applies unchanged to both frames.
- Upload automation for long-form platforms.

## Anti-goals (a failure even if it technically works)

- Any existing 9:16 video, channel or test changes output or breaks. 9:16 stays the default everywhere.
- A 16:9 video that is a 9:16 composition stretched, letterboxed or pillarboxed.
- Two copies of layout logic (one per frame) that drift apart.
- Paid, GPU-only or render-time network steps (CLAUDE.md core rule 1).

## Constraints

- CLAUDE.md: free/OSS/CPU-only; style bible is the single source of truth (no hard-coded colors, safe zones, timings); `remotion/` imports only types from `src/`; run `npm run typecheck` and `npm test`; never commit `videos/`; ask the owner with `AskUserQuestion`.
- The original render-pipeline spec already asked that 1080×1920 live in one place "so 16:9 can come later": `src/render/format.ts` (`FORMAT`) is that place for frame size/rate but ~15 files still hard-code 1080/1920 (listed below).

## Approaches considered

- **A. Format as a setting through one pipeline (chosen by the owner).** `script.json` carries the format; one resolver turns it into canvas + layout; every renderer, check and agent reads it. Touches many files once, then every feature works in both frames.
- **B. A separate landscape path beside the Shorts one.** New `Landscape` composition and 16:9 copies of templates, layout and QA, leaving 9:16 code untouched. Faster first video and zero risk to Shorts, but duplicated layout logic drifts and every future feature is built twice — worse with all three modes in scope.
- **C. Render tall, then crop/pad to wide.** Dropped: contradicts "drawn wide from the start".

## Design (decided)

### Format value and where it is recorded

- `script.json` `format`: `"short-9x16"` (existing, default) | `"landscape-16x9"` (new). Schema: `z.enum([...]).default("short-9x16")` so old files still parse.
- `brief.md` gets `Format: 16:9` (written by `new-video` only when 16:9; absent = 9:16), like `Mode:`/`Voice:`. The scene-director copies it into `script.json`; validate errors if `brief.md` and `script.json` disagree (same pattern as the channel consistency check).
- `npm run new-video` gains `--format 9:16|16:9`.

### `/make-video` question

Asked with the other set-up questions, right after the visual mode (skipped on `--resume` or when `--format` is passed):
"Aspect ratio" → `(Recommended) 9:16 — vertical Short` / `16:9 — landscape (YouTube long-form)`.

### One format resolver

`src/render/format.ts` becomes the single place that maps a format to its frame:
- `FORMATS = { "short-9x16": { width: 1080, height: 1920 }, "landscape-16x9": { width: 1920, height: 1080 } }`, fps stays 30.
- `formatOf(script)` / `frameFor(format)`; `MAX_FRAMES`/`FIT_FRAMES` logic is unchanged (duration-driven, not frame-driven).
- The render plan (`src/render/plan.ts`) gets `canvas: { width, height }` and `layout` (below), so `remotion/` reads sizes from the plan (it can't import runtime code from `src/`).

### Style bible per format

Each `channels/<id>/style_bible.yaml` keeps today's top-level `canvas` / `safe_zones` / caption placement as the 9:16 values (so existing channels need no edit) and may add:

```yaml
formats:
  landscape-16x9:
    canvas: { width: 1920, height: 1080 }
    safe_zones: { top: 0.05, bottom: 0.08, left: 0.04, right: 0.04 }   # no phone UI: title-safe margins
    captions: { position_y_pct: 0.86 }                                 # lower band
    headline_band: { y: [60, 220] }
    stage: { top: 0, left: 0, width: 1920, height: 1080 }   # full-frame art (see "Text over full-frame art")
```

The style-bible loader fills 16:9 defaults (the values above) when a channel has no `formats.landscape-16x9`, so every channel works in 16:9 immediately; channels can override. `remotion/lib/styleBible.ts` defaults mirror this. `platforms` gains `youtube_long: { aspect: "16:9" }`.

### 9:16 stays pixel-identical (builder's call, recorded)

Today's 9:16 layout lives in `remotion/theme.ts` (`LAYOUT`: stage top 280 / height 1060, captions top 1330, `content`, `mascot`) and does not match the style bible (`position_y_pct` 0.62 × 1920 = 1190). To honour the anti-goal, **the current `theme.ts` numbers become the 9:16 layout defaults verbatim**; the 9:16 style-bible keys keep their current meaning and are not re-applied to layout. The regression snapshot compares 9:16 `plan.json` before/after **ignoring only the new `canvas` and `layout` fields**, plus a rendered-still pixel comparison for one fixture scene. Reconciling `theme.ts` with the 9:16 style bible is out of scope (it would move existing videos).

### Text over full-frame art (owner's decision)

In 16:9 the illustration fills the whole 1920×1080 frame (no separate stage band). Headline and captions are drawn **over** the art:
- Captions sit in the lower band with a soft dark gradient scrim behind them (colors from the style bible), so QA's `min_caption_contrast_ratio` is measured against the scrim, not the art.
- The headline (infographic presentation only) sits in the top band, also over a scrim.
- 16:9 art is always full-frame: the SVG viewBox must be `0 0 1920 1080`; there is no stage-sized 16:9 art. Illustrators keep the caption band and the headline band visually calm (no faces, key props or small detail there) — the 16:9 counterpart of today's 9:16 safe-band rules.

### Templates rearranged for wide (owner's decision)

Every Remotion template gets a real 16:9 layout, not a widened 9:16 one:
- `Timeline.tsx`: horizontal timeline across the frame.
- `CharacterBullets.tsx`: character on one third, bullets on the other two thirds.
- `Split.tsx`: side-by-side comparison.
- `StatPop.tsx`: number on one side, label/illustration on the other.
- `common.tsx`, `Captions.tsx` (both paths), `FollowBadge.tsx` (9:16 only, see below) and the `content` / `mascot` regions of `LAYOUT` become per-format; the 16:9 style-bible block therefore also gets `content` and `mascot` regions (with loader defaults).
- Each template picks its layout from `plan.layout.orientation` (`"portrait" | "landscape"`); the 9:16 branch is today's code unchanged.

### Shorts-only behaviour (owner's decision)

16:9 videos are regular YouTube videos, not Shorts:
- **Ending:** a normal outro scene with no loop tail (`LOOP_TAIL` off) and no follow badge.
- **Length:** no default 60 s cap. The `/make-video` duration question decides; when `targetDurationSeconds` is unset on a 16:9 video, validate requires it rather than assuming 60 s.
- **QA / qa-reviewer:** hook check loosened to ~5 s (exact value in the style bible's 16:9 block), no loop-seam check, no Shorts platform caps.
- **Publisher:** writes YouTube long-form metadata (longer title allowed, chapters-ready description, no Shorts/Reels/TikTok hashtags such as `#shorts`); thumbnail is the 1280×720 `ThumbnailWide`.
- The make-video duration question offers longer options first when 16:9 is chosen (e.g. 3 min recommended, 60 s / 90 s / 5 min / custom).

### Render pipeline (all hard-coded sizes become plan-driven)

Files that hard-code 1080/1920 today and must read `plan.canvas` / `plan.layout`:
- `remotion/templates/*.tsx` (see "Templates rearranged for wide"), `remotion/Captions.tsx`.
- `remotion/Root.tsx` (composition + `Thumbnail` still size from the plan; `ThumbnailWide` 1280×720 stays), `remotion/Short.tsx`, `remotion/Illustration.tsx` (full-bleed detection uses the plan's viewBox, not a 1080×1920 regex), `remotion/Thumbnail.tsx`, `remotion/theme.ts` (layout constants become plan-driven functions), `remotion/characters/CharacterCast.tsx`, `remotion/fx/FxOverlay.tsx`, `remotion/three/Scene3D.tsx`, `remotion/sample.ts`.
- `src/render/remotion.ts`, `src/cli/video.ts` (draft scale `720/1080` becomes `720/min(width,height)`).
- `src/script/svg.ts` / `src/script/rigJoints.ts`: viewBox defaults/hints from the format.
- `src/cli/check-scenes.ts`: review-sheet tiles 270×480 (9:16) or 480×270 (16:9), and the grid adapts.
- **3D / 2.5D:** `assets/blender/studio.py` `reset_scene(width, height)` and the review/still/animation resolutions take the frame from the CLI args (`--width/--height` passed by `src/render/blender.ts`), 720p draft = 1280×720 for 16:9. Camera framing helpers get a 16:9 default (wider FOV/placement). The blender-artist/2.5D sticker placement reads the frame size from args.
- **Thumbnail:** 16:9 videos use the 1280×720 `ThumbnailWide` composition as their main thumbnail; 9:16 keeps the vertical one (the wide one stays optional for Shorts as today).

### Validation and QA

- `validate`: `format` consistency with `brief.md`; each 2D SVG's root viewBox must match the format's canvas (full-bleed) or be the existing stage-sized art; on-screen text/headline rules use the format's bands.
- `qa` (`src/qa/validate.ts`, `npm run qa`): resolution target = the format's canvas; safe-zone and caption checks use the format's values; duration rules unchanged; the Shorts-only checks (e.g. platform caps tied to 9:16 presets) apply only to 9:16.

### Agents and docs

Each of these gets a short "Frame" rule: read `Format:`/`format`, use the canvas and bands from the style bible, and (for 16:9) the wide-staging rules:
- `art-director` (model-sheet framing, thumbnail plan), `scene-director` (writes `format`, shot sizes), `illustrator` (viewBox `0 0 1920 1080`, characters placed off-centre on thirds with room in the direction they face, horizon and lower-band rules for a short frame), `scene-reviewer` (judges against the frame), `blender-artist` (camera for 16:9), `motion-graphics`, `qa-reviewer`, `publisher` (16:9 titles may be longer; thumbnail 1280×720).
- `.agents/skills/make-video/SKILL.md` (new question, `--format`, resume reads `Format:`), `render.md`/`new-short.md` if they mention 9:16, `docs/STYLE_GUIDE.md`, `docs/THUMBNAIL_GUIDE.md`, `docs/SCRIPT_SYNTAX.md`, README.

### Testing

- Unit: format resolver, style-bible per-format defaults/overrides, plan carries canvas/layout, schema default, brief/script format consistency, SVG viewBox check per format, check-scenes sheet tiles, QA resolution target per format, new-video `--format`.
- Regression: the existing 9:16 fixture videos produce identical plans (snapshot of `plan.json` before/after) — guards the anti-goal.
- Smoke: a 16:9 fixture rendered through Remotion stills (2D), and a Blender audit/still run with 16:9 args (skipped like today's Blender tests when Blender isn't installed).
- Agent-files tests: each listed agent mentions the frame rule; make-video mentions the aspect-ratio question.

## Left to the builder

- Exact 16:9 default values for caption/headline bands, scrim strength, the 16:9 hook limit, and template thirds (the numbers above are starting points; tune against a rendered sample).
- How `theme.ts` layout constants are restructured (functions of `plan.layout` vs. a context provider).
- Blender 16:9 camera defaults per framing helper.
- Task order, as long as 9:16 stays green after every task.

## Rollout

Build behind the default: until the make-video question ships, nothing selects 16:9, so each task can merge safely. Finish with one real 16:9 sample per mode (2D, 2.5D, 3D) on a short topic.
