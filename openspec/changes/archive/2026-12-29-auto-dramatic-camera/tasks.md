# Tasks

## 1. Schema and shared rules

- [x] 1.1 Move the camera sets and limits that `src/script/checks.ts` uses (aerial, wide orbit, orbit, flat broadside, orbit spacing, default camera rules) into a shared module; verify the existing `tests/script` suite passes unchanged
- [x] 1.2 Add `"auto"` to `scene3d.camera` as its default, keep `shots[]` cameras as they are, and keep `Scene3dSpec` typed with resolved cameras only; verify with schema tests for missing, `"auto"` and explicit cameras, and for `"auto"` rejected in `shots[]`

## 2. The chooser

- [x] 2.1 Write `src/script/autoCamera.ts` with the ordered rules from design.md, returning the resolved script and reasons; verify with one test per rule in `tests/script/auto-camera.test.ts`, including carried expressions and an untouched scripted camera, shot size and follow target
- [x] 2.2 Add the set filters (indoors, hook, close characters) and test each one
- [x] 2.3 Add variety across scenes (no repeat, limit on moves, flat outdoor run) with the fallbacks from design.md; test similar neighbours, a used-up limit and three outdoor scenes
- [x] 2.4 Add the impact rule (opening impact only, once per video, moves from the style bible); test an opening blast, a late blast, a second blast and an angry scene with none
- [x] 2.5 Handle `continuesShot` and machine/model scenes; test a joined push, a joined scene the old camera doesn't suit, and the volcano view

## 3. Use it everywhere

- [x] 3.1 Resolve in `checkScriptJson` and `sceneWarnings`, and skip the impact warning for automatic impact moves; verify that scripts with no cameras gain no camera errors or warnings
- [x] 3.2 Resolve in `video.ts`, `check-scenes.ts`, `bench-set-pieces.ts` and `benchFrames.ts`; verify with a test that validation and `buildPlan` get the same cameras under different word timings, and that no plan contains `"auto"`
- [x] 3.3 Test that object close-ups still start from the chosen opening camera
- [x] 3.4 Print each choice and its reason in `npm run validate` without failing the script; verify in `tests/script/validate-cli.test.ts`
- [x] 3.5 Document the automatic camera, `"auto"` and how to keep the old look in `docs/SCRIPT_SYNTAX.md`, `README.md` and the camera row of `docs/ARCHITECTURE.md`; verify the documented example passes the schema

## 4. Agent guidance

- [x] 4.1 Update `.claude/agents/scene-director.md`: set cameras for the hook, reveals, object beats and payoff, and leave `camera` out on ordinary beats; run `npm run sync-agents` and verify `tests/agents` passes

## 5. Integration checks

- [x] 5.1 Render previews of a test script with no cameras covering grief, travel, a battle, an argument indoors and an opening blast; look at the stills and confirm that faces are visible and each move fits its scene
- [x] 5.2 Confirm that a script with every camera set produces the same render plan before and after the change
- [x] 5.3 Run `npm run typecheck` and `npm test`; verify both pass
