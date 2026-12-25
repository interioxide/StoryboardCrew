# Tasks

## 1. Full-Battlefield Staging Bounds & Standoff Sync

- [x] 1.1 Expand XZ coordinate bounds to `[-60, 60]` on `Prop3dSchema`, `SetPieceSchema`, `Vfx3dSchema`, and `DressingItemSchema`, add optional `moveTo: [x, z]` on `CrowdSchema`, add `"dust-cloud"` and `"ember-haze"` to `VFX_3D_KINDS`, and bump `scene3d.props` max (`12 -> 16`) and `scene3d.vfx` max (`10 -> 14`) in `src/script/scriptJson.ts`; verify with schema unit tests.
- [x] 1.2 Update `applyBattlefieldStandoff()` in `remotion/lib/battlefield.ts` to shift `crowd[].moveTo` alongside `crowd[].pos` (clamped to `[-60, 60]`), and add unit tests in `tests/remotion/battlefield.test.ts` verifying the preserved travel vector.

## 2. Advancing & Retreating 3D Crowd Formations

- [x] 2.1 Implement pure `evaluateCrowdOrigin(spec, frame, durationFrames)` in `remotion/lib/crowd3d.ts` reusing `pointToPointEase()` for smooth acceleration/deceleration and auto-heading `rotY` when omitted; add unit tests in `tests/remotion/crowd3d.test.ts` covering `moveTo` start/mid/end positions, stationary fallback, and heading orientation.
- [x] 2.2 Wire `evaluateCrowdOrigin()` into `remotion/three/Crowd3D.tsx` and `remotion/three/AnimatedGlbCrowd.tsx` so both procedural and rigged 3D army formations physically advance or retreat across the battlefield; verify with `npm run typecheck`.

## 3. Battlefield Atmospheric VFX (`dust-cloud` & `ember-haze`)

- [x] 3.1 Add `"dust-cloud"` (billowing low-lying cavalry/infantry ground dust puffs) and `"ember-haze"` (drifting glowing war embers + subtle warm battlefield smoke haze) to `SUSTAINED_KINDS` and `SingleVfx3D` in `remotion/three/Vfx3D.tsx`; add unit tests in `tests/remotion/vfx.test.ts` verifying schema acceptance and sustained duration defaults.

## 4. Director Guidance, Documentation & Final Verification

- [x] 4.1 Update `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, `README.md`, and `.claude/agents/scene-director.md` to document `crowd[].moveTo`, `±60u` battlefield staging bounds, and `dust-cloud` / `ember-haze` VFX, then run `npm run sync-agents` and verify `tests/agents/agent-files.test.ts` passes.
- [x] 4.2 Run `npm run typecheck` and `npm test` and confirm all test suites pass cleanly.

## Workflow follow-up

- After this change is applied and archived, rebuild scenes `s1–s14` of the target video from scratch (keeping `s15` and `s16` untouched) using the new capabilities, run `visual-audit` + contact-sheet review, and render + QA.
