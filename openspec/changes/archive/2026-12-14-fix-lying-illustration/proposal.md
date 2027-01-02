# Proposal

## Why

Characters performing the `lying` (and `sleeping`) action currently render as a stiff standing paper-doll rotated a fixed `+90°` around Z at `y = baseElevation + 0.34`, shifted off-center (`+1.15` along X), and pushed off `bed` dressing items by obstacle collision. As a result, a lying character placed on a bed either clips into the bed frame, gets shoved onto the floor beside the bed (triggering `stands inside set piece "bed"` warnings), or floats awkwardly with rigid upright limbs, fixed head-left orientation regardless of `facing`, and a mismatched circular floor shadow.

## What Changes

- **Grounded surface & bed elevation:** Automatically elevate `lying` and `sleeping` characters to the top of any underlying `bed` (or horizontal floor surface via `surfaceHeightAt`) in all camera modes—not just `top-down`—when `spec.y` is not explicitly overridden, and keep `headHeight()` / `headPoint()` aligned with that surface height.
- **Bed/lying obstacle exemption:** Exempt `lying` and `sleeping` characters from obstacle push-out against resting furniture (`bed`, `sofa`, `bench`, `cot`, `mat`, `sarcophagus`, `daybed`, `stretcher`) in `resolveCharacterObstacles` and `validate`, matching the existing `SEATED_ACTIONS` exemption so lying characters stay cleanly on their bed without false collision warnings.
- **Centered, facing-aware lying rig & relaxed posture:** Center the horizontal lying body symmetrically around `(state.x, state.z)` (accounting for `body.height` scaling), mirror head/feet direction cleanly from `facing` (`left` vs `right`, defaulting to head-left for `front`), replace the stiff standing-plank limb angles in `postureForAction("lying")` with a relaxed reclined pose (gentle knee bend, natural resting arms, head resting slightly propped/tilted, subtle breathing when alive vs stillness when `dead`), and draw an elongated body-length contact shadow beneath the lying figure.
- **Smooth lying transition & camera framing:** Interpolate smoothly via `bodyBlend` when a character transitions between upright and `lying` (while starting fully lying at frame 0 when a scene opens in `lying`), and update `headPoint()` so close-ups always track the actual facing-aware head end and elevated surface height.

## Capabilities

### New Capabilities
- `character-lying-pose`: Defines how 2D articulated characters render, elevate onto beds/surfaces, exempt resting furniture from obstacle push-out, orient by facing direction, articulate relaxed lying limbs, cast body-length contact shadows, and transition cleanly for the `lying` (and `sleeping`) actions across camera angles.

### Modified Capabilities
<!-- None — no existing spec defines `lying` or `sleeping` pose rendering. -->

## Impact

- **Existing videos:** Existing videos with characters using `action: "lying"` or `action: "sleeping"` **will render differently** — characters will rest properly centered on top of their bed or floor surface with relaxed reclined posture, facing-aware head/feet orientation, and an elongated contact shadow rather than sinking into bed frames or being pushed off-bed.
- **Affected code:**
  - `remotion/lib/actor3d.ts` (relaxed `lying` posture, `lyingAmount` / `lyingBodyLayout` helpers, facing-aware `headPoint` / surface-aware `headHeight`)
  - `remotion/lib/obstacles3d.ts` (resting-furniture exemption for `lying` and `sleeping`)
  - `remotion/lib/dressing.ts` (bed/surface top elevation consistency with `Bed` mattress top)
  - `remotion/three/Scene3D.tsx` (pass surface elevation to `Character2D3D` and camera `headPoint` in all camera modes, not only `top-down`)
  - `remotion/three/Character2D3D.tsx` (centered, facing-aware horizontal transform, relaxed lying leg/arm articulation, elongated contact shadow, smooth `bodyBlend` transition)
  - `src/script/checks.ts` (align lying-on-bed obstacle warnings with the resting-furniture exemption)
  - `tests/remotion/` and `tests/script/` (unit tests for lying layout, bed elevation, facing mirror, obstacle exemption, and `headPoint` / `headHeight`)
- **Constraints:** Pure deterministic React/Three.js math (`remotion/` only `import type` from `src/`); zero paid APIs, zero network calls, CPU-only friendly.
