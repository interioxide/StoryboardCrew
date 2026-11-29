# Unified Three.js Mode (2D Characters + 3D Environments) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the three separate visual pipelines (`2d` SVG, `2.5d` Blender stickers, `3d` Blender) with one unified **Three.js + Remotion** renderer featuring flat articulated 2D characters in stylized 3D environments (with camera tracking, lighting, shadows, composable `setPieces`, and local `.glb` props) alongside offline `geoMap`, in both `9:16` and `16:9`, and remove Blender and `@resvg/resvg-js`.

**Architecture:** Every scene in `script.json` carries either `scene3d` (rendered by `remotion/three/Scene3D.tsx`) or `geoMap` (rendered by `remotion/maps/GeoMap.tsx`). A pure deterministic module (`remotion/lib/actor3d.ts` + `remotion/lib/camera3d.ts`) evaluates character `(x, y, z)` waypoints, walk cycles, reactions, and camera tracking poses directly from `useCurrentFrame()`. Native Three.js 2D character rigs (`remotion/three/Character2D3D.tsx`) use Y-axis billboarding and `castShadow`, while `Environments.tsx`, `Props3D.tsx`, and `SetPieces.tsx` render lit, shadow-receiving 3D sets.

**Tech Stack:** TypeScript (tsx), Zod, Vitest, Remotion, Three.js, `@react-three/fiber`, `@remotion/three`, `d3-geo` / `topojson-client` / `world-atlas`, FFmpeg.

**Spec:** `docs/superpowers/specs/2026-11-29-threejs-unified-mode-design.md`

## Global Constraints

- Free & open-source tools only; zero paid APIs or network calls at render time (`AGENTS.md`).
- Single source of truth: `channels/<id>/style_bible.yaml` and `channels/<id>/channel.json`.
- `remotion/` imports only types (`import type`) from `src/`.
- One single visual mode (no `--mode 2d|2.5d|3d`, no Blender, no legacy SVG `illustration`, no `@resvg/resvg-js`).
- Keep `geoMap`, `9:16` (`1080×1920`), `16:9` (`1920×1080`), multi-channel, templates, captions, TTS/Whisper, SFX/music, `Thumbnail`/`ThumbnailWide`, and `npm run qa`.
- Run `npm run typecheck` and `npm test` before every commit; never commit `videos/`.

## Review Focus

1. **Crane/fly-over camera looking down at a 2D character** → Y-axis billboarding keeps the character upright facing the camera horizontally (never tilted backward onto the floor) (Task 3 test).
2. **`follow-actor` / `chase-actor` camera when the referenced actor ID doesn't exist or has no waypoints** → falls back cleanly to `(0, 0, 0)` or `dolly-in` without throwing `NaN` (Task 2 test).
3. **16:9 vs 9:16 framing in Three.js** → `camera3dPose` adjusts FOV/distance for landscape vs portrait so characters' heads and feet stay inside the safe frame in both formats (Task 2 + Task 9 smoke tests).
4. **A scene missing both `scene3d` and `geoMap`** → `npm run validate` fails with a clear actionable error before render (Task 1 + Task 7 tests).
5. **Unlicensed or missing `.glb` model path in `scene3d.props`** → `npm run validate` catches missing `assets/models/<id>.glb` or missing `assets/LICENSES.csv` entry before render (Task 7 test).

---

### Task 1: Unified `script.json` Schema (`scene3d`, `setPieces`, 3D character choreography, `geoMap`)

**Files:**
- Modify: `src/script/scriptJson.ts`
- Modify: `src/script/checks.ts`
- Test: `tests/script/checks.test.ts`

**Interfaces:**
- Produces in `src/script/scriptJson.ts`:
  - `ActorChoreography3dBeatSchema`: `{ atPct: 0..1, x: -12..12, z: -12..12, mode?: "stand"|"walk"|"sprint"|"hop", facing?: "left"|"right"|"front" }`
  - `ActorReactionBeatSchema`: `{ atPct: 0..1, action?: ..., expression?: ... }`
  - `CharacterSpec` gains optional `id`, `hair`, `facialHair`, `eyewear`, `x`, `z`, `choreography?: ActorChoreography3dBeat[]`, `reactions?: ActorReactionBeat[]`
  - `SetPiecePartSchema`: `{ shape: "box"|"cylinder"|"cone"|"arch"|"sphere"|"sign", size: [w,h,d], pos?: [x,y,z], rotY?: number, color: hexColor, emissive?: hexColor, inkOutline?: boolean, text?: string }`
  - `SetPieceSchema`: `{ name: string, pos: [x,y,z], rotY?: number, scale?: number, parts: SetPiecePart[] (1..12) }`
  - `Prop3dSchema` gains optional `model?: string` (local `.glb` id) and `rotY?: number`
  - `Scene3dSchema`: `environment` expanded (`city`, `road`, `courtroom`, `office`, `lab`, `harbor`, `historic-town`, `data-center`, `diner`, `map-ocean`, `stage`), `lighting` (`day`, `golden`, `night`, `dramatic`, `noir`), `camera` (`dolly-in`, `orbit-left`, `orbit-right`, `fly-over`, `low-angle-push`, `crane-up`, `follow-actor`, `chase-actor`, `static`), `followTarget?: string`, `props`, `setPieces`, `accentColor`
  - Removes `visualMode`, `IllustrationSpecSchema`, `BlenderSpecSchema` from `ScriptJsonSchema` / `SceneSchema`.

- [ ] **Step 1: Write failing schema & validation tests** in `tests/script/checks.test.ts` covering: new `setPieces` + `follow-actor` + 3D character `choreography` parse cleanly; a scene with neither `scene3d` nor `geoMap` (unless `role === "outro"`) fails `checkScriptJson`; `follow-actor` with unknown `followTarget` warns or errors cleanly.
- [ ] **Step 2: Run** `npx vitest run tests/script/checks.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** updated Zod schemas in `src/script/scriptJson.ts` and scene checks in `src/script/checks.ts`.
- [ ] **Step 4: Run** `npx vitest run tests/script/checks.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(schema): unified Three.js scene3d schema with setPieces and 3D character choreography`.

---

### Task 2: Deterministic 3D Actor Choreography & Camera Tracking

**Files:**
- Create: `remotion/lib/actor3d.ts`
- Modify: `remotion/lib/camera3d.ts`
- Test: `tests/remotion/camera3d.test.ts`

**Interfaces:**
- Consumes: `CharacterSpec`, `Scene3dSpec` (Task 1).
- Produces:
  - `evaluateActor3d(spec: CharacterSpec, frame: number, durationFrames: number, fps: number): { x: number; y: number; z: number; moveMode: "stand"|"walk"|"sprint"|"hop"; stridePhase: number; facing: "left"|"right"|"front"; expression: CharacterSpec["expression"]; action: CharacterSpec["action"] }` in `remotion/lib/actor3d.ts`.
  - `camera3dPose(camera, frame, durationFrames, revealAt, opts?: { orientation?: "portrait"|"landscape"; targetPos?: [number, number, number] }): Camera3dPose` in `remotion/lib/camera3d.ts`, supporting `crane-up`, `follow-actor`, `chase-actor`, and landscape FOV adjustment.

- [ ] **Step 1: Write failing tests** in `tests/remotion/camera3d.test.ts`:
  - `evaluateActor3d` interpolates `(x, z)` smoothly across waypoints, applies hop arc on `y`, switches expression/action at `reactions[i].atPct`, and handles characters with no waypoints cleanly.
  - `camera3dPose("follow-actor", ...)` and `camera3dPose("chase-actor", ...)` track `targetPos` without `NaN` even when `targetPos` is omitted.
  - Landscape `orientation: "landscape"` adjusts FOV/distance cleanly vs portrait.
- [ ] **Step 2: Run** `npx vitest run tests/remotion/camera3d.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `remotion/lib/actor3d.ts` and upgrade `remotion/lib/camera3d.ts`.
- [ ] **Step 4: Run** `npx vitest run tests/remotion/camera3d.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(three): deterministic 3D character choreography and tracking cameras`.

---

### Task 3: Native Three.js 2D Articulated Character Rig

**Files:**
- Create: `remotion/three/Character2D3D.tsx`
- Delete: `remotion/three/CharacterBillboard.tsx`
- Test: `tests/remotion/character2d3d.test.ts`

**Interfaces:**
- Consumes: `CharacterSpec` (Task 1), `evaluateActor3d` (Task 2), `isBlinking` (`remotion/lib/motion.ts`).
- Produces:
  - `billboardYaw(camPos: [number,number,number], charPos: [number,number,number]): number` (exported pure helper: Y-axis cylindrical yaw `Math.atan2(camX - x, camZ - z)`).
  - `Character2D3D: React.FC<{ spec: CharacterSpec; frame: number; sceneFrame: number; durationFrames: number; fps: number; revealAt: number; talking?: boolean; mouthShape?: string }>` rendering layered flat 2D Three.js shapes (`torso`, `legs`, `armL`/`armR` with elbow bend + held prop, `head` with eyes/blink/brows/mouth/hair/hat/eyewear/facialHair, bold `#1D1D1F` ink outline meshes, `castShadow` on all silhouettes, grounded contact shadow disc).

- [ ] **Step 1: Write failing unit tests** in `tests/remotion/character2d3d.test.ts`:
  - `billboardYaw` faces the camera horizontally from front, left, right, and directly above (crane shot) with zero X/Z tilt.
- [ ] **Step 2: Run** `npx vitest run tests/remotion/character2d3d.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `remotion/three/Character2D3D.tsx` and delete `remotion/three/CharacterBillboard.tsx`.
- [ ] **Step 4: Run** `npx vitest run tests/remotion/character2d3d.test.ts` and `npm run typecheck` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(three): native Three.js 2D articulated character rig with Y-axis billboarding and shadows`.

---

### Task 4: Expanded 3D Environments, Composable `setPieces`, `.glb` Loader, Lights & Shadows

**Files:**
- Create: `remotion/three/SetPieces.tsx`
- Modify: `remotion/three/Environments.tsx`
- Modify: `remotion/three/Props3D.tsx`
- Modify: `remotion/three/Scene3D.tsx`

**Interfaces:**
- Consumes: `Scene3dSpec`, `SetPieceSpec` (Task 1), `evaluateActor3d`, `camera3dPose` (Task 2), `Character2D3D` (Task 3).
- Produces:
  - `SetPieces: React.FC<{ setPieces: SetPieceSpec[]; frame: number; fps: number; revealAt: number }>` rendering typed primitives (`box`, `cylinder`, `cone`, `arch`, `sphere`, `sign` with crisp canvas-textured text) with ink outlines, `castShadow`, and `receiveShadow`.
  - `Environments.tsx`: adds `road`, `courtroom`, `harbor`, and `noir` lighting; configures directional key light with `2048×2048` shadow map (`PCFSoftShadowMap`), fitted shadow camera bounds, hemisphere + rim light, and `receiveShadow` ground/structures.
  - `Props3D.tsx`: supports local `.glb` loading via `GLTFLoader` (`staticFile("models/<id>.glb")`) with shadow flags enabled on child meshes, plus existing stylized procedural props.
  - `Scene3D.tsx`: computes `targetPos` via `evaluateActor3d` when `camera` is `follow-actor` or `chase-actor`, passes `orientation` (`width > height ? "landscape" : "portrait"`) to `camera3dPose`, enables soft shadows on `<ThreeCanvas shadows="soft">`, and renders `Environment3D`, `Props3D`, `SetPieces`, and `Character2D3D[]`.

- [ ] **Step 1: Implement** `remotion/three/SetPieces.tsx`, expand `Environments.tsx` and `Props3D.tsx`, and wire `Scene3D.tsx`.
- [ ] **Step 2: Run** `npm run typecheck` and `npx vitest run tests/remotion/frame.test.ts` — Expected: PASS (no hardcoded 1080/1920).
- [ ] **Step 3: Commit** `feat(three): expanded 3D environments, composable setPieces, GLB loader, and soft shadows`.

---

### Task 5: Wire Unified Renderer in `remotion/` & `src/render/plan.ts`

**Files:**
- Modify: `remotion/Short.tsx`
- Modify: `remotion/Thumbnail.tsx`
- Modify: `remotion/templates/common.tsx`
- Modify: `remotion/sample.ts`
- Modify: `src/render/types.ts`
- Modify: `src/render/plan.ts`
- Modify: `src/qa/validate.ts`
- Test: `tests/render/plan.test.ts`, `tests/render/plan-format.test.ts`, `tests/remotion/frame.test.ts`

**Interfaces:**
- Removes `blenderClip`, `illustration`, `heroIllustration`, `visualMode` from `RenderPlan` / `ScenePlan` / `Short.tsx` / `Thumbnail.tsx`.
- `Short.tsx` renders either `<Scene3D>` (when `scene.scene3d`) or `<GeoMap>` (when `scene.geoMap`), plus background/templates/captions/FX/watermark as before.
- `Thumbnail.tsx` renders `<Scene3D staticMode>` or `<GeoMap>` for the hero scene.

- [ ] **Step 1: Update** `src/render/types.ts`, `src/render/plan.ts`, `src/qa/validate.ts`, `remotion/Short.tsx`, `remotion/Thumbnail.tsx`, `remotion/templates/common.tsx`, `remotion/sample.ts`.
- [ ] **Step 2: Update** `tests/render/plan.test.ts`, `tests/render/plan-format.test.ts` (and refresh `plan-format.test.ts.snap` for the simplified plan shape), and `tests/remotion/frame.test.ts`.
- [ ] **Step 3: Run** `npm run typecheck && npx vitest run tests/render/plan.test.ts tests/render/plan-format.test.ts tests/remotion/frame.test.ts` — Expected: PASS.
- [ ] **Step 4: Commit** `refactor(render): unify pipeline on Three.js scene3d and geoMap`.

---

### Task 6: Remove Blender, Sticker Rasterizer, Legacy SVG Pipeline & Uninstall `@resvg/resvg-js`

**Files:**
- Delete: `src/render/blender.ts`, `src/render/sticker.ts`, `src/cli/catalog-models.ts`, `src/script/svg.ts`, `src/script/rigJoints.ts`, `remotion/Illustration.tsx`
- Delete: `assets/blender/` (entire directory)
- Delete: `.claude/agents/blender-artist.md`, `.claude/agents/illustrator.md`
- Delete: `tests/blender/`, `tests/script/blender.test.ts`, `tests/script/svg.test.ts`, `tests/script/rigJoints.test.ts`, `tests/render/sticker.test.ts`, `tests/fixtures/blender/`
- Modify: `package.json` (remove `"catalog-models"` script and uninstall `@resvg/resvg-js` via `npm uninstall @resvg/resvg-js`)

- [ ] **Step 1: Delete** the obsolete files/directories and run `npm uninstall @resvg/resvg-js`.
- [ ] **Step 2: Grep** `src/ remotion/ tests/` for any remaining imports of deleted modules and clean them up.
- [ ] **Step 3: Run** `npm run typecheck` — Expected: PASS (after Task 7 CLI updates if any CLI file still imports them; fold CLI import removal into this commit if needed so every commit is green).
- [ ] **Step 4: Commit** `chore: remove Blender, sticker rasterizer, legacy SVG pipeline, and @resvg/resvg-js`.

---

### Task 7: Update CLI (`new-video`, `validate`, `check-scenes`, `video`)

**Files:**
- Modify: `src/cli/new-video.ts` (remove `--mode`; keep `--channel`, `--voice`, `--format`, `--duration`)
- Modify: `src/cli/validate.ts` (validate `scene3d` / `geoMap`, check `.glb` model file & `assets/LICENSES.csv` entry when `prop.model` is set)
- Modify: `src/cli/check-scenes.ts` (render Three.js/`geoMap` midpoint stills via `@remotion/renderer` `renderStill` and stitch contact sheet with FFmpeg — zero Blender/SVG logic)
- Modify: `src/cli/video.ts` (remove Blender rendering & sticker compilation; output `<slug>.mp4` directly from Remotion; copy `assets/models/` into Remotion `publicDir` when referenced)
- Test: `tests/video/slug.test.ts`, `tests/script/validate-cli.test.ts`, `tests/render/check-scenes-cli.test.ts`, `tests/render/video-cli.test.ts`

- [ ] **Step 1: Update** CLI tests for the unified single-mode contract (no `--mode`, `.glb` license check in `validate`, Remotion-based contact sheet in `check-scenes`).
- [ ] **Step 2: Implement** the CLI updates across `new-video.ts`, `validate.ts`, `check-scenes.ts`, and `video.ts`.
- [ ] **Step 3: Run** `npm run typecheck && npx vitest run tests/video tests/script tests/render` — Expected: PASS.
- [ ] **Step 4: Commit** `feat(cli): single-mode Three.js CLI, GLB license validation, and Remotion contact sheets`.

---

### Task 8: Update `/make-video` Skill, Agent Roster, Docs & `agent-files.test.ts`

**Files:**
- Modify: `.agents/skills/make-video/SKILL.md`, `.claude/commands/make-video.md`, `.agents/workflows/make-video.md`, `.claude/commands/new-short.md`
- Modify: `.claude/agents/art-director.md`, `.claude/agents/scene-director.md`, `.claude/agents/scene-reviewer.md`, `.claude/agents/qa-reviewer.md`
- Modify: `AGENTS.md`, `README.md`, `docs/STYLE_GUIDE.md`
- Modify: `tests/agents/agent-files.test.ts`

- [ ] **Step 1: Update** `/make-video` skill and commands to drop the 2D/2.5D/3D visual-mode question and route directly through `researcher` → `scriptwriter` → `art-director` → `scene-director` → `check-scenes --sheet` + `scene-reviewer` → `publisher` → `validate`.
- [ ] **Step 2: Update** `art-director.md` (3D palette/lighting + 2D Three.js character design specs from `research.md` + `refs/`), `scene-director.md` (`scene3d` environments, `setPieces`, `follow-actor`/`chase-actor` cameras, 2D character choreography, and `geoMap`), `scene-reviewer.md`, `AGENTS.md` (≤ 150 lines), and `README.md`.
- [ ] **Step 3: Update** `tests/agents/agent-files.test.ts` to enforce the unified Three.js + `geoMap` contract and assert no references to deleted `blender-artist.md` or `illustrator.md`.
- [ ] **Step 4: Run** `npx vitest run tests/agents` — Expected: PASS.
- [ ] **Step 5: Commit** `docs(agents): unify crew around Three.js 2D-characters-in-3D-worlds and geoMap`.

---

### Task 9: End-to-End 9:16 + 16:9 Three.js Smoke Tests & Full Verification

**Files:**
- Update: `tests/fixtures/video-16x9/script.json` (delete `tests/fixtures/video-16x9/assets/s1.svg`; use `scene3d` with `setPieces`, `follow-actor`, 2D character choreography + `geoMap` scene)
- Update: `tests/render/landscape-smoke.test.ts` (verify `9:16` `1080×1920` and `16:9` `1920×1080` Three.js + `geoMap` stills + `ThumbnailWide` `1280×720`)

- [ ] **Step 1: Update** `tests/fixtures/video-16x9/script.json` and `tests/render/landscape-smoke.test.ts`.
- [ ] **Step 2: Run** `npm run typecheck && npm test` — Expected: 100% PASS.
- [ ] **Step 3: Run** `RENDER_E2E=1 npx vitest run tests/render/landscape-smoke.test.ts` — Expected: PASS (verifies real WebGL Three.js render with 2D characters, 3D environment, setPieces, shadows, and `geoMap` in both 9:16 and 16:9).
- [ ] **Step 4: Commit** `test(render): unified Three.js + geoMap 9:16 and 16:9 smoke verification`.
