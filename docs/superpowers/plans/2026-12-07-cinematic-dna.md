# Cinematic DNA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** close the gaps in `docs/superpowers/specs/2026-12-07-rickclips-cinematic-dna-review.md`, so renders move like the 20 @RicksClips3000 reference Shorts.

**Architecture:** small, opt-out features layered on the existing pieces:
- schema `src/script/scriptJson.ts`
- plan `src/render/plan.ts`
- validator `src/script/checks.ts`
- camera `remotion/lib/camera3d.ts`
- renderer `remotion/three/*`
- transitions `remotion/lib/transitions.ts`
- QA `src/cli/qa.ts`

Every value comes from the channel style bible.

**Tech Stack:** TypeScript, zod, React Three Fiber in Remotion, three.js `examples/jsm/postprocessing` (MIT, CPU/WebGL, no network), vitest.

**Spec:** docs/superpowers/specs/2026-12-07-rickclips-cinematic-dna-review.md

## Global Constraints
- Free, open-source and CPU-only. No new paid or network dependencies (three's own postprocessing only).
- No hardcoded look values. New knobs live in `channels/<id>/style_bible.yaml` with defaults in `DEFAULT_STYLE_BIBLE`.
- `remotion/` imports only types from `src/`.
- Existing videos must still validate. New fields are optional.
- `npm run typecheck` and `npm test` must pass. Run `npm run sync-agents` after editing agent or command docs.

## Review Focus
- An old `script.json` with no `transition` must render with the new quick dissolve, not a hard cut, and must not error.
- Drift must not push the camera through a back wall (the existing backWallZ clamp runs after drift).
- Post FX must be switchable off (`render_flags.depth_of_field/bloom: false`) for slow machines.
- Inserts must not cover captions (they stay above the caption band).
- A slow-motion window must never stop the voice or caption timing (only the 3D world clock slows).

---

### Task 1: Never-still camera + static-frame QA
**Files:** `remotion/lib/camera3d.ts`, `remotion/three/Scene3D.tsx`, `remotion/Short.tsx`, `src/config/styleBibleTypes.ts` and `styleBible.ts` (src and remotion), the `camera` block of every `style_bible.yaml`, `src/cli/qa.ts`, tests in `tests/`.
- [x] Add a `minDriftPctPerS` option: the camera creeps toward the lookAt by that fraction of the distance per second. Test: a `static` camera pose at frame 0 and frame 60 differ.
- [x] Raise `cinemaGlide`'s linear carry from 0.12 to 0.3, so the end of a move keeps speed.
- [x] Add style bible `camera.min_drift_pct_per_s: 1.5`.
- [x] Add a QA metric for static-frame share. FAIL when over `pacing.max_static_frame_pct` (5).

### Task 2: Quick dissolve default + showy cap
**Files:** schema transition enum, `remotion/lib/transitions.ts`, `src/render/plan.ts`, `src/script/checks.ts`, style bibles, scene-director agent.
- [x] Add a `quick_dissolve` transition: 5 frames at 30 fps, renders like `dissolve`.
- [x] Add style bible `transitions.default: quick_dissolve` and `transitions.max_showy: 2`. Plan: a non-opening scene with no transition gets the default.
- [x] Validator: warn when the showy count (whip_swoop, sky_vault, whip_pan, speed_zoom, slide_*, wipes, shape_morph, iris) exceeds max_showy. This replaces the old soft-transition warning.

### Task 3: Camera-carried transition `camera_carry`, and the `fly-between` camera
- [x] `camera_carry`: in the overlap window the outgoing 3D camera surges forward and the incoming one arrives from behind, over a quick dissolve with motion blur. Test the pure `carryOffset(progress, role)`.
- [x] Shot `flyTo: [x, z]` and camera `fly-between`: the camera rises off the subject, travels to flyTo, and lands framing it. Test that the end pose is near flyTo.

### Task 4: Insert shots (show the word)
- [x] Add scene `inserts[]`, each `{ atWord, kind: phone|document|sign|ledger|clock|counter|photo, title, lines[], holdS }`, max 3 per scene.
- [x] Render a full-frame illustrated object with a slow push, a tilt, and the 3D stage blurred behind it (depth-of-field look). It stays above the caption band.
- [x] Agent rule: the scene-director gives each beat's key noun an insert or an ECU at its word. The scene-reviewer checks this.

### Task 5: In-world info boards
- [x] Add prop type `info-board`, variants `board | screen | billboard | tag | gauge`, with `lines[]` drawn on a canvas texture.
- [x] Agent rule: put facts on in-world boards. Template cards become optional. Set channel default `overlays: captions-only` (owner decision 2026-12-07).

### Task 6: Cinematic post FX
- [x] Add a `PostFx` component (EffectComposer, RenderPass, BokehPass focused on the framed subject, UnrealBloomPass). Use the existing CSS grade and vignette.
- [x] Add style bible `render_flags.depth_of_field` (default true), `bloom` (true), `dof_strength`, `bloom_strength`. Close-ups get stronger blur; wides get none.

### Task 7: Set density
- [x] Validator: warn when a non-ECU scene has fewer than `art.min_set_items` (8) setPieces, dressing, props, practicals and animals combined.
- [x] Art-director and scene-director rules: lived-in sets, one recurring hero prop, one story sign per location.

### Task 8: Acting
- [x] Add scene `groupReactions[]` (`{ atWord, action?, expression?, who: extras|all }`), expanded into each character's reactions in the plan.
- [x] Validator warns on quoted narration with no `speaking: true` character, and on a body scene over 3 s whose characters have no reactions.
- [x] Make `lying` visibly horizontal on the floor without a bed.
- [x] Add full-body actions `feet_on_desk`, `tumble`, `spin_chair` (mapped onto existing pose machinery).

### Task 9: Physics and slow motion
- [x] Add part animate `flip` (`{ axis, turns, atWord, durationPct }`) and VFX kind `money-burst`.
- [x] Add `scene3d.slowmo` (`{ atWord, durationPct, rate }`), which remaps the 3D world clock (characters, VFX, set pieces) but not the camera or audio.

### Task 10: Explode view + crowds
- [x] Add set piece `explode` (`{ atWord, distance, durationPct }`), which moves the parts out from the piece centre.
- [x] Add `scene3d.crowd[]` (`{ pos, rows, cols, spacing, colors, cheerAtWord }`): instanced simple bean figures that idle-bob and cheer.

### Task 11: Docs, agents, memory, sample render
- [x] Update `docs/SCRIPT_SYNTAX.md`, `docs/STYLE_GUIDE.md` and the agent files. Run `npm run sync-agents`.
- [x] Update memory `reference-camera-style` (quick dissolve now the default).
- [x] Re-render the Russia video and measure static frames and motion against the reference.
