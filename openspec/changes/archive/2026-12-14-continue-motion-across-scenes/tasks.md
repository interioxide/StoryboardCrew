# Tasks

## 1. Clothes and held items

- [x] 1.1 Merge the previous scene's look into continuing characters in `src/script/carryOver.ts`, for the plan and for the checks; verify with tests for nothing set, one part changed, an item put down, a close-up document and an out-of-era item

## 2. Where a scene ends

- [x] 2.1 Share the cast-staging steps in `Scene3D.tsx` as one pure `stageCast`; verify stills are unchanged
- [x] 2.2 Add `samePlace` and carry position, facing, velocity and stride from each scene's last drawn frame in `src/render/plan.ts`; verify with tests for standing, moved by furniture, hugging, slow motion, a scene-set position, and a time jump

## 3. Movement through the cut

- [x] 3.1 Match speed at joins and keep moving past the last frame in `evaluateActor3dCore`, including runners with no waypoints; verify with tests that position, speed and stride have no jump, frame order doesn't matter, and nothing overshoots
- [x] 3.2 Keep going, head for a new destination, or slow to a stop, as the next scene says; verify with a test for each
- [x] 3.3 Keep cloth and hair swaying through the cut; verify with a test
- [x] 3.4 Enter a new place from the matching side, as a group; verify with tests for left, right, toward the camera and a chase, in both video formats
- [x] 3.5 Verify scripts without `continues` evaluate exactly as before

## 4. One unbroken shot

- [x] 4.1 Move the camera code into a pure `remotion/lib/sceneCamera.ts`; verify stills are pixel-identical across a spread of camera moves, shots, dives and document reveals
- [x] 4.2 Add `continuesShot` to the scene schema; drop the transition and whoosh at the join and blend the camera and lens from the previous scene; verify with tests that position, aim and zoom have no jump, including three joined scenes
- [x] 4.3 Compare the last frame before a join with the first after it; verify with stills that nothing pops

## 5. Validation

- [x] 5.1 Warn about jumps, flipped directions and the stage edge; verify with tests
- [x] 5.2 Fail impossible joins, warn about pops, and count joined scenes as one shot for pacing; verify with tests

## 6. Guidance and final check

- [x] 6.1 Update `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md` and `README.md`
- [x] 6.2 Update the scene-director and scene-reviewer agents, then run `npm run sync-agents`; verify the sync reports no differences
- [x] 6.3 Render a short clip outside `videos/`: a chase from one place into another, then a walk over two joined scenes; verify by watching it, and that render time stays within 5% of before
- [x] 6.4 Run `npm run typecheck` and `npm test`; verify both pass
