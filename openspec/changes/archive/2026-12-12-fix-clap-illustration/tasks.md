# Tasks

## 1. Pure Clapping Kinematics (`remotion/lib/actor3d.ts`)

- [x] 1.1 Add `clapAmount(state)` and pure 2-bone IK helper `clapArmKinematics({ strike, leftShoulderX, rightShoulderX, shoulderY, facingDir, isProfile })` in `remotion/lib/actor3d.ts`, and update `postureForAction("clap")` to use it for default front shoulders; verify with unit tests in `tests/remotion/clap.test.ts` that palms meet cleanly at chest center across `child`, `slim`, `average`, `stocky`, and `broad` shoulder widths without crossing or wide gaps, hands separate clearly at open phase, and `|elbowRot| <= 2.2 rad` throughout the cycle.
- [x] 1.2 Add side and three-quarter unit tests in `tests/remotion/clap.test.ts` verifying that `clapArmKinematics` keeps both hands forward of the torso (`+X` facing right, `-X` facing left) throughout the clap cycle, mirrors left vs. right cleanly, and outputs an `impactX`/`impactY` midpoint matching the two hands; verify `npx vitest run tests/remotion/clap.test.ts tests/remotion/character2d3d.test.ts` passes.

## 2. Edge-On Clap Hands & View-Aware Rendering (`remotion/three/Character2D3D.tsx`)

- [x] 2.1 Add the `"clap"` edge-on palm shape to `HandTexShape` and `cartoonHandTexture` in `remotion/three/Character2D3D.tsx` (fingers held together in a side-edge silhouette with inner/upper thumb and bold ink outline), and render unobstructed hands with `shape="clap"` when `state.action === "clap"`; verify with `npm run typecheck`.
- [x] 2.2 Wire `clapAmount(state)` and `clapArmKinematics` into `remotion/three/Character2D3D.tsx` using the character's actual `leftShoulderX`, `rightShoulderX`, `shoulderY`, and `profile.mode` (smoothly blended during reactions), and anchor the radial clap-impact burst to `[impactX, impactY + 0.04, profile.isBack ? -0.068 : 0.135]`; verify with `npm run typecheck` and `npx vitest run tests/remotion/clap.test.ts tests/remotion/character2d3d.test.ts tests/remotion/side-views.test.ts`.

## 3. Visual Verification, Docs & Final Checks

- [x] 3.1 Render a multi-view visual check (front at strike & open, three-quarter/side left & right, back, and `child`/`stocky` builds clapping) via `npm run check-scenes -- <temp-script.json> --sheet` in the scratch directory and inspect the contact sheet and full-res stills to confirm edge-on palms meet cleanly, side/3Q arms stay in front of the chest, and the impact burst aligns with the palms (and hides behind the torso in `back` view).
- [x] 3.2 Update `docs/CHARACTER_BIBLE.md` to add a concise `## Clapping` note covering the edge-on palm art, width-aware front clapping, forward-of-chest side/three-quarter clapping, and depth-aware impact burst.
- [x] 3.3 Run `npm run typecheck` and `npm test` and confirm all checks pass with zero errors.
