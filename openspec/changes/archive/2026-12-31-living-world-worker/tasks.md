# Tasks

Write the test first in every task that names one, see it fail, then make it pass. Run one test file with `npx vitest run <file>`.

## 1. Setup

- [x] 1.1 Work on `dev`; verify `npm run typecheck` and `npm test` pass before any edit
- [x] 1.2 Record the time per frame of `tests/fixtures/living-world/` at three frames with people in view; verify the numbers are written in design.md

## 2. The figure, standing (owner approves before section 3)

- [x] 2.1 Add `limbs.ts` with `reach3d` on top of `solveTwoBoneIK`; verify `tests/remotion/world-limbs.test.ts` shows the hand at a reachable target, a straight limb of unchanged length beyond reach, elbows and knees bending the right way, and no NaN for a target at the root
- [x] 2.2 Add `world.worker` to the style bible types, fallback and both channels, and optional `wear` in `worldSchema.ts`; verify `npm run validate-channel` for both, and schema tests accepting `wear` on a person and rejecting it on a log
- [x] 2.3 Add `Worker.tsx` and draw every `person` with it, standing; verify stills from the front, side, back and three-quarter show no gaps, flat parts or limbs through the body
- [x] 2.4 Show the owner the stills; verify they approve the figure or list changes, before section 3 starts

## 3. Walking

- [x] 3.1 Add `gait.ts` with `footfalls` and foot places by distance; verify `tests/remotion/world-gait.test.ts` shows planted feet moving under 1 mm, a whole number of steps, both feet down at start and end, and leftward and diagonal walks
- [x] 3.2 Fill `feet` in `worldAt` using `footing`; verify state tests for bank to deck, a sagging deck, a crossing taken over half way without a foot jumping, and the same result out of order
- [x] 3.3 Draw the walk with hip drop, arm swing and head direction; verify a frame strip of one walk shows no sliding or popping
- [x] 3.4 Warn about walking speed in `worldChecks.ts`; verify a test with 23 m in 3.4 s names the speed, limit and fitting distance

## 4. Jobs

- [x] 4.1 Add `work` with `job` and `at` to `actions.ts` and the schema, with `world.seconds.work`; verify schema tests for each job, a missing `at` and an unknown job
- [x] 4.2 Add `jobs.ts` and the shovel and hammer; verify `tests/remotion/world-jobs.test.ts` shows hands on the handle on every frame, the hammer's head within 2 cm of the spot at each contact, a whole number of cycles, and no jump over 5 cm between frames at the start, end or change of job
- [x] 4.3 Place the existing stand-in hit sound on each contact and add the `act` stop; verify `plan-world` and camera tests
- [x] 4.4 Reject work by non-people, during a walk and out of reach, and arrivals or failures on a person; verify one check test for each message
- [x] 4.5 Document `work`, `wear` and the rules in `docs/SCRIPT_SYNTAX.md`; verify the documented example validates

## 5. Carrying

- [x] 5.1 Add `carry` to `cross` and `from` to things; verify schema and check tests for a thing too large, already used, not standing, or out of reach at either end
- [x] 5.2 Move the carried thing with the hands and set it down; verify state tests that it starts at `from`, stays in both hands, and rests at its `at` 1,000 frames later
- [x] 5.3 Document `carry` and `from` in `docs/SCRIPT_SYNTAX.md`; verify the documented example validates

## 6. Proof

- [x] 6.1 Add `tests/fixtures/world-worker/`, about 27 s with a free voice (the channel's 70-word minimum rules out 12–18 s), showing a walk onto a deck, digging, hammering, carrying, pointing, looking up and wiping; verify it validates with no warning about the world (the hook-wording one does not matter in a test clip) and renders
- [x] 6.2 Shorten the walkers' paths in `tests/fixtures/living-world/`; verify it validates without warnings, its words and stops are unchanged, and time per frame is at most 1.3 times that of task 1.2
- [x] 6.3 Show the owner the clip and the bridge draft with the new worker; verify they approve, or list what to change, before the next change starts

## 7. Integration

- [x] 7.1 Update `README.md` and `docs/ARCHITECTURE.md`; verify the file names in them exist
- [x] 7.2 Verify ordinary 3D scenes are unchanged with `npm run ref:frames -- --check`
- [x] 7.3 Verify `npm run typecheck` and `npm test` pass
