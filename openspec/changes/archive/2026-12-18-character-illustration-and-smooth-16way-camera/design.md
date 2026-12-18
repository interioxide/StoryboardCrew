# Design

## Context

See `proposal.md` for motivation and scope. All 2D character rendering lives in `remotion/three/` (`Character2D3D.tsx`, `ProfileParts.tsx`, `CharacterAppearanceLayers.tsx`), backed by pure, React-free, browser- and Node-safe math modules in `remotion/lib/` (`actor3d.ts`, `profileShapes.ts`, `anatomyShapes.ts`, `hoseLimb.ts`, `footwear.ts`, `camera3d.ts`). Per `AGENTS.md`:
- `remotion/` may only `import type` from `src/`.
- Pure math in `remotion/lib/` must stay deterministic from the frame number (no `Math.random()`, no cross-frame state) and fast on CPU-only renders.
- `tests/remotion/` validates pure math without launching a browser.

## Goals / Non-Goals

**Goals:**
- Eliminate all visible snaps across `0°` / `90°` / `180°` / `270°` during 3D camera orbits and 16-way character turns via continuous `relYaw` math and vertex-matched contour morphing.
- Upgrade face, nose, mouth, torso, hand, and barefoot illustration quality using procedural `THREE.Shape` geometry and cached `CanvasTexture` art—zero external textures, zero paid APIs, zero extra post-processing passes.
- Keep all existing `script.json` files 100% valid and backward-compatible.

**Non-Goals:**
- Converting 2D characters into full 3D rigged meshes or skeletal GLB avatars.
- Adding render-time shaders or GPU-only passes that break CPU-only Remotion rendering.
- Rewriting non-human monkey rig geometry (`monkeyFace.ts` already has dedicated 16-way snout/mask transforms and remains untouched except benefiting from continuous `relYaw`).

## Decisions

### 1. Continuous `relYaw` Driver Replacing Sector-Gated Lerp (`remotion/lib/actor3d.ts`)
- **Decision:** Keep the 16-way discrete `view: CharacterProfileView` enum on `CharacterProfileLayout` for compatibility with clothing, hair, and existing tests, while adding continuous fields (`relYaw`, `yawNorm` ∈ `[-1, 1]`, `farEyeScaleX`, `recedingEarScaleX`, `nearArmZ`, `farArmZ`) computed directly from `relYaw = wrapPi(worldYaw - cameraYaw)`. Remove the `if (lo.isBack === hi.isBack && lo.isSide === hi.isSide && lo.dir === hi.dir)` gate and the hard `Math.PI / 16` `hasCameraAngle` threshold in `viewWhileTurning`.
- **Rationale:** The discrete gate was the direct cause of pops at `front ↔ front-front-right`, `right-front-right ↔ right`, `right ↔ right-back-right`, and `back-back-right ↔ back`. Computing silhouette parameters continuously from `sin(relYaw)` / `cos(relYaw)` guarantees `C¹` continuity across the full `360°` circle while preserving exact values at the 16 canonical compass angles.
- **Alternative considered:** Adding 32 or 64 discrete lookup sectors. Rejected because discrete sectors still pop across `isSide`/`isBack` boundaries and bloat lookup tables.

### 2. Vertex-Matched Head Silhouette Morphing (`remotion/lib/profileShapes.ts`, `ProfileParts.tsx`)
- **Decision:** Add a pure helper `resampleClosedOutline(pts: Pt[], count = 48): Pt[]` that resamples `FRONT_HEAD_OUTLINE`, `HEAD_OUTLINES["three-quarter"]`, `HEAD_OUTLINES.side`, and `HEAD_OUTLINES["back-three-quarter"]` by arc length starting from the top crown (`x ≈ 0, y = max`) in consistent winding order, then `morphHeadOutline(absYawRad: number): Pt[]` that smoothly blends adjacent keyframes (`0°` → `45°` → `90°` → `135°` → `180°`). Cache quantized `2°` buckets in a small Map so Three.js `ShapeGeometry` is reused across similar frames without per-frame GC churn.
- **Rationale:** Morphing 48 vertices is trivial on CPU and eliminates the abrupt skull jump at `11.25°` and `78.75°`. Quantizing to `2°` keeps memory tiny (`≤ 91` geometries) while looking completely fluid at 30 fps.
- **Alternative considered:** Rebuilding `ShapeGeometry` every single frame with unquantized floats. Rejected to avoid unnecessary geometry allocations during long renders.

### 3. Camera Elevation Vertical Face Parallax (`remotion/lib/camera3d.ts`, `Scene3D.tsx`, `Character2D3D.tsx`)
- **Decision:** Compute `cameraPitch = Math.atan2(camPos[1] - headWorldY, Math.hypot(camPos[0] - charX, camPos[2] - charZ))` in `Character2D3D` (from the already-available `useThree().camera.position`) and map it via `clamp(cameraPitch, -0.5, 0.5) * -0.045` to a subtle `faceShiftY` on the facial-features group (eyes, brows, nose, mouth), clamped so eyes never collide with hairline or mouth with chin.
- **Rationale:** Zero schema or `Scene3D` prop plumbing needed; completely deterministic per frame and naturally enhances `drone-orbit`, `object-dive`, and `low-angle-push`.

### 4. Sculpted Face, Parametric Nose, and Organic Mouths (`anatomyShapes.ts`, `ProfileParts.tsx`, `Character2D3D.tsx`)
- **Decision:**
  - **Eyes:** Pre-build cached `THREE.Shape` contours per `eyeShape` (`round`, `almond`, `hooded`, `wide`) + matching curved upper-lash arc and curved blink stroke in `anatomyShapes.ts`. Add a subtle lower-iris highlight crescent inside the iris group.
  - **Facial cel-shading:** Add a soft contoured cheek/temple shadow shape clipped to the morphed head outline (placed opposite `rimX` at low alpha `~0.09`) and retain/refine the under-chin shadow on the neck.
  - **Nose:** Add optional `noseShape?: "straight" | "button" | "aquiline" | "broad"` to `CharacterAppearanceSchema.facialFeatures` (default `"straight"`). Replace the front nose `Flat2DPart` stick + bar with a sculpted `THREE.Shape` shadow wedge + tip arc + subtle nostril dots. Drive `ThreeQuarterNose` `scaleX` and `position.x` continuously from `abs(relYaw)` between `10°` and `82°`.
  - **Mouth:** Build a `makeOpenMouthShapes(w, h, visemeKind, yawForeshorten)` helper using `bandShape`-style curved upper-lip arch and jaw-drop lower curve so open speaking/shouting mouths (and their teeth/tongue) have organic curves rather than `Flat2DPart` rectangles. Taper `makeCurvedMouthShape` ends to `0.004` thickness at `±hw` and add a subtle curved lower-lip shadow crescent below the mouth.
- **Rationale:** Reuses the exact `Shape2DPart` / `ShapeGeometry` pipeline already proven in `GrinMouth2D` and `Torso2DPart`, keeping CPU cost flat.

### 5. Torso Folds, Far-Limb Darkening, and Smooth Limb Taper (`CharacterAppearanceLayers.tsx`, `ProfileParts.tsx`, `hoseLimb.ts`)
- **Decision:**
  - Replace the rectangular `planeGeometry` fold bars on `Torso2DPart` and `SideTorsoPart` with tapered curved `THREE.Shape` fold strokes and a clipped `makeSideTorsoShadowShape(torsoW, variant)` in `ProfileParts.tsx`.
  - In `Character2D3D.tsx`, compute a subtle far-limb color multiplier (`0.90` for far arm/leg, `1.0` for near, smoothly blended by `abs(sin(relYaw))`) applied to far-side skin/sleeve/trouser fills.
  - Upgrade `sampleRibbonHalfWidth` in `hoseLimb.ts` from piecewise linear to smooth Hermite/cosine interpolation between `[w0, w1, w2]` so arm and leg ribbons taper organically.

### 6. Illustrated Hands & View-Specific Barefoot (`Character2D3D.tsx`, `anatomyShapes.ts`, `footwear.ts`)
- **Decision:**
  - **Hands:** Refactor `cartoonHandTexture` (`Character2D3D.tsx`) to draw a sculpted Bézier palm, tapered finger polygons, and thin (`4.5px`) open interior crease strokes, relying on the existing 2-pass outer silhouette halo (`haloR = 10`) for the bold outer ink contour. Add soft alpha-blended palm-hollow and under-finger cel-shading inside the cached canvas, and add a `"three-quarter"` `HandFacing` variant selected automatically for 3/4 character angles (`resolveHandFacing` in `actor3d.ts`).
  - **Barefoot:** Add `barefoot-front` to `FootwearSilhouetteKind` in `anatomyShapes.ts` (foreshortened 5-toe foot with inner big toe and subtle inter-toe crease ticks), refine `barefoot` side silhouette (big-toe rise, staggered 2nd/3rd toe peeks, soft arch shadow, removing the dark `INK` pill at `Character2D3D.tsx:864`), refine `back` heel/Achilles contour for barefoot, and add a small bare-ankle skin bridge cap at the ankle joint when the lower shin is bare skin.

## Risks / Trade-offs

- **[Risk] Existing unit tests assert exact `torsoScaleX` or `faceShiftX` values at specific 16-way angles** → **Mitigation:** Ensure continuous trigonometric formulas match (or stay within tight tolerance of) the canonical 16-way anchor values at exact `k * 22.5°` angles, and update tests to also verify continuity across `0°`/`90°`/`180°` boundaries.
- **[Risk] Morphing head outline vertices might slightly misalign fixed ear/hair anchor coordinates at intermediate angles** → **Mitigation:** Derive ear anchor (`earPlacement`) and hair horizontal fit (`hairTransformForProfile`) dynamically from `edgesAt(morphedPts, y)` so ears and hair always stay locked to the live skull contour.
- **[Risk] Hand canvas cache growth from adding `"three-quarter"` facing** → **Mitigation:** Keep `HAND_TEX_MAX` LRU eviction (bump modestly from `320` to `400` if needed) so memory stays bounded.
- **[Risk] Changing `sampleRibbonHalfWidth` could subtly shift joint overlap at elbows/knees** → **Mitigation:** Keep `t = 0`, `t = 0.5`, and `t = 1` exact values (`w0`, `w1`, `w2`) unchanged and smooth only the curve between them, verified by `npm test`.

## Migration Plan

1. Implement in three isolated, testable phases (Phase 1: 16-way smooth camera/rig morphing; Phase 2: Face/Nose/Mouth; Phase 3: Body/Hands/Barefoot).
2. Run `npm test` and `npm run typecheck` after each phase.
3. Verify visually via `npm run check-scenes -- <sample-script.json> --sheet` on a close-up + orbit scene before archiving.
4. Update `docs/ARCHITECTURE.md`, `docs/CHARACTER_BIBLE.md`, and `.claude/agents/` (plus `npm run sync-agents`) in the final task.
