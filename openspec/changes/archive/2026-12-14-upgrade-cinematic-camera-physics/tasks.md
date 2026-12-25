# Tasks

## 1. Schema & Pure Camera Physics Helpers

- [x] 1.1 Add `"rack-focus"`, `"hero-reveal"`, and `"dolly-arc-settle"` to `Camera3dSchema` in `src/script/scriptJson.ts` and register them in `ACTOR_AWARE_CAMERAS` in `remotion/lib/sceneCamera.ts` (and camera SFX mapping in `src/render/sfx.ts` if applicable); verify with `npm run typecheck`.
- [x] 1.2 Upgrade `blendCameraPoses` in `remotion/lib/camera3d.ts` to use a curved Bézier arc with midpoint clearance, asymmetrical fast-out/feathered-settle easing, and velocity-coupled lateral roll banking (preserving exact endpoints at `t = 0` and `t = 1`), and add subtle speed-coupled roll & FoV breathing to lateral orbits/tracks (`orbit-left`, `orbit-right`, `arc-push`, `side-track`, `chase-actor`); verify with unit tests in `tests/remotion/camera3d.test.ts`.
- [x] 1.3 Upgrade handheld camera drift in `remotion/lib/camera3d.ts` to a deterministic 3-octave angular (`lookAt`) + translational (`pos`) + roll operator model scaled by shot scale (`ECU`/`CU`/`MS`/`WIDE`) and move type (staying strictly zero when `handheld === 0`); verify with unit tests in `tests/remotion/camera3d.test.ts`.

## 2. Damped Tracking, Looking Room, Rack-Focus & New Moves

- [x] 2.1 Implement deterministic trailing-window damped follow inertia and velocity-based lead room (`dampedTargetPos`) in `remotion/lib/sceneCamera.ts` for actor-tracking cameras (`follow-actor`, `chase-actor`, `side-track`, `over-the-shoulder`, `close-up-push`), skipping extra samples when the tracked character is stationary; verify with unit tests in `tests/remotion/camera3d.test.ts`.
- [x] 2.2 Implement `rack-focus`, `hero-reveal`, and `dolly-arc-settle` in `remotion/lib/camera3d.ts`, add optional `focusDistance` to `Camera3dPose`, ease `focusDistance` across mid-scene swoops in `remotion/lib/sceneCamera.ts`, and wire `pose.focusDistance` into `PostFx` in `remotion/three/Scene3D.tsx` (plus stronger DoF aperture for `rack-focus` in `remotion/lib/postfx.ts`); verify with unit tests in `tests/remotion/camera3d.test.ts` and `npm run typecheck`.
- [x] 2.3 Add clamped Rule-of-Thirds looking room (`facingSign` offset) for single-character `MS` and `CU` shots in `remotion/lib/sceneCamera.ts` and `remotion/lib/camera3d.ts`; verify with unit tests in `tests/remotion/camera3d.test.ts` confirming left/right offsets stay within safe portrait and landscape bounds.

## 3. Agent Instructions, Docs & Final Verification

- [x] 3.1 Document `rack-focus`, `hero-reveal`, and `dolly-arc-settle` in `.claude/agents/scene-director.md`, run `npm run sync-agents`, and update `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, and `README.md`; verify with `npx vitest run tests/agents/agent-files.test.ts`.
- [x] 3.2 Run `npm run typecheck` and `npm test` and confirm all test suites (including `tests/remotion/camera3d.test.ts` and `tests/remotion/reference-camera.test.ts`) pass with zero errors.
