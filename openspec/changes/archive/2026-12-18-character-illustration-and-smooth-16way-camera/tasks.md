# Tasks

## 1. Phase 1 — Continuous 16-Way Smooth Camera & Rig Morphing

- [x] 1.1 Refactor `viewWhileTurning` in `remotion/lib/actor3d.ts` to compute continuous `relYaw`-driven `torsoScaleX`, `faceShiftX`, shoulder/leg X anchors, `farEyeScaleX`, `recedingEarScaleX`, and smooth `sin(relYaw)` arm/leg Z depth across all `360°` without the `isBack`/`isSide`/`dir` boundary gate or `Math.PI / 16` threshold; verify with unit tests in `tests/remotion/` asserting continuity across `0°`, `90°`, `180°`, and `270°` and backward-compatible canonical 16-way values.
- [x] 1.2 Add vertex-matched closed-outline resampling (`resampleClosedOutline`) and `morphHeadOutline(absYawRad)` in `remotion/lib/profileShapes.ts` (with `2°` quantized geometry caching in `remotion/three/ProfileParts.tsx`) and derive dynamic ear/hair anchor alignment from `edgesAt(morphedPts, y)`; verify with unit tests checking consistent vertex count, winding, and smooth vertex deltas across `0°..180°`.
- [x] 1.3 Wire continuous receding-feature scale-out (`farEyeScaleX`, `recedingEarScaleX`), smooth arm/leg Z ordering, and camera-elevation vertical face parallax (`cameraPitch` → bounded `faceShiftY`) in `remotion/three/Character2D3D.tsx`; verify with unit tests for the pure pitch-parallax helper and `npm run typecheck`.

## 2. Phase 2 — Face, Nose, and Mouth Illustration Upgrades

- [x] 2.1 Add optional `noseShape` (`"straight" | "button" | "aquiline" | "broad"`) to `CharacterAppearanceSchema.facialFeatures` in `src/script/scriptJson.ts` and document it in `docs/CHARACTER_BIBLE.md`, `docs/SCRIPT_SYNTAX.md`, `README.md`, and `.claude/agents/art-director.md` / `.claude/agents/scene-director.md`, then run `npm run sync-agents`; verify with `npm test` (including `tests/agents/agent-files.test.ts`).
- [x] 2.2 Add sculpted per-`eyeShape` (`round`, `almond`, `hooded`, `wide`) sclera contours, tapered curved upper-lash arcs, curved blink strokes, and sculpted front nose shapes (`makeFrontNoseShapes`) in `remotion/lib/anatomyShapes.ts`, and render them with a lower-iris highlight crescent, mood-driven cheek/temple core shadow, and continuous `relYaw`-driven `ThreeQuarterNose` projection in `remotion/three/Character2D3D.tsx` and `remotion/three/ProfileParts.tsx`; verify with unit tests in `tests/remotion/` and `npm run typecheck`.
- [x] 2.3 Upgrade `CurvedMouth2D` and `makeCurvedMouthShape` in `remotion/three/Character2D3D.tsx` (with pure contour builders in `remotion/lib/anatomyShapes.ts` / `remotion/lib/profileShapes.ts`) to render organic contoured open visemes with fitted teeth and tongue, tapered closed smile/frown ends with a subtle lower-lip shadow crescent, and continuous 3/4 yaw foreshortening; verify with unit tests for mouth contour geometry and `npm run typecheck`.

## 3. Phase 3 — Body, Hands, and Barefoot Illustration Upgrades

- [x] 3.1 Replace rectangular `planeGeometry` folds in `Torso2DPart` (`remotion/three/CharacterAppearanceLayers.tsx`) and `SideTorsoPart` (`remotion/three/ProfileParts.tsx`) with tapered curved `THREE.Shape` folds (armpit folds reactive to arm lift) and a silhouette-clipped side-torso core shadow, add far-limb depth darkening (~8–12%) in `Character2D3D.tsx`, and upgrade `sampleRibbonHalfWidth` in `remotion/lib/hoseLimb.ts` to smooth anatomical taper curves; verify with unit tests in `tests/remotion/` confirming exact endpoint/midpoint widths and smooth interpolation.
- [x] 3.2 Upgrade `cartoonHandTexture` in `remotion/three/Character2D3D.tsx` to use sculpted Bézier palms, tapered fingers, thin (`4–5px`) open interior finger creases under the existing bold outer silhouette halo, and subtle baked cel-shading, and add `"three-quarter"` to `HandFacing` and `resolveHandFacing` in `remotion/lib/actor3d.ts`; verify with unit tests covering `resolveHandFacing` across all 16-way views and `npm run typecheck`.
- [x] 3.3 Add `barefoot-front` (foreshortened five-toe silhouette) to `remotion/lib/anatomyShapes.ts`, refine `barefoot` side silhouette (big-toe rise, staggered toe peeks, soft arch shadow) and back heel/Achilles view, remove the solid `INK` toe block in `Footwear2D` (`remotion/three/Character2D3D.tsx`), and add a seamless bare-ankle skin bridge for `barefoot`/`sandals`/`waraji`; verify with unit tests covering `makeFootwearShape` and `remotion/lib/footwear.ts`.

## 4. Integration, Docs & Final Verification

- [x] 4.1 Update `docs/ARCHITECTURE.md` to reflect continuous 16-way morphing, sculpted face/mouth/hand/barefoot rendering, and `noseShape`; verify `tests/agents/` passes with no stale doc or agent copies.
- [x] 4.2 Run `npm run typecheck` and `npm test` and confirm all unit and agent-sync tests pass cleanly.
- [x] 4.3 Run `npm run check-scenes -- <sample-script.json> --sheet` on a scene featuring close-up faces, gesturing hands, bare feet, and a 3D camera orbit, and visually inspect the contact sheet to confirm no silhouette pops, clipped features, or ink seams.

## Workflow follow-up

- Archive the change (`openspec-archive-change`) after implementation and visual verification are approved.
