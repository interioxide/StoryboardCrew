# 3D Polish, Character Acting & Cinematic Camera Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the 19 rendering mistakes found in the Three.js mode and upgrade lighting, textures, ink outlines, character acting and camera work to a polished-cartoon look.

**Architecture:** All motion and framing maths stays in pure, unit-tested functions in `remotion/lib/` (`actor3d.ts`, `camera3d.ts`, new `ink3d.ts`). React/Three components in `remotion/three/` only consume them. New script fields are optional zod fields in `src/script/scriptJson.ts`; `src/render/plan.ts` resolves word-timed fields into `atPct` before rendering.

**Tech Stack:** Remotion 4.0.547, @remotion/three, @react-three/fiber 9, three 0.187, zod, vitest, world-atlas.

**Spec:** `docs/superpowers/specs/2026-11-29-3d-polish-acting-camera-design.md` (mistake IDs M1–M19 are referenced below)

## Global Constraints

- Free, OSS, CPU-only; no paid APIs, no render-time network calls (CLAUDE.md rule 1). PMREM `RoomEnvironment` is built into three: no HDR download.
- `remotion/` imports only `import type` from `src/` (CLAUDE.md rule 6).
- No `Math.random`, `Date.now` or wall-clock time in render code; everything derives from frame numbers and spec strings (deterministic renders).
- Never hardcode channel colours or names; mood colours stay in `Environments.tsx` `LIGHTING`.
- Every new script field is `.optional()` with the old behaviour as default; all existing `videos/*/*/script.json` must still pass `npm run validate`.
- `npm run typecheck` and `npm test` pass after every task. Never commit `videos/`.
- Ink colour is `INK = "#1D1D1F"` everywhere.

## Review Focus

- A scene with **zero characters** (s14) and actor-aware cameras or `shots`: framing fit falls back to the scene centre, never NaN. → Task 13 test.
- A reaction with `atWord` beyond the narration's word count (TTS dropped a word): clamp to the last word, never throw. → Task 10 test.
- **GLB props** get outlines without mutating the cached GLTF scene shared between scenes (cloned per instance). → Task 3 test via `buildInkHull` on a cloned group.
- **Two characters** with the same `id` or no `id`: blink offsets and gaze targets still differ and resolve (fallback key `role-position-index`). → Task 6 test.
- `shots` whose cut lands **inside a reaction blend** or during a walk: the camera cuts, but character state does not reset (characters evaluate on scene frame, not shot frame). → Task 14 test.

---

### Task 0: Checkpoint the current work in progress

The working tree already holds about 1,000 lines of uncommitted Three.js changes across the files this plan edits.

- [x] **Step 1:** Owner chose to commit: checkpoint `670b3f1`.
- [x] **Step 2:** `npm run typecheck && npm test`: PASS (428 tests).

**Order of execution:** Phase A → Phase E → Phase B → Phase C → Phase D.

---

## Phase A — Mistakes

### Task 1: Soft shadows, exposure and environment light (M1, M2)

**Files:**
- Modify: `remotion/three/Scene3D.tsx` (ThreeCanvas props)
- Modify: `remotion/three/Environments.tsx` (`LightMood`, `LIGHTING`, new `<MoodEnvironment>`)
- Test: `tests/remotion/environment3d.test.ts` (create)

**Interfaces:**
- Produces: `LightMood` gains `envIntensity: number` and `exposure: number`; `export function moodFor(lighting: Scene3dSpec["lighting"]): LightMood` in `Environments.tsx`. Values: day `{envIntensity: 0.55, exposure: 1.0}`, golden `{0.5, 1.05}`, night `{0.32, 1.15}`, dramatic `{0.36, 1.1}`, noir `{0.3, 1.1}`.

- [ ] **Step 1: Failing test:** `moodFor` returns `envIntensity` within (0, 1] and `exposure` within [0.9, 1.3] for all 5 lightings, and night's `envIntensity` is lower than day's.
- [ ] **Step 2:** Run `npx vitest run tests/remotion/environment3d.test.ts`. Expected: FAIL (`moodFor` not exported).
- [ ] **Step 3:** Implement. `ThreeCanvas shadows="percentage"` (PCF, which is soft in r182+) and `gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: mood.exposure }}`. In `Environment3D`, a `MoodEnvironment` component builds `new PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture` once per renderer (`useMemo` on `gl`), assigns `scene.environment` and `scene.environmentIntensity = mood.envIntensity`, and disposes on unmount. Add `shadow-normalBias={0.02}` on the key light.
- [ ] **Step 4:** Run the test. Expected: PASS. Render one still (`npm run check-scenes -- <script.json> --sheet`; Task 17 adds multi-frame output); `grep -c PCFSoftShadowMap` on the log must be `0`.
- [ ] **Step 5:** Commit `fix(three): soft PCF shadows, mood exposure, offline RoomEnvironment IBL`.

### Task 2: Map fixes (M7, M8)

**Files:**
- Modify: `remotion/maps/GeoMap.tsx:6` (`countries-110m` → `countries-50m`)
- Modify: `remotion/templates/` file that exports `HostPlusMap`
- Modify: `src/script/checks.ts` (`checkScriptJson`)
- Test: `tests/remotion/geomap.test.ts`, `tests/script/checks.test.ts`

**Interfaces:**
- Produces: `export function unknownHighlightCountries(names: string[]): string[]` in `remotion/lib/geoMap.ts` (pure; uses the 50m feature names plus the existing alias matcher). `checkScriptJson` reports `scene <id>: geoMap highlight "<name>" not found` for each unknown name.

- [ ] **Step 1: Failing tests:** `unknownHighlightCountries(["Singapore","Philippines","Atlantis"])` returns `["Atlantis"]`. A `checkScriptJson` fixture with `highlightCountries: ["Atlantis"]` yields one error containing `Atlantis`. A HostPlusMap render test (follow the `templates-landscape.test.ts` pattern): when `scene.geoMap` is set, the output contains no element with `data-testid="placeholder-land"`.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement. Switch to 50m. In `HostPlusMap`, add `data-testid="placeholder-land"` to the placeholder card and render that card only when `!scene.geoMap`; title and route label stay.
- [ ] **Step 4:** Run `npx vitest run tests/remotion/geomap.test.ts tests/script/checks.test.ts`. Expected: PASS. Render the s10 still: Singapore is highlighted, and the beige wedge card is gone.
- [ ] **Step 5:** Commit `fix(map): 50m borders include Singapore; no placeholder land over a real geoMap`.

### Task 3: Ink outlines on every 3D object (M5, owner request)

**Files:**
- Create: `remotion/lib/ink3d.ts`, `remotion/three/Inked.tsx`
- Modify: `remotion/three/Environments.tsx` (replace `InkBox` internals; cones, roofs, clouds, stage, posts), `remotion/three/SetPieces.tsx` (all shapes), `remotion/three/Props3D.tsx` (non-box meshes and GLB models)
- Test: `tests/remotion/ink3d.test.ts`

**Interfaces:**
- Produces:
  - `export function inkHullScale(size: [number, number, number], thickness: number): [number, number, number]`: per-axis scale `1 + 2*thickness/axisSize`, so a small object gets the same world-space line weight as a big one.
  - `export function buildInkHull(object: THREE.Object3D, thickness: number): THREE.Group`: for each mesh, a sibling mesh with the same geometry, `MeshBasicMaterial({ color: INK, side: BackSide, fog: true })`, scaled by `inkHullScale` of its bounding box. It never mutates the input.
  - `<Inked thickness?: number = 0.035 creases?: boolean = true>{mesh children}</Inked>`: renders the children, their hull, and (if `creases`) `EdgesGeometry(geo, 35)` line segments at opacity 0.78.
  - `InkBox` keeps its props and uses `Inked` internally.

- [ ] **Step 1: Failing tests:** `inkHullScale([2,1,0.5], 0.035)` equals `[1.035, 1.07, 1.14]` (to 3 dp). `buildInkHull` on a group holding one `BoxGeometry` mesh returns a group with 1 mesh whose material is `BackSide` and colour `#1D1D1F`, and the source group's child count is unchanged.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement and apply it everywhere listed. For GLB models: `useMemo(() => SkeletonUtils.clone(gltf.scene))`, then `buildInkHull(clone, 0.03)`. Clouds use `thickness 0.05` and `creases false`. Signs keep their canvas border and also get a hull.
- [ ] **Step 4:** Run tests. Expected: PASS. In stills of s3, s4 and s12, cones, columns and trees show a dark silhouette line.
- [ ] **Step 5:** Commit `feat(three): ink silhouette + crease outlines on all 3D objects`.

### Task 4: World-scaled textures and surface detail (M4)

**Files:**
- Modify: `remotion/three/textures.ts`, `remotion/three/Environments.tsx`
- Test: `tests/remotion/textures.test.ts` (create; pure helper only)

**Interfaces:**
- Produces: `export function worldRepeat(planeSize: [number, number], tileMetres: number): [number, number]`. Tile sizes (metres per texture tile): wood `2.0` (8 planks of 0.25 m), tile `2.4`, cobble `1.6`, asphalt `4.0`, water `6.0`. `getGroundTexture(kind, color)` returns `{ map, bumpMap }` at 512px; `bumpMap` is a greyscale canvas drawn by the same routine with colour fills removed.

- [ ] **Step 1: Failing test:** `worldRepeat([96,96], 2.0)` equals `[48, 48]`; `worldRepeat([26, 8.8], 2.0)` equals `[13, 4.4]`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Clone the cached texture before setting `repeat` (cache key includes the repeat). Use `bumpScale 0.6` on wood and cobble, `0.25` on tile and asphalt. Harbor: the pier deck uses wood, and its front face gets a darker wood texture. Stage: the ground around the stage becomes `tile` in the mood's fog colour, so the stage no longer floats over a void. The courtroom wall uses `getWallPanelTexture` with wainscot panels at 512px.
- [ ] **Step 4:** Run the test. Expected: PASS. In stills, s8 shows plank widths at about ¼ of character width, the s1/s2 pier is wood, and s4 has no dark void.
- [ ] **Step 5:** Commit `fix(three): world-scaled 512px textures with bump maps; textured pier and stage surround`.

### Task 5: Characters take the scene light; set-piece overlap check (M3, M6)

**Files:**
- Modify: `remotion/three/Character2D3D.tsx` (`Flat2DPart` material), `remotion/three/Scene3D.tsx`
- Modify: `src/script/checks.ts`
- Test: `tests/remotion/character2d3d.test.ts`, `tests/script/checks.test.ts`

**Interfaces:**
- Produces: `export function characterShading(lighting: Scene3dSpec["lighting"]): { emissiveIntensity: number; tint: string }` in `remotion/lib/actor3d.ts`. Values: day `{0.12, "#FFFFFF"}`, golden `{0.12, "#FFE9C7"}`, night `{0.08, "#C7D6F5"}`, dramatic `{0.1, "#F5C7D0"}`, noir `{0.08, "#DCE3EE"}`. `Character2D3D` takes a new prop `lighting`.
- Produces: `checkScriptJson` warns `scene <id>: character "<id|role>" stands inside set piece "<setPiece.id>"` when the character's ground point (x, z) lies within any set-piece part's XZ footprint (part pos + setPiece pos, size/2 + 0.25 margin) and that part's top is higher than 0.6.

- [ ] **Step 1: Failing tests:** `characterShading("night").emissiveIntensity < characterShading("day").emissiveIntensity`. A checks fixture with a character at `x: -1.6, z: 0` and a bench part `size [4,0.9,1]` at `[0,0.45,0]` produces exactly one warning containing `stands inside`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. In `Flat2DPart`, set `emissive` to `tint` multiplied with the part colour, and `emissiveIntensity` from `characterShading`.
- [ ] **Step 4:** Run the tests. Expected: PASS. Run `npm run validate` on the Singapore video: it prints the s4 warning.
- [ ] **Step 5:** Commit `fix(three): characters shade with scene mood; warn when characters stand inside set pieces`.

---

## Phase E — Reference look (from `specs/2026-11-29-reference-short-review.md`)

Runs after Phase A and before Phase B. Owner decision: keep 3D, cartoon-styled.

### Task E1: Toon shading for the world (R1)

**Files:** Create `remotion/three/toon.ts`; modify `Environments.tsx`, `SetPieces.tsx`, `Props3D.tsx`, `Inked.tsx`. Test: `tests/remotion/toon.test.ts`.

**Interfaces:**
- Produces: `export function toonGradient(steps: 3): THREE.DataTexture`: a 3×1 `RedFormat` texture with values `[0.45, 0.75, 1.0]`, `NearestFilter`, cached. `export function toonMaterialProps(color: string, map?: Texture, bumpMap?: Texture): THREE.MeshToonMaterialParameters`. All environment, prop and set-piece `meshStandardMaterial` become `meshToonMaterial` with these props. `envIntensity` in Task 1's table is capped at 0.25.

- [ ] **Step 1: Failing test:** `toonGradient(3).image.data` equals `[115, 191, 255]` (Uint8), and two calls return the same instance.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement and swap the materials. **Step 4:** Run tests. Expected: PASS. In stills, surfaces show 3 flat light bands with no glossy highlights.
- [ ] **Step 5:** Commit `feat(three): 3-step toon shading for environments, props and set pieces`.

### Task E2: Mood grade and practical lights (R2)

**Files:** Modify `src/script/scriptJson.ts`, `remotion/three/Scene3D.tsx`; create `remotion/three/Practicals.tsx`. Docs: `.claude/agents/scene-director.md`, `.claude/agents/art-director.md`, `docs/SCRIPT_SYNTAX.md`. Test: `tests/script/scene3d.test.ts`, `tests/remotion/environment3d.test.ts`.

**Interfaces:**
- Produces: schema `scene3d.practicals: z.array(z.object({ type: z.enum(["lamp","flashlight","window","door-crack","screen"]), pos: vec3, color: hexColor.optional(), target: vec3.optional(), intensity: z.number().min(0).max(3).optional() })).max(4).optional()`.
- Produces: `LightMood.grade: { color: string; opacity: number; blend: "multiply" | "soft-light" }`. Values: day `{#FFF4D6, 0.10, soft-light}`, golden `{#FFB86B, 0.18, soft-light}`, night `{#3B3FA8, 0.30, multiply}`, dramatic `{#7A2E5C, 0.24, multiply}`, noir `{#26324A, 0.30, multiply}`. Scene3D draws it as a full-frame div above the canvas and below the vignette.
- Practical rendering:
  - `lamp`: pointLight (distance 7) plus an additive radial glow sprite at 1.6 m.
  - `flashlight`: spotLight (angle 0.35, penumbra 0.6) toward `target`, plus an additive cone mesh at opacity 0.12.
  - `window`: rectAreaLight-like soft directional light from `pos`, plus a bright quad.
  - `door-crack`: a thin emissive quad at floor level plus a pointLight (distance 3).
  - `screen`: an emissive quad plus a pointLight (distance 3).
  - All glow sprites use one cached radial-gradient canvas texture.

- [ ] **Step 1: Failing tests:** schema parses 4 practicals and rejects 5; `moodFor("night").grade.blend === "multiply"`, and night's grade opacity is greater than day's.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS. A still with a `flashlight` practical shows a visible cone and a pool of light on the floor.
- [ ] **Step 5:** Commit `feat(three): per-mood colour grade and practical lights (lamp, flashlight, window, door-crack, screen)`.

### Task E3: Character rim light and face FX in 3D (R3)

**Files:** Modify `remotion/three/Character2D3D.tsx`, `remotion/lib/actor3d.ts`, `src/script/scriptJson.ts` (add `"face_flush"` to the `fx` enum); create `remotion/three/FaceFx3D.tsx`. Test: `tests/remotion/character2d3d.test.ts`.

**Interfaces:**
- Produces: `export function rimLight(lighting, keyPosX: number, facingSign: 1 | -1): { side: 1 | -1; color: string; width: number }`. The side is opposite the key light in the character's screen space. Width is 0.035 for night, dramatic and noir, 0.02 otherwise. The colour is the mood's `rim`. It is drawn as a second, offset silhouette of the torso and head in the rim colour, behind the ink outline.
- Produces: `<FaceFx3D fx={spec.fx} frame={frame} />`, flat shapes in head space at z +0.03. Placements:
  - `sweat_drop`: at [0.38, 0.62], sliding 0.04 down over 20 frames on a loop.
  - `blush`: two pink ellipses at opacity 0.55.
  - `face_flush`: a red gradient over the top 55 % of the head, opacity pulsing 0.35–0.55.
  - `anger_vein`: an ink cross at [0.3, 0.75].
  - `tears`: two blue streaks.
  - `shock_lines`, `gloom_lines`: 5 radiating or falling ink strokes.
  - `question_mark`, `exclamation`, `lightbulb`, `sparkles`: above the head at y 1.05, bobbing ±0.03.
  - Reaction beats accept `fx` too.

- [ ] **Step 1: Failing tests:** `rimLight("night", 8, 1).side === -1`; `rimLight("night",…).width > rimLight("day",…).width`; schema accepts `fx: "face_flush"`.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(actor): mood rim light and 3D face FX (sweat, flush, blush, marks)`.

### Task E4: Bendy limbs and line of action (R4)

**Files:** Modify `remotion/three/Character2D3D.tsx`, `remotion/lib/actor3d.ts`; create `remotion/lib/hoseLimb.ts`. Test: `tests/remotion/hoselimb.test.ts`.

**Interfaces:**
- Produces: `export function hoseLimbPoints(root: [number, number], upperRot: number, lowerRot: number, upperLen: number, lowerLen: number, segments = 12): [number, number][]`: a quadratic Bézier from root to the end effector (forward kinematics of the existing two angles), with the elbow/knee as the control point. Endpoints are exact.
- Produces: `ActorPose2D3D.lineOfAction: number` (−0.25..0.25). Values per action: sneak 0.22, lean 0.18, collapse −0.2, celebrate −0.12, shocked/gasp −0.1, others 0. The torso is drawn as a bent capsule: the top offset in x by `lineOfAction*0.6` and the head following.
- Limbs render as a `TubeGeometry`-free flat ribbon: `ShapeGeometry` built from the offset polyline (width 0.13 arms, 0.15 legs) with round caps, plus an ink ribbon 0.042 wider behind it. Hands and feet stay as today.

- [ ] **Step 1: Failing tests:** with `upperRot = lowerRot = 0`, the points are collinear and the last point equals `[root[0], root[1] - upperLen - lowerLen]`; with `lowerRot = 1.2`, the midpoint deviates from the straight chord by more than 0.02; the pose for `sneak` has `lineOfAction > 0.2`.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. Memoise geometry on rounded angles (2 dp) so the 60 per-frame rebuilds stay cheap. **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(actor): rubber-hose curved limbs and line-of-action torso bend`.

### Task E5: Set-dressing kit (R5)

**Files:** Create `remotion/three/dressing/index.tsx` (registry) and `remotion/three/dressing/*.tsx` (grouped: `furniture.tsx`, `wall.tsx`, `small.tsx`, `outdoor.tsx`); modify `src/script/scriptJson.ts`, `remotion/three/Scene3D.tsx`. Docs: `.claude/agents/art-director.md` (recurring props in `style-bible.md`), `.claude/agents/scene-director.md`, `docs/SCRIPT_SYNTAX.md`. Test: `tests/remotion/dressing.test.ts`, `tests/script/scene3d.test.ts`.

**Interfaces:**
- Produces: `DRESSING_KINDS` (exactly 30): sofa, armchair, lamp, floor-lamp, plant, poster, calendar, wall-phone, fridge, counter, bed, nightstand, clock, rug, window, door, desk, chair, bookshelf, tv, mug, pumpkin, sticky-note, sign, fence, bush, car, streetlight, trash-can, crate.
- Produces: schema `scene3d.dressing: z.array(z.object({ kind: z.enum(DRESSING_KINDS), pos: vec3, rotY: z.number().optional(), scale: z.number().min(0.3).max(3).optional(), color: hexColor.optional(), text: z.string().max(24).optional() })).max(16).optional()`. `text` is used by sticky-note, sign, poster and clock.
- Produces: `export const DRESSING_FOOTPRINT: Record<DressingKind, [w: number, h: number, d: number]>`, used by Task 5's "stands inside" check (extend it to dressing).
- Every kind is built from primitives wrapped in `<Inked>` with toon materials (E1). Real-world scale: sofa 2.1×0.85×0.9, door 0.9×2.1, and so on.

- [ ] **Step 1: Failing tests:** `DRESSING_KINDS.length === 30`; every kind has a footprint with all dimensions > 0; the schema accepts 16 items and rejects 17; the checks warning fires for a character standing inside a `sofa`.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS. Render a contact sheet of all 30 kinds (one still per kind via a fixture script in `tests/fixtures/dressing-gallery.script.json`) and check each reads at 9:16 thumbnail size.
- [ ] **Step 5:** Commit `feat(three): 30-piece ink-outlined set-dressing kit`.

### Task E6: New shot grammar (R6)

**Files:** Modify `src/script/scriptJson.ts`, `remotion/lib/camera3d.ts`, `remotion/three/Scene3D.tsx`. Test: `tests/remotion/camera3d.test.ts`.

**Interfaces:**
- Produces camera enum values:
  - `pov`: camera at the follow character's head height (1.55 × build height), looking at `secondaryPos`, or at the `prop-ecu` target when set; fov 52; the POV character is not rendered.
  - `top-down`: camera at subject + [0, 9, 0.01] looking straight down; billboard characters lie flat facing up in this mode only.
  - `foreground-ots`: secondary character placed 1.2 m from the camera, filling about 60 % of frame height on one side; subject 5–6 m behind.
  - `prop-ecu`: `scene3d.focusDressing: number` (index into `dressing`); camera 1.1 m from that item's centre; fov 30.
- `Scene3D` hides the POV character, and makes characters face up during `top-down`.

- [ ] **Step 1: Failing tests:** for `top-down`, `pos[1] - lookAt[1] > 8` and the horizontal offset is < 0.05; for `prop-ecu`, the distance to the dressing centre is 1.1 ± 0.1; for `pov`, `pos[1] ≈ 1.55`.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(camera): pov, top-down, foreground-ots and prop-ecu shots`.

### Task E7: Pacing rules and dissolve transition (R7, R8)

**Files:** Modify `src/script/scriptJson.ts` (transition enum gains `"dissolve"`), `remotion/fx/FxOverlay.tsx` or the scene sequencer in `remotion/Short.tsx` (12-frame cross-fade overlap), and `src/script/checks.ts`. Extend Task 13's test. Docs: `.claude/agents/scene-director.md`, `.claude/agents/animator.md`, `.claude/agents/scene-reviewer.md` (add the reference bar: subject height, a shot change every 2–3 s, never-static frame). Test: `tests/script/checks.test.ts`, `tests/remotion/camera3d.test.ts`.

**Interfaces:**
- Produces: a `checkScriptJson` warning `scene <id>: <n>s with no shot change (target ≤ 3s)`, from the estimated scene seconds (narration words / channel words-per-second) divided by `(shots?.length ?? 0) + 1`.
- Framing: for `shot: "MS"` with one actor, the projected head-to-foot height is ≥ 0.45 of the frame; for `"CU"`, the head is ≥ 0.25 of frame height. The head centre's NDC y lies in [0.2, 0.55] (upper third) in portrait.

- [ ] **Step 1: Failing tests:** a 6 s scene without shots gives 1 warning, and with 2 shots gives none; the framing assertions above for MS and CU.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. Dissolve uses overlapping `<Sequence>`s with an opacity ramp, so the outgoing scene keeps animating. **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(pacing): dissolve transition, shot-length warning, reference framing targets`.

---

## Phase B — Character acting

### Task 6: Per-character blink offset and eased expressions (M9, M10)

**Files:**
- Modify: `remotion/lib/actor3d.ts`, `remotion/three/Character2D3D.tsx`, `remotion/three/Scene3D.tsx` (pass `actorKey`)
- Test: `tests/remotion/character2d3d.test.ts`

**Interfaces:**
- Produces:
  - `export function actorKey(spec: CharacterSpec, index: number): string`: `spec.id`, or else `${role}-${position}-${index}`.
  - `export function blinkOffset(key: string): number`: deterministic string hash mapped into 0..89 frames. `Character2D3D` calls `isBlinking(frame + blinkOffset(key))`.
  - `Actor3dState` gains `prevExpression: ActorExpression` and `expressionBlend: number` (0..1, the same `blendSpanPct` as actions). `evaluateActorPose` computes face values for both expressions and lerps `browTilt`, `browLiftY`, `eyeHeight`, `mouthWidth` and `mouthHeight`; `mouthMood` and `mouthOpen` switch at blend ≥ 0.5.

- [ ] **Step 1: Failing tests:** `blinkOffset("hero") !== blinkOffset("villain")`, and both are within [0, 89]. `actorKey` for two id-less specs at different indexes differs. For a reaction `{atPct: 0.5, expression: "shocked"}` over 91 frames at 30 fps: at the reaction frame + 1, `eyeHeight` lies strictly between the neutral 0.115 and the shocked 0.135; at the reaction frame + 15, it equals 0.135.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(actor): per-character blink offsets and eased expression changes`.

### Task 7: Turn views while moving (M11)

**Files:**
- Modify: `remotion/lib/actor3d.ts`, `remotion/three/Character2D3D.tsx`
- Test: `tests/remotion/character2d3d.test.ts`

**Interfaces:**
- Produces: `ActorPose2D3D` gains `turn: number` (−1 = profile left, 0 = front, +1 = profile right). It is eased toward ±0.85 while `moveMode` is walk or sprint with `facing` left/right, toward ±0.4 when standing with `facing` left/right, and toward 0 for front, over 6 frames. The rig applies it as: torso and head `scaleX = 1 - 0.28*|turn|`; eyes, brows, nose and mouth shifted `0.14*turn`; the far ear hidden when `|turn| > 0.5`; the far arm drawn behind the torso; legs offset `0.06*turn` with stride swing. `flipX` is no longer used for sideways facing (only `turn`).

- [ ] **Step 1: Failing tests:** walking right (choreography from x −3 to 3, mid-scene) gives `turn > 0.8`; standing with `facing: "left"` gives `turn ≈ -0.4`; standing front gives `turn === 0`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Turn easing needs the previous facing: evaluate state at `frame - 6` and lerp. Pure, no React state.
- [ ] **Step 4:** Run. Expected: PASS. In the s7 still, the walker shows a profile-leaning face pointing the way they walk.
- [ ] **Step 5:** Commit `feat(actor): three-quarter/profile turn views while walking and facing`.

### Task 8: Gaze (M12)

**Files:**
- Modify: `src/script/scriptJson.ts` (`CharacterSpecSchema.lookAt`), `remotion/lib/actor3d.ts`, `remotion/three/Character2D3D.tsx`, `remotion/three/Scene3D.tsx`
- Modify: `docs/SCRIPT_SYNTAX.md`, `.claude/agents/scene-director.md` (document `lookAt`)
- Test: `tests/remotion/character2d3d.test.ts`, `tests/script/scene3d.test.ts`

**Interfaces:**
- Produces: schema `lookAt: z.union([z.literal("camera"), z.literal("speaker"), z.string().min(1).max(32)]).optional()` (a character id). Reaction beats also accept `lookAt`.
- Produces: `export function gazeOffset(self: [number,number,number], target: [number,number,number] | "camera", tSec: number, key: string): { x: number; y: number }`. Pupil offset is clamped to ±0.035 x and ±0.02 y in head space. A deterministic saccade adds ±0.008 x every 1.3–2.1 s (seeded by `key`). `"camera"` returns `{0,0}` plus the saccade.
- Default when `lookAt` is unset: with another character in the scene, a non-speaking character looks at the nearest other character; otherwise `"camera"`. `"speaker"` resolves to the character for which `shouldCharacterLipSync` is true.

- [ ] **Step 1: Failing tests:** a self at x=0 and a target at x=3 give `x > 0.02`; a target at x=−3 gives `x < -0.02`; `"camera"` gives `|x| ≤ 0.008`; schema parses `lookAt: "hero"` and an old script without `lookAt`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Eyes become a white sclera ellipse (`0.13 × eyeHeight+0.03`) plus an ink pupil offset by gaze. Blink squashes both.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(actor): gaze targets with pupils and deterministic saccades`.

### Task 9: Anticipation, overshoot and a pointing hand (M13)

**Files:**
- Modify: `remotion/lib/actor3d.ts`, `remotion/three/Character2D3D.tsx`
- Test: `tests/remotion/character2d3d.test.ts`

**Interfaces:**
- Produces: `export function actingBlend(t: number): number`. From t=0 to 0.2 it dips to −0.12 (anticipation); it peaks at 1.08 near t=0.7 (overshoot) and settles to 1 at t=1. It replaces `smoothstep` for `actionBlend` only; positions keep smoothstep. Each action change also adds a head nod: `headTiltZ += 0.06 * sin(π·t)` over the blend.
- Produces: `ActorPose2D3D.handR: "fist" | "point" | "open"`. It is `point` for pointing, point_object, point_viewer, point_up and count_fingers; `open` for present, presenting, shrug and celebrate; `fist` otherwise. The rig draws `point` as a circle plus a 0.05×0.16 finger shape in the arm's direction, and `open` as a circle plus a 0.16×0.06 thumb.

- [ ] **Step 1: Failing tests:** `actingBlend(0) === 0`, `actingBlend(0.15) < 0`, `max(actingBlend over 0.5..0.9) > 1.05`, `actingBlend(1) === 1`. The pose for `point_object` has `handR === "point"`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(actor): anticipation/overshoot acting blend and readable hand shapes`.

### Task 10: Word-timed reactions (M14)

**Files:**
- Modify: `src/script/scriptJson.ts` (`ActorReactionBeatSchema`), `src/render/plan.ts`
- Modify: `docs/SCRIPT_SYNTAX.md`, `.claude/agents/scene-director.md`, `.claude/agents/animator.md`
- Test: `tests/render/plan.test.ts`, `tests/script/scene3d.test.ts`

**Interfaces:**
- Produces: the reaction beat becomes `{ atPct?: number; atWord?: number (int ≥ 0); action?; expression?; lookAt? }`, refined so exactly one of `atPct` or `atWord` is present. `atWord` is a 0-based index into the scene's narration words as `parseTaggedNarration` counts them (tags excluded).
- Produces: `export function resolveReactionTimes(characters: CharacterSpec[], words: { startMs: number }[], durationFrames: number, fps: number): CharacterSpec[]` in `src/render/plan.ts`. It sets `atPct = (words[min(atWord, words.length-1)].startMs/1000*fps - 4) / (durationFrames-1)`, clamped to 0..1 (lands 4 frames before the word so the anticipation reads). It is applied when building each `ScenePlan.characters`. With empty `words` it maps to `atPct = 0`.

- [ ] **Step 1: Failing tests:** schema rejects a beat with both `atPct` and `atWord`, and one with neither. Resolve: words `[0, 400, 900]` ms, `atWord: 2`, 90 frames at 30 fps gives `atPct ≈ (27-4)/89`. `atWord: 9` with 3 words clamps to the last word. Empty words gives 0.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. `remotion/` keeps reading only `atPct` (it is always resolved by plan time); keep `atPct` required in the `remotion`-facing type via a `ResolvedCharacterSpec` type alias.
- [ ] **Step 4:** Run `npm test`. Expected: PASS. `npm run validate` still passes on all 4 existing videos.
- [ ] **Step 5:** Commit `feat(actor): reactions can be timed to a narration word (atWord)`.

### Task 11: Character variety (M15)

**Files:**
- Modify: `src/script/scriptJson.ts` (`build`), `remotion/lib/actor3d.ts`, `remotion/three/Character2D3D.tsx`
- Test: `tests/remotion/character2d3d.test.ts`

**Interfaces:**
- Produces: schema `build: z.enum(["slim","average","stocky","tall","short"]).optional()`.
- Produces: `export function bodyProportions(build: Build | undefined, key: string): { height: number; torsoW: number; headScale: number; eyeSpacing: number }`. Explicit builds: slim `{1.0, 0.76, 1.0, 0.16}`, average `{1.0, 0.88, 1.0, 0.16}`, stocky `{0.96, 1.04, 1.02, 0.17}`, tall `{1.1, 0.84, 0.98, 0.16}`, short `{0.88, 0.9, 1.04, 0.15}`. When `build` is unset: average, with key-hashed jitter `height ±0.04`, `torsoW ±0.05`, `eyeSpacing ±0.012`, so unnamed extras are never clones.

- [ ] **Step 1: Failing tests:** `bodyProportions("tall","a").height > bodyProportions("short","a").height`; with unset build, keys "a" and "b" give different `height` or `torsoW`, both within the jitter bounds.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. The rig scales its group Y by `height`, the torso width by `torsoW`, the head by `headScale`, and eye x by `eyeSpacing`. Feet stay on y=0.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(actor): body builds and deterministic proportion jitter`.

---

## Phase C — Cinematic camera

### Task 12: Subject-centred orbits and new moves (M18, owner request)

**Files:**
- Modify: `src/script/scriptJson.ts` (camera enum), `remotion/lib/camera3d.ts`, `remotion/three/Scene3D.tsx`
- Modify: `.claude/agents/scene-director.md`, `docs/SCRIPT_SYNTAX.md`
- Test: `tests/remotion/camera3d.test.ts`

**Interfaces:**
- Consumes: `Camera3dOptions.subject?: [number, number, number]`, the framing centre from Task 13 (until Task 13 lands, Scene3D passes the centroid of character positions, or `[0,0,0]` when there are none).
- Produces: camera enum adds `"orbit-around"`, `"orbit-reveal"`, `"arc-push"` and `"spiral-crane"`. All orbit and arc moves circle `subject`, not the origin.
  - `orbit-around`: 100° arc at radius 11 and height 3, roll ±0.012.
  - `orbit-reveal`: 160° arc starting behind-right of the subject (yaw +150°), rising from height 1.6 to 4.2, ending in front.
  - `arc-push`: 40° arc while the radius goes from 13 to 8.
  - `spiral-crane`: 120° arc while the height goes from 1.4 to 7.5 and the radius from 9 to 12, with lookAt y from 1.9 to 1.2.

- [ ] **Step 1: Failing tests:** for `orbit-around` with subject `[3,0,1]`, the horizontal distance from `pos` to the subject is 11 ± 0.2 at p=0, 0.5 and 1 (with handheld 0), and `lookAt[0]` stays within 0.3 of 3. `orbit-reveal` at p=0 has `pos[2] < subject[2]` (behind) and at p=1 `pos[2] > subject[2]`. `arc-push` distance is ≈13 at p=0 and ≈8 at p=1.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Existing `orbit-left` and `orbit-right` switch to `subject` too.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(camera): subject-centred orbits plus orbit-around, orbit-reveal, arc-push, spiral-crane`.

### Task 13: Character-aware framing fit and per-scene handheld seed (M17, M19)

**Files:**
- Modify: `remotion/lib/camera3d.ts`, `remotion/three/Scene3D.tsx`
- Test: `tests/remotion/camera3d.test.ts`

**Interfaces:**
- Produces: `export function frameSubjects(actors: [number,number,number][], aspect: number): { subject: [number,number,number]; minDistance: number }`. Each actor is a box of x ± 0.6, y 0..2.7. `minDistance` is the distance at which the union box fits the horizontal FOV with an 8% margin each side at the move's FOV. Empty `actors` gives `{ subject: [0,0,0], minDistance: 0 }`.
- `camera3dPose` gains `opts.minDistance` and `opts.seed: string`. After the move and the shot adjustment, if the camera-to-lookAt distance is below `minDistance`, push the camera back along the view ray. In portrait, set lookAt y so the tallest actor's head lands at 1/3 from the top (replacing the fixed `portraitLookYOffset`). The handheld phase adds `hash(seed) * 10` seconds.
- Scene3D passes every character's position at the current scene frame and `seed = scene id` (add a `sceneId` prop from `Short.tsx`).

- [ ] **Step 1: Failing tests:** three actors at x −2.8, 0, 2.8 and z 0 with `static` camera in portrait (`aspect 9/16`): projecting each box corner through the pose (helper `projectToNdc` in the test using `THREE.PerspectiveCamera`) gives |ndcX| ≤ 0.92. Empty actors give finite numbers. Two different seeds give different `pos[0]` at the same frame with `handheld: 0.35`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. ECU and CU shots honour an explicit `followTarget` and fit only that actor.
- [ ] **Step 4:** Run. Expected: PASS. Re-render stills: s1, s2 and s7 have no clipped characters, and s2, s3, s9 and s11 figures are larger.
- [ ] **Step 5:** Commit `feat(camera): framing fit around characters, headroom on thirds, per-scene handheld seed`.

### Task 14: Multi-shot cuts inside a scene (M16)

**Files:**
- Modify: `src/script/scriptJson.ts`, `src/render/plan.ts`, `remotion/lib/camera3d.ts`, `remotion/three/Scene3D.tsx`
- Modify: `.claude/agents/scene-director.md`, `docs/SCRIPT_SYNTAX.md`
- Test: `tests/remotion/camera3d.test.ts`, `tests/render/plan.test.ts`, `tests/script/scene3d.test.ts`

**Interfaces:**
- Produces: `scene3d.shots: z.array(z.object({ atPct?: number; atWord?: number; camera: CameraEnum; shot?: ShotEnum; followTarget?: string })).max(4).optional()`, with exactly one of `atPct`/`atWord` per shot. The first shot starts at 0 implicitly; `scene3d.camera` is the shot before the first cut. Plan resolves `atWord` with the same rule as Task 10 (no −4 frame lead: cuts land on the word).
- Produces: `export function activeShot(scene3d: ResolvedScene3d, pct: number): { camera; shot?; followTarget?; startPct: number; endPct: number }`. Scene3D evaluates `camera3dPose` with `frame - startFrame` and `durationFrames = shot length`. Characters still use the scene frame.
- 180° rule: `export function keepLineSide(prevPos, nextPos, a, b)`. If two consecutive shots put the camera on opposite sides of the line through the two main actors, mirror the next shot's x about that line.

- [ ] **Step 1: Failing tests:** `activeShot` with shots at 0.4 and 0.7 returns the base camera at pct 0.2, shot 1 at 0.5, and shot 2 at 0.9 with `startPct 0.7`, `endPct 1`. `keepLineSide` mirrors a pose that crosses the line and leaves a same-side pose unchanged. A character's x at the scene frame on either side of a cut is continuous (diff < 0.05).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(camera): up to 4 timed shots per scene with hard cuts and the 180-degree rule`.

### Task 15: Punch-in on emphasis words (M16)

**Files:**
- Modify: `remotion/lib/camera3d.ts`, `remotion/three/Scene3D.tsx`, `remotion/Short.tsx`
- Test: `tests/remotion/camera3d.test.ts`

**Interfaces:**
- Consumes: `ScenePlan.emphasisWordIndices` and `ScenePlan.words` (already in the plan).
- Produces: `export function emphasisPunch(frame: number, emphasisFrames: number[]): number`, returning 0..1. It rises over 3 frames, holds for 6, and decays over 10 (ease-out); overlapping punches take the max. `camera3dPose` gains `opts.punch` and applies `fov *= 1 - 0.07*punch`. Short.tsx converts emphasis word indexes to scene frames.

- [ ] **Step 1: Failing tests:** `emphasisPunch(10, [10]) === 0`, `emphasisPunch(13, [10]) === 1`, `emphasisPunch(19, [10]) === 1`, `0 < emphasisPunch(24, [10]) < 1`, `emphasisPunch(40, [10]) === 0`. A pose with `punch 1` has a smaller fov than with `punch 0`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit `feat(camera): subtle punch-in on emphasised narration words`.

### Task 16: Optional depth of field (go/no-go)

**Files:**
- Modify: `package.json` (`@react-three/postprocessing`, `postprocessing`; MIT), `src/script/scriptJson.ts` (`scene3d.dof: z.boolean().optional()`), `remotion/three/Scene3D.tsx`
- Test: `tests/render/landscape-smoke.test.ts` pattern, as a new `tests/render/dof-smoke.test.ts`

**Interfaces:**
- Default (from the reference review): `dof` is on automatically for `shot: "CU"`/`"ECU"`, `prop-ecu` and `foreground-ots`, unless `scene3d.dof === false`.
- Produces: when DOF is active, an `EffectComposer` with `DepthOfField({ focusDistance from camera→subject, focalLength 0.04, bokehScale 2.5 })`, rendered with `multisampling 0`.

- [ ] **Step 1:** Time a 9:16 render of the Singapore video's s6 (`npm run video` on a 1-scene fixture) before the change and record the seconds.
- [ ] **Step 2: Failing smoke test:** a still with `dof: true` renders without error, and its background-region pixel variance is lower than the same still with `dof: false`.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Re-time the render with `dof: true`. If it takes more than 1.5× the baseline, or two renders of the same frame differ (`ffmpeg -f framemd5`), revert this task and record the reason in the spec's Non-goals. Otherwise run the test. Expected: PASS.
- [ ] **Step 5:** Commit `feat(camera): optional depth of field` (or no commit if reverted).

---

## Phase D — Verification

### Task 17: Still-review CLI and end-to-end check

**Files:**
- Modify: `src/cli/check-scenes.ts` (add `--frames 0.15,0.85` and `--out <dir>` so stills can render outside `videos/`, with the default unchanged)
- Test: `tests/render/check-scenes-cli.test.ts`

- [ ] **Step 1: Failing test:** with injected `renderStills`, `--frames 0.15,0.85` requests 2 frames per scene at `startFrame + floor(d*0.15)` and `startFrame + floor(d*0.85)`.
- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Run `npm run check-scenes -- videos/kahit-ano-tl/how-singapore-overcame-corruption-and-whether-the/script.json --sheet --frames 0.15,0.85 --out /tmp/<scratch>`, and dispatch the `scene-reviewer` agent on the sheet. Expected: none of M1–M19 visible. Then run `npm run typecheck && npm test`. Expected: PASS.
- [ ] **Step 6:** Commit `feat(cli): multi-frame scene stills to any folder`. Ask the owner whether to re-render the Singapore video (`npm run video` + `npm run qa`).
