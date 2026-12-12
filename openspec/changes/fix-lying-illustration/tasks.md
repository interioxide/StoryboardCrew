# Tasks

## 1. Pure Lying Math, Posture & Camera Head Framing (`remotion/lib/actor3d.ts`)

- [x] 1.1 Add `isLyingAction`, `lyingAmount(state)`, and `lyingBodyLayout({ facing, bodyHeight, surfaceY, lying })` in `remotion/lib/actor3d.ts` to compute centered horizontal offset, facing-aware rotation/flip (keeping the face right-side up for both `left` and `right`/`front`), grounded surface elevation (`surfaceY + 0.26`), head-end `dx`, and elongated shadow scale; verify with new unit tests in `tests/remotion/lying-pose.test.ts` covering child/short/average/tall heights, `left` vs `right`/`front` mirroring, bed vs floor elevation, and `bodyBlend` interpolation.
- [x] 1.2 Split `case "lying":` from `case "carried":` in `postureForAction` (`remotion/lib/actor3d.ts`) to give living lying characters relaxed resting arms, subtle head rest, and gentle breathing while keeping `expression === "dead"` completely still; verify in `tests/remotion/lying-pose.test.ts` that living `lying` animates breathing and `dead` + `lying` has zero motion across frames.
- [x] 1.3 Update `headHeight()` and `headPoint()` in `remotion/lib/actor3d.ts` to accept optional `surfaceY` and use the centered, facing-aware head offset for `lying` and `sleeping`; update `tests/remotion/headheight.test.ts` and verify `npx vitest run tests/remotion/headheight.test.ts tests/remotion/lying-pose.test.ts` passes.

## 2. Resting-Furniture Obstacle Exemption & Validation (`remotion/lib/obstacles3d.ts`, `src/script/checks.ts`)

- [x] 2.1 Add `LYING_ACTIONS` (`lying`, `sleeping`) and `LYING_SURFACE_OBSTACLE_RE` (beds, sofas, couches, benches, cots, mats, daybeds, stretchers, sarcophagi, mattresses, futons, bunks) in `remotion/lib/obstacles3d.ts`, exempting lying characters from resting-furniture push-out (including smooth `bodyBlend` shifting) while keeping standing characters blocked by beds; verify with unit tests in `tests/remotion/obstacles3d.test.ts` (or a new lying-obstacle test block) confirming a lying character stays on a `bed` while a standing character is pushed clear.
- [x] 2.2 Verify `src/script/checks.ts` obstacle warnings respect the resting-furniture exemption (no false `stands inside set piece "bed"` warning for `lying`/`sleeping` characters on a `bed`) and add/update a validation unit test in `tests/script/` confirming `npm test` passes.

## 3. 3D Scene Elevation & Character Illustration (`remotion/three/Scene3D.tsx`, `remotion/three/Character2D3D.tsx`)

- [x] 3.1 Update `remotion/three/Scene3D.tsx` to pass `surfaceHeightAt(scene3d.dressing ?? [], x, z)` as `lieHeight` (and to camera `headPoint`/`headHeight`) for `lying` and `sleeping` characters in all camera modes (not only `top-down`) whenever `spec.y` is omitted; verify with `npm run typecheck`.
- [x] 3.2 Update `remotion/three/Character2D3D.tsx` to drive `lying` and `sleeping` from `lyingBodyLayout` and `lyingAmount`, adding relaxed lying leg bend (distinct from stiff standing legs), facing-aware orientation without upside-down faces, smooth `bodyBlend` transition, and an elongated body-length contact shadow resting on `surfaceY + 0.012`; verify no `carried` regression and `npm run typecheck` passes.

## 4. Verification & Regression Checks

- [x] 4.1 Run `npm run typecheck` and `npm test` and confirm all unit and agent-file tests pass with zero errors.
