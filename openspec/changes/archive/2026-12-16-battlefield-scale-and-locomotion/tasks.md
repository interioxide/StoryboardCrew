# Tasks

## 1. Point-A-to-Point-B Locomotion Fix & Realistic Acceleration

- [x] 1.1 Add optional `moveTo: [x, z]` shorthand to `CharacterSpecSchema` and expand `x`/`z` coordinate bounds to `[-60, 60]` on `CharacterSpecSchema` and `ActorChoreography3dBeatSchema` in `src/script/scriptJson.ts`; verify schema parsing in unit tests.
- [x] 1.2 Implement deterministic `trapezoidalDisplacement` and `pointToPointEase` (acceleration → cruise → deceleration) plus `LOCOMOTION_PROFILE` in `remotion/lib/actor3d.ts` so every moving action (`walking`, `march`, `sneak`, `running`, `run_panic`, `charge`, `cavalry_charge`, `ride_mount`, `swim_stroke`, `row`, `pulling`, `ride_moto`) physically translates from Point A to Point B with smooth acceleration, speed-coupled `gait`/lean, and `moveTo` support; verify with unit tests in `tests/remotion/locomotion-acceleration.test.ts` covering zero initial velocity, measurable displacement for every locomotion action, exact `moveTo` endpoints, and out-of-order determinism.

## 2. Real-World Battlefield Standoff Distance & Faction Staging

- [x] 2.1 Add optional `battlefield: { separation, axis }` to `Scene3dSchema`, optional `faction: "ally" | "enemy"` to `CharacterSpecSchema` and `CrowdSchema`, and expand `CrowdSchema.pos`/`lookAt` and `Scene3dSchema.flyTo` bounds to `±60` in `src/script/scriptJson.ts`; verify with schema tests.
- [x] 2.2 Implement pure `applyBattlefieldStandoff` and faction centroid helpers in `remotion/lib/battlefield.ts`, wire them into `remotion/three/Scene3D.tsx` and `remotion/lib/sceneCamera.ts`, and extend outdoor ground/fog range in `remotion/three/Environments.tsx` for wide battlefields (`|x|/|z| > 18`); verify with unit tests in `tests/remotion/battlefield.test.ts`.
- [x] 2.3 Add a non-blocking battlefield standoff warning in `sceneWarnings` (`src/script/checks.ts`) when opposing `"ally"` and `"enemy"` factions in a wide/establishing battle scene are staged `< 12u` apart without melee contact; verify with unit tests in `tests/script/checks-battlefield.test.ts`.

## 3. Camera Subject Focus-Shift (`focus-shift` & `focusTo`)

- [x] 3.1 Add `"focus-shift"` to `Camera3dSchema` and optional `focusTo` (character id, `"ally" | "enemy"`, or `[x, y, z]`) to `Scene3dSchema` and `Shot3dSchema` in `src/script/scriptJson.ts`, implement live subject/faction resolution in `remotion/lib/sceneCamera.ts` and distance-scaled arc + banking + DoF `focusDistance` interpolation in `remotion/lib/camera3d.ts`, and map `"focus-shift"` to `glide_whoosh` in `src/render/sfx.ts`; verify with unit tests in `tests/remotion/camera3d.test.ts` covering 30u+ battlefield focus transfer and live tracking of accelerating targets.

## 4. Director Role & Documentation

- [x] 4.1 Update `.claude/agents/scene-director.md` to document `battlefield` standoff spacing, `faction`, `focus-shift`/`focusTo`, and `moveTo`/automatic locomotion acceleration, then run `npm run sync-agents`; verify `tests/agents/agent-files.test.ts` passes.
- [x] 4.2 Update `README.md`, `docs/ARCHITECTURE.md`, and `docs/SCRIPT_SYNTAX.md` to document `battlefield`, `faction`, `focus-shift`/`focusTo`, `moveTo`, and the Point-A-to-Point-B locomotion acceleration behavior; verify all referenced file paths exist.

## 5. Final Verification

- [x] 5.1 Run `npm run typecheck` and `npm test` and confirm all checks and unit tests pass cleanly with zero regressions.
