# Design

## Context

See `proposal.md` for motivation and scope. StoryboardCrew renders every video locally via Remotion + Three.js (`remotion/`) driven by a frame-exact `RenderPlan` produced by `src/render/plan.ts` from a Zod-validated `script.json` (`src/script/scriptJson.ts`). Per `AGENTS.md`:
- `remotion/` runs in a browser and may only `import type` from `src/`.
- Pure math modules in `remotion/lib/` are shared by both `src/` (checks/planning) and `remotion/` (rendering), so they must stay free of React and browser APIs.
- All timing (`atWord` / `atPct` → exact frames) is resolved in `src/render/plan.ts`, never in Remotion view components.
- Every visual calculation must be frame-deterministic (derived purely from `sceneFrame` / `worldFrame`, never `Math.random()` or mutable state).
- Renders must stay CPU-only friendly; heavier effects are gated behind `render_flags` in `channels/<id>/style_bible.yaml`.

## Goals / Non-Goals

**Goals:**
- Integrate pure-code, `$0`-API cinematic techniques inspired by `doorlessai/stickman-video-director` natively into StoryboardCrew's Three.js + Remotion pipeline without introducing Python dependencies, paid APIs, or 2K cutout plates.
- Keep all new schema fields and render flags strictly opt-in so existing videos render identically.
- Maintain fast unit-test coverage in `tests/` for every new math/planning/validation helper.

**Non-Goals:**
- Adding paid image/video generation APIs, cutout sprite sanitizers, or 2.5D matte-plate compositors.
- Adding a parallel Python Pillow/OpenCV render engine.
- Enforcing the >3s static-dwell rule as a hard render-blocking error (it is a non-blocking warning in `sceneWarnings`).

## Decisions

### 1. Native 3D Accordion & Portal Camera Moves (`remotion/lib/camera3d.ts`, `src/render/sfx.ts`)
- **Decision:** Add `whip-push-in`, `whip-pull-out`, and `portal-push-through` to `Camera3dSchema` and `camera3dPose()`. Use `ease("outBack", u)` (clamped against `backWallZ` and minimum subject distance) for `whip-push-in` so it snaps rapidly onto a character/prop in the first ~35–45% of the shot and settles smoothly; use `ease("inOutCubic", u)` for `whip-pull-out` and `portal-push-through`. Schedule a subtle `swish` SFX cue in `src/render/sfx.ts` when `whip-push-in` or `whip-pull-out` is active.
- **Alternative considered:** 2D CSS/Canvas zoom post-scaling (`StageCamera25D`). Rejected because our scenes are already true 3D; moving the Three.js camera produces real parallax, crisp vector/3D resolution, and accurate DoF automatically.

### 2. Hinged 3D `portal-doors` Set Piece (`remotion/three/SetPieces.tsx`, `src/script/scriptJson.ts`)
- **Decision:** Add `shape: "portal-doors"` to `SET_PIECE_SHAPES` with optional `openAtPct`, `openDurationPct`, and `openAngleDeg` fields. Render a stone/wood lintel and side jambs plus two child `<group>` door leaves pivoted at their outer vertical edges (`x = ±width/2`), rotating smoothly via `ease("inOutCubic", u)` from `worldFrame`.
- **Alternative considered:** 2D `warp_quad` texture skewing over a flat doorway image. Rejected because true 3D hinged meshes cast real shadows, respect camera angles, and work seamlessly with `portal-push-through`.

### 3. Scene-Level Radial Lighting Wave (`remotion/lib/lighting.ts`, `remotion/three/Environments.tsx`, `remotion/three/Vfx3D.tsx`)
- **Decision:** Add optional `lightingWave: { toMood, origin, atWord?, atPct?, durationSec? }` on `Scene3dSchema`. `src/render/plan.ts` resolves `atWord`/`atPct` to `startFrame` and `durationFrames`. During the wave window, `Environments.tsx` interpolates the active mood toward `toMood` via existing `blendLightMood()`, while `Vfx3D.tsx` renders an expanding translucent radial illumination ring (soft additive shader/torus-disc) centered on `origin`.
- **Alternative considered:** Dual full-scene WebGL render targets composited with a radial mask (`material_wave` style). Rejected for CPU-only render speed—rendering the entire 3D scene twice per frame would double CPU render time.

### 4. Targeted Close-Up Eye-Glance Micro-Acting (`remotion/lib/actor3d.ts`, `remotion/three/Character2D3D.tsx`)
- **Decision:** Add optional `eyeGlance: { direction: "left" | "right" | "up" | "down" | "target", targetPos?: [number, number, number], atWord?, atPct?, durationSec? }` on `CharacterSpecSchema`, resolved to frames in `src/render/plan.ts`. Compute a clamped pupil/eye offset in `remotion/lib/actor3d.ts` (smooth ease-in, hold, ease-out) and apply it inside `Character2D3D.tsx` without moving the head pivot.
- **Alternative considered:** Bitmask eye extraction from raster sprites (`WhiteMaskActor`). Unnecessary because StoryboardCrew's 2D-in-3D eyes are already procedural vector meshes.

### 5. Comic Motion FX, Opt-In CRT Overlay & Whiteboard Template (`remotion/fx/FxOverlay.tsx`, `remotion/templates/WhiteboardSketch.tsx`, `remotion/Short.tsx`)
- **Decision:**
  - Extend `FxOverlay.tsx` with `comic_burst` (12-ray expanding radial burst) and upgrade `speed_lines` to deterministic 24fps-stepped angular variation.
  - Add `render_flags.crt_finish: z.boolean().default(false)` to `StyleBibleSchema` (`src/config/styleBibleTypes.ts` + `remotion/lib/styleBible.ts`) and optional `crt: z.boolean().optional()` on `SceneSchema`. Implement CRT finish as a pure CSS/SVG lightweight overlay (repeating 2px scanline gradient, subtle radial vignette, curved bezel border, mild RGB drop-shadow/channel shift, and 2-frame horizontal `translateX` sync micro-twitch on scene entry frames `0..1`) rendered in `Short.tsx` **below** the caption layer.
  - Add `whiteboard-sketch` to `config/templates.json`, `remotion/templates/index.ts`, `src/render/templateProps.ts`, and `remotion/templates/WhiteboardSketch.tsx` using a pure-math serial stroke scheduler (`remotion/lib/whiteboardSchedule.ts`) guaranteeing `peakSimultaneousStrokes <= 1` via SVG `stroke-dashoffset`.
- **Alternative considered:** Full WebGL `ShaderPass` for CRT chromatic aberration and phosphor bloom. Rejected as default because `EffectComposer` extra passes add per-frame CPU overhead; CSS/SVG overlay + optional mild transform keeps CRT near-zero cost and strictly opt-in.

### 6. 6-Beat Cinema Grammar & >3s Static-Dwell Warning (`.claude/agents/scene-director.md`, `src/script/checks.ts`)
- **Decision:** Add a concise 6-beat shot-variety section to `.claude/agents/scene-director.md` (and run `npm run sync-agents`). In `src/script/checks.ts`, add a `sceneWarnings` check comparing estimated scene duration against `styleBible.alive_layer.max_static_s` when `camera === "static"` and no mid-scene `shots`, character movement/motion segments, `lightingWave`, or `portal-doors` animation are present.

## Risks / Trade-offs

- **Camera clipping on `whip-push-in` / `portal-push-through`** → Clamp `whip-push-in` against `backWallZ` and `minDistance` in `camera3d.ts`; unit-test both portrait (`9:16`) and landscape (`16:9`) bounds.
- **CRT overlay hurting caption legibility** → Composite the CRT overlay strictly beneath the caption layer in `Short.tsx` and keep scanline opacity subtle (`<= 0.12`).
- **Accessibility flash limit on `comic_burst` / `speed_lines`** → Keep `comic_burst` fade smooth and non-strobing; verify `maxFlashesInAnySecond` in unit tests.
- **Role sync drift** → Run `npm run sync-agents` after editing `.claude/agents/scene-director.md` and verify `tests/agents/agent-files.test.ts` passes.
