# Tasks

## 1. Script Schema, Carry-Over & Validation

- [x] 1.1 Expand `CharacterFacingSchema` in `src/script/scriptJson.ts` to all 8 directions (`"front" | "front-left" | "left" | "back-left" | "back" | "back-right" | "right" | "front-right"`) and add optional `facingMode: z.enum(["world", "screen"]).optional()` on `CharacterSpecSchema`; verify with unit tests in `tests/script/` covering valid 8-way values, `facingMode`, and rejection of invalid facing strings.
- [x] 1.2 Update `src/script/carryOver.ts` and `src/script/checks.ts` so carried `facing` and `facingMode` preserve all 8 directions across scene cuts without breaking existing validation rules; verify with carry-over unit tests.

## 2. 8-Way Direction Math, Circular Turn Easing & Camera-Relative Resolver

- [x] 2.1 Implement pure 8-way compass helpers in `remotion/lib/actor3d.ts` (`facingToYaw`, `yawToFacing`, `facingHorizontalDir`, `resolveCameraRelativeFacing`) and extend `CharacterProfileView`, `CharacterProfileMode` (adding `"back-three-quarter"`), and `CharacterProfileLayout` (`isBackThreeQuarter`); verify with unit tests covering all 8 octants, exact 45° boundaries, `facingMode: "screen"`, and 360° camera orbit around a stationary character.
- [x] 2.2 Upgrade `evaluateActor3dCore`, `keepGoing`, `evaluateActor3d`, and `viewWhileTurning` in `remotion/lib/actor3d.ts` to quantize diagonal choreography vectors to 8 directions, compute frame-deterministic circular turn easing (`facingYaw`) over `TURN_EASE_FRAMES`, and accept camera yaw for camera-relative 8-way resolution; verify with unit tests for diagonal walking, `front`→`back` intermediate octant transitions, and out-of-order frame determinism.

## 3. Procedural Back-Three-Quarter Geometry & Clothing Profiles

- [x] 3.1 Add `back-three-quarter` head silhouette (`HEAD_OUTLINES["back-three-quarter"]`), trailing ear placement (`earPlacement`), rear hair outlines (`BACK_THREE_QUARTER_HAIR_OUTLINES`), and turned back torso fit (`TorsoFit` / `profileShapes.ts`) in `remotion/lib/profileShapes.ts` and `remotion/three/ProfileParts.tsx`; verify with unit tests checking geometry bounds, ear protrusion, and symmetry/mirroring between `back-left` and `back-right`.
- [x] 3.2 Extend `ClothingView` in `remotion/lib/clothing.ts` to include `"back-three-quarter"` (updating `lowerGarmentScale`, `beltBuckleWidth`, and rear-view helpers) and wire `back-three-quarter` rendering across `remotion/three/CharacterAppearanceLayers.tsx` (upper/outerwear rear details, lower rear pockets/bahag flap, headwear/hair, belt buckle omission, satchel strap); verify with unit tests in `tests/remotion/` for `clothing.ts` across all 5 profile modes.

## 4. 3D Character Rig, Scene & Camera Integration

- [x] 4.1 Wire camera-relative 8-way resolution (`camera.position` → `billboardYaw` → `viewWhileTurning`), `back-three-quarter` head/torso/limb/footwear/hand/prop rendering, and `facingHorizontalDir`-based rim lighting and gaze projection in `remotion/three/Character2D3D.tsx`; verify `isLyingAction` and `lieFlat` overrides remain intact and add unit tests for profile layout resolution across all 8 views and actions.
- [x] 4.2 Update `remotion/lib/sceneCamera.ts` (`facingSign` for looking-room framing using `facingHorizontalDir` on camera-relative facing) and `remotion/three/Scene3D.tsx` (partner reach direction, sprint dust vector, and 8-way mount yaw alignment); verify with unit tests in `tests/remotion/camera3d.test.ts` and `tests/remotion/sceneCamera.test.ts` covering diagonal `front-left`/`front-right`/`back-left`/`back-right` looking room and orbiting camera shots.

## 5. Agent Instructions & Documentation

- [x] 5.1 Document the 8-way `facing` values and `facingMode` (`"world"` vs `"screen"`) in `.claude/agents/scene-director.md` and run `npm run sync-agents`; verify `tests/agents/agent-files.test.ts` passes with no stale agent copies.
- [x] 5.2 Update `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, and `README.md` to document 8-way character directions and camera-relative 3D facing; verify referenced paths and examples match the implemented schema.

## 6. Final Verification

- [x] 6.1 Run `npm run typecheck` and `npm test` and confirm all unit tests, schema checks, and agent sync checks pass with zero errors.
