# Tasks

## 1. Pure Kneel Kinematics & Layout (`remotion/lib/actor3d.ts`)

- [x] 1.1 Add `KNEEL_HIP_Y`, `kneelAmount(state)`, `kneelSideLegs(dir, kneel)`, and `kneelLegLayout(kneel)` in `remotion/lib/actor3d.ts`, and update `postureForAction("kneel")` (`bodyOffsetY = -0.40`, arm/torso angles clear of the raised front knee) and the `action === "kneel"` leg rotation branch to mirror cleanly by facing direction; verify with unit tests in `tests/remotion/kneel.test.ts` that `kneelAmount` starts at `1` when opening in `kneel`, `kneelLegLayout(0)` matches standing leg coordinates, and forward kinematics place both the kneeling knee and planted ankle at ground contact (`y ≈ 0`) across body heights and left/right facings.
- [x] 1.2 Add transition continuity unit tests in `tests/remotion/kneel.test.ts` verifying that `standing` ↔ `kneel` reactions interpolate hip height, knee positions, and foot positions smoothly across frames with no single-frame jump (`< 0.12` per frame) and that `tests/remotion/character2d3d.test.ts` continues to pass (`npx vitest run tests/remotion/kneel.test.ts tests/remotion/character2d3d.test.ts tests/remotion/seatedlegs.test.ts`).

## 2. 2D-in-3D Kneel Rendering (`remotion/three/Character2D3D.tsx`)

- [x] 2.1 Update `remotion/three/Character2D3D.tsx` to read `kneel = kneelAmount(state)`, relax the hip-anchor floor from `0.64` to `lerp(0.64, KNEEL_HIP_Y, kneel)` and bypass leg-group vertical squash (`scaleY = 1`) when `kneel > 0`, and render the foreshortened front/back kneeling legs and footwear (with back-view shoe art when `profile.isBack`) using `kneelLegLayout(kneel)`; verify with `npm run typecheck` and `npx vitest run tests/remotion/kneel.test.ts tests/remotion/side-views.test.ts`.
- [x] 2.2 Update side and three-quarter `HoseLimb` rendering in `remotion/three/Character2D3D.tsx` when `kneel > 0` so far-leg culling (`profile.hideFarLeg`) is disabled, the leg root sits at the kneeling hip height (`lerp(0.92, KNEEL_HIP_Y, kneel)`), and the trailing kneeling foot rotates toes-down (`backShoeRotZ`) to rest on `y = 0`; verify both left and right facings render both legs grounded with no clipping.
- [x] 2.3 Anchor and vertically scale `DynamicLowerClothingLayer` and clerical/papal/royal robes in `remotion/three/Character2D3D.tsx` when `kneel > 0` (`scaleY = lerp(1, 0.58, kneel)` from the kneeling hip) so lower-garment hems stay above `y = 0`; add a unit/geometry check in `tests/remotion/kneel.test.ts` confirming hem clearance `>= 0` at `kneel = 1`.

## 3. Visual Verification, Docs & Final Checks

- [x] 3.1 Render a quick multi-view visual check (front, three-quarter left/right, side left/right, back, and a robed character kneeling) via `npm run check-scenes -- <temp-script.json> --sheet` in the scratch directory and inspect the contact sheet to confirm grounded knees/feet, tucked back shoes, clean arm clearance, and non-clipping robes across all views.
- [x] 3.2 Update `docs/CHARACTER_BIBLE.md` (and `README.md` if action behavior notes apply) to note the grounded one-knee `kneel` posture across front, side/three-quarter, and back views, and verify no stale references remain.
- [x] 3.3 Run `npm run typecheck` and `npm test` and confirm all checks pass with zero errors.
