# Unified Three.js Mode (2D Characters + 3D Environments): Design

Date: 2026-11-29 · Status: approved

## Intent

Today StoryboardCrew maintains three separate visual engines: DOM/SVG (`--mode 2d`), headless Blender with rasterized 2D sticker PNGs (`--mode 2.5d`), and headless Blender PBR (`--mode 3d`), plus an unused Three.js diorama renderer (`remotion/three/`). Maintaining three pipelines slows iteration, requires Blender + Python + resvg, and makes rendering 2.5D/3D slow on CPU.

The owner wants **one single visual mode** across the whole studio: **2D articulated cartoon characters inside stylized 3D environments**, rendered in **Three.js + Remotion** (inspired by *Ricks Clips*), while keeping **offline `geoMap`** scenes for geographic beats, both **9:16** and **16:9** formats, and removing Blender and all unused packages.

## Goals

- **2D characters created natively in Three.js:** Flat, bold-ink articulated 2D character rigs built with Three.js geometry/groups (head, torso, arms, legs, blinking eyes, brows, lip-synced mouths, hair/hats/outfits, held props) that track the camera (Y-axis billboarding), animate smoothly at 30 fps from `useCurrentFrame()`, move in `(x, y, z)` 3D space, and cast real shadows.
- **Camera, lights, and shadows:** Dynamic camera moves (`dolly-in`, `orbit-left`, `orbit-right`, `fly-over`, `low-angle-push`, `crane-up`, `follow-actor`, `chase-actor`, `static`) that can track moving characters, paired with directional/fill/rim lighting, fog, and `castShadow`/`receiveShadow` across characters, environments, and objects.
- **One single mode:** Drop `--mode 2d|2.5d|3d` selection and remove the Blender (`2.5d`/`3d`) and legacy SVG (`2d`) pipelines so every video uses the unified Three.js + `geoMap` renderer.
- **Clean dependency footprint:** Remove Blender scripts/code/agents/tests, sticker rasterization, SVG illustration pipeline, and uninstall `@resvg/resvg-js` (no longer needed).
- **Keep `geoMap`:** Retain `remotion/maps/GeoMap.tsx` (`d3-geo`, `topojson-client`, `world-atlas`) for map beats alongside Three.js scenes.
- **Keep `9:16` and `16:9`:** Both portrait Shorts (`1080×1920`) and landscape videos (`1920×1080`) work out of the box.

## Non-goals

- Supporting Blender rendering or `.py` scene scripts.
- Keeping legacy SVG `illustration` scenes or `--mode` flags.
- Photorealistic raytraced 3D (the look is intentionally bold, stylized, cel/ink-outlined 3D + crisp flat 2D characters).
- Runtime network calls to fetch `.glb` models or textures (all assets are local and licensed in `assets/LICENSES.csv`).

## Anti-goals (a failure even if it technically works)

- 2D characters tilting awkwardly backward when a crane/drone camera looks down (must use Y-axis cylindrical billboarding, not full spherical billboarding).
- Characters or props floating without grounded shadows on the 3D floor.
- Non-deterministic animation (`useFrame` with wall-clock `delta` or `Math.random()`) that causes flicker across Remotion render workers.
- Broken `geoMap`, `9:16`/`16:9` layout, captions, templates, audio, or QA gate.

## Constraints

- Free & open-source tools only; zero paid APIs or network calls at render time (`AGENTS.md`).
- Single source of truth: `channels/<id>/style_bible.yaml` and `channels/<id>/channel.json`.
- `remotion/` imports only types (`import type`) from `src/`.
- Fast single-pass rendering in Remotion (hardware WebGL via ANGLE on macOS; lightweight enough for SwiftShader CPU fallback).
- Run `npm run typecheck` and `npm test` before every commit; never commit `videos/`.

## Approaches Considered

- **Approach A — Pure Catalog (`script.json` → Built-in 3D Environments + `.glb` Props):** Simplest schema and rock-solid validation, but any topic-specific landmark or prop not in the catalog requires adding code or a new `.glb` first.
- **Approach B — Catalog + Composable 3D Set Pieces in `script.json` (Chosen):** Same declarative `script.json` core as A, plus a typed `setPieces` array so `scene-director` can compose topic-specific buildings, monuments, vehicles, road signs, or interiors out of styled 3D primitives (`box`, `cylinder`, `cone`, `arch`, `sign`) with ink outlines and shadows — zero generated code, full Zod validation, instant Remotion Studio preview.
- **Approach C — Per-Scene Generated `.tsx` Three.js Files:** Maximum per-scene freedom, but fragile (TS/runtime errors per video, dynamic bundling complexity, breaks the data-only `script.json` contract).

## Design (Decided)

### 1. Single Visual Mode & Removals

Every video renders through one unified pipeline: each scene in `script.json` has either `scene3d` (Three.js 2D-characters-in-3D-world) or `geoMap` (offline Natural Earth map).

**Removed:**
- **Blender pipeline:** `src/render/blender.ts`, `src/cli/catalog-models.ts`, `assets/blender/`, `.claude/agents/blender-artist.md`, `tests/blender/`, `tests/script/blender.test.ts`, `tests/fixtures/blender/`.
- **2.5D sticker rasterizer:** `src/render/sticker.ts`, `tests/render/sticker.test.ts`.
- **Legacy 2D SVG illustration pipeline:** `remotion/Illustration.tsx`, `src/script/svg.ts`, `src/script/rigJoints.ts`, `.claude/agents/illustrator.md`, `tests/script/rigJoints.test.ts` (and SVG-specific checks in `src/script/checks.ts`).
- **Package uninstalled:** `@resvg/resvg-js` (only imported by `src/render/sticker.ts` and `src/script/rigJoints.ts`).
- **CLI / Skill simplification:** Remove `--mode` flag from `new-video` and the 2D/2.5D/3D visual-mode question from `/make-video` (`brief.md` no longer needs `Mode:`; `script.json` drops `visualMode`, `illustration`, and `blender`).

**Kept:**
- `three`, `@react-three/fiber`, `@remotion/three`.
- `geoMap` (`remotion/maps/GeoMap.tsx`, `d3-geo`, `topojson-client`, `world-atlas`).
- `9:16` and `16:9` formats, multi-channel (`channels/<id>/`), templates, captions, TTS/Whisper, SFX/music, `Thumbnail` / `ThumbnailWide`, and `npm run qa`.

### 2. Native Three.js 2D Articulated Characters (`remotion/three/Character2D3D.tsx`)

Replaces the simple canvas-drawn `CharacterBillboard.tsx` with a flat, articulated Three.js character rig rendered as crisp 2D shapes in 3D space:

- **Y-Axis Billboarding:** The character's root `<group>` rotates around the Y axis only (`atan2(cam.x - pos.x, cam.z - pos.z)`) so the 2D character always faces the camera during orbits, crane shots, and chase cams without leaning backward.
- **Layered 2D Geometry (z-stacked by 0.01–0.02 units to prevent z-fighting):**
  - `body`: squash/stretch, breathing, hop, lean.
  - `legL` / `legR`: hip pivots driving deterministic walk/sprint/hop cycles when moving between waypoints.
  - `torso`: rounded 2D shape with bold `#1D1D1F` ink outline + costume overlays (`casual`, `suit`, `tunic`, `toga`, `labcoat`, `armor`, `uniform`).
  - `armL` / `armR`: shoulder + elbow pivots with upper arm, forearm, hand, and held prop (`briefcase`, `money`, `chip`, `document`, `chart`, `megaphone`, `magnifying-glass`, `gavel`, `sign`).
  - `head`: neck pivot with face shape, skin tone, hair/hat silhouette (`short`, `slick`, `spiky`, `long`, `bob`, `bald`, `cap`, `crown`, `helmet`), optional eyewear, blinking eyes (`isBlinking`), reactive brows, lip-synced mouth (`mouthShape` / `speakingNow`), and optional comic FX (sweat drop, shock lines, exclamation).
- **Shadows:** Every character mesh sets `castShadow` so the 2D silhouette casts a real directional shadow onto the 3D ground and nearby objects, plus a subtle ground contact disc so feet always feel planted.
- **3D Choreography & Reactions:** Characters support `(x, y, z)` waypoints (`atPct`, `x`, `z`, `mode: "stand" | "walk" | "sprint" | "hop"`, `facing`) and timed `reactions` (`atPct`, `action`, `expression`) evaluated purely from `useCurrentFrame()`.

### 3. 3D Environments, `.glb` Models & Composable Set Pieces

- **Built-in 3D Environments (`remotion/three/Environments.tsx`):**
  - Expanded presets: `city`, `road`, `courtroom`, `office`, `lab`, `harbor`, `historic-town`, `data-center`, `diner`, `map-ocean`, `stage`.
  - Each environment builds a cohesive stylized ground plane (`receiveShadow`), horizon/sky gradient, atmospheric fog, distant backdrop silhouettes, and ambient animated details (drifting clouds, water ripple, streetlamps).
- **Local `.glb` Prop Models (`assets/models/`):**
  - Optional `model: "<id>"` prop type loading licensed CC0 `.glb` files from `assets/models/<id>.glb` (registered in `assets/LICENSES.csv`) via Three.js `GLTFLoader`, enabling `castShadow` and `receiveShadow` on all child meshes. Zero network calls at render time.
- **Composable 3D Set Pieces (`setPieces` in `script.json`):**
  - Declarative array of grouped 3D structures (`name`, `position: [x, y, z]`, `rotationY`, `scale`, `parts[]`) where each part is a typed primitive (`box`, `cylinder`, `cone`, `arch`, `sphere`, `sign`) with dimensions, offset, color, optional `emissive`, optional `inkOutline` (default `true`), and `text` (for `sign` billboards/plaques).
  - Lets `scene-director` construct specific landmarks (e.g. a highway with a lone tree, a parliament facade, a judge's bench, a street sign, a boat) right in `script.json` with full Zod validation.

### 4. Camera, Lights & Shadows (`remotion/lib/camera3d.ts` + `remotion/three/Scene3D.tsx`)

- **Camera Modes:**
  - Static/environmental: `dolly-in`, `orbit-left`, `orbit-right`, `fly-over`, `low-angle-push`, `crane-up`, `static`.
  - Character-tracking: `follow-actor` (smooth side/3/4 tracking keeping the target character framed as they walk/run in 3D space) and `chase-actor` (dynamic behind/over-the-shoulder chase cam). Both compute the target actor's deterministic `(x, y, z)` position for the current frame via a shared `evaluateActor3d()` helper so camera and character stay locked in sync.
  - **Aspect-aware framing:** `camera3dPose` adjusts `fov` / distance for `landscape-16x9` vs `short-9x16` so subjects stay well-framed in both formats.
- **Lighting & Shadows:**
  - Moods: `day`, `golden`, `night`, `dramatic`, `noir`.
  - Each mood sets sky/fog color, hemisphere ambient light, directional key light (`castShadow`, `2048×2048` shadow map, `PCFSoftShadowMap`, bias-tuned to avoid shadow acne, shadow camera frustum fitted to the stage), fill light, and optional accent point/rim light.
  - All environments, props, set pieces, `.glb` models, and 2D characters participate in shadow casting/receiving.

### 5. Scene Review, Validation & Agent Roster

- **Validation (`npm run validate`):** Every scene must have `scene3d` or `geoMap` (validated by Zod); checks character positions, set piece bounds, `.glb` license entries, and format rules (`9:16` / `16:9`).
- **Contact-Sheet Review (`npm run check-scenes -- <script.json> --sheet`):** Renders 1 midpoint (or 3-frame) Remotion still per scene using `@remotion/renderer` `renderStill` and stitches them into `render/review/sheet.png` via FFmpeg, so `scene-reviewer` still visually inspects every scene before full video render.
- **Streamlined Agent Crew:**
  1. `researcher` → `research.md` (with `## Reference images` for real people's looks/colors)
  2. `scriptwriter` → `script.md` (owner approval checkpoint)
  3. `art-director` → `style-bible.md` (locked 60-30-10 palette, lighting arc, 2D character visual specs, recurring 3D set motifs)
  4. `scene-director` → `script.json` (`scene3d` environments, lighting, camera tracking, props/setPieces, 2D character choreography, and `geoMap` beats)
  5. `scene-reviewer` → `render/review/review.md` (reviews contact sheet)
  6. `publisher` → `metadata` + `titles.md`
  7. `qa-reviewer` → `qa_report.md`

### 6. Testing

- **Unit:** Updated `scriptJson` schema (no `visualMode`/`illustration`/`blender`; new `setPieces`, `follow-actor`/`chase-actor`, character choreography), deterministic `evaluateActor3d` + `camera3dPose`, `buildPlan` (9:16 & 16:9), `validate` CLI, `agent-files.test.ts` (no Blender/illustrator references).
- **Smoke (`RENDER_E2E=1`):** Render Remotion stills for both `9:16` (`1080×1920`) and `16:9` (`1920×1080`) featuring a 3D environment, set pieces, shadows, camera tracking, and a 2D Three.js character, plus a `geoMap` scene and thumbnail.
- **Dependency check:** Verify `@resvg/resvg-js` is removed from `package.json` and `npm run typecheck && npm test` passes cleanly.
