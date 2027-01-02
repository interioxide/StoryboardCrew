# Tasks

## 1. Script Schema, Carry-Over & Plan Timing

- [x] 1.1 Derive `CharacterGestureSchema` and the gesture subset of `ActorActionSchema` in `src/script/scriptJson.ts` from `GESTURE_KINDS` exported by `remotion/lib/gestures.ts`, and add optional `gesture` to `CharacterSpecSchema`, `ActorReactionBeatSchema`, and `GroupReactionSchema`; verify with schema tests confirming every `GESTURE_REGISTRY` key is accepted by both schemas.
- [x] 1.2 Propagate `gesture` through `expandGroupReactions` and `carryOverCharacters` in `src/script/carryOver.ts` (and verify `resolveReactionTimes` in `src/render/plan.ts` preserves `gesture` on resolved reaction beats); verify with carry-over unit tests.

## 2. Pure Gesture Math & Hand Morphing

- [x] 2.1 Create browser-pure `remotion/lib/gestures.ts` exporting `GESTURE_REGISTRY` (each entry declaring `layer`, optional `precision`, optional `handL`/`handR` & `handFacingL`/`handFacingR`, and `evaluate`), `GESTURE_KINDS`, `GestureLayerKind` (`"head" | "one-arm" | "two-arm"`), and `evaluateGestureOverlay(...)` for all 14 gestures (`nod`, `head_shake`, `shrug`, `thumbs_up`, `thumbs_down`, `peace_sign`, `ok_sign`, `double_thumbs_up`, `finger_guns`, `stop_hand`, `chef_kiss`, `rock_on`, `air_quotes`, `hand_to_heart`); verify with unit tests for determinism, bounded parallax/arm angles, and registry completeness.
- [x] 2.2 Extend `HandShape` (`"peace" | "ok" | "rock_on" | "finger_gun" | "pinch"`) in `remotion/lib/actor3d.ts` and add matching 4-finger/thumb/palm definitions + partial-curl handling in `remotion/lib/handPose.ts`; verify `mixHands` interpolates smoothly across all 6 steps for every shape pair in unit tests.
- [x] 2.3 Wire `GESTURE_REGISTRY` and `evaluateGestureOverlay` into `remotion/lib/actor3d.ts` without hardcoded gesture switch cases: add `facePitchY` and `faceYawX` to `ActorPose`, add `gesture`/`prevGesture`/`gestureT`/`gestureElapsedSec` to `Actor3dState` and `evaluateActor3d`, delegate registered gesture actions in `postureForAction`, layer composable `gesture` overlays in `evaluateActorPose`, and derive `evaluateHandState` shapes/facings and `PRECISION_ARM_ACTIONS` from `GESTURE_REGISTRY`; verify with `actor3d` unit tests covering every registered gesture as a standalone action and seated/walking overlays.

## 3. 2D/3D Character Renderer

- [x] 3.1 Extend `HandTexShape` and `drawHandCanvas` in `remotion/three/Character2D3D.tsx` to draw distinct `peace`, `ok`, `rock_on`, `finger_gun`, and `pinch` silhouettes in `front`, `three-quarter`, and `side` views, and pass both left and right gesture hand shapes while keeping held-prop grip precedence.
- [x] 3.2 Apply `pose.faceYawX` (attenuated by camera profile so side/back views stay clamped inside the head) and `pose.facePitchY` to the facial feature group in `remotion/three/Character2D3D.tsx`; verify via `npm run check-scenes -- <test-script.json> --sheet` visual contact-sheet inspection during implementation.

## 4. Documentation & AI Role Instructions

- [x] 4.1 Update `.claude/agents/scene-director.md` with the new standalone gesture actions and composable `gesture` field, then run `npm run sync-agents` and verify `tests/agents/agent-files.test.ts` passes.
- [x] 4.2 Update `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md` (and `README.md` if user-facing syntax/capabilities are listed there) to document the new gestures and `remotion/lib/gestures.ts`; verify all paths named in `docs/ARCHITECTURE.md` exist.

## 5. Final Verification

- [x] 5.1 Run `npm run typecheck` and `npm test` after all edits and confirm zero type errors and all tests passing.
