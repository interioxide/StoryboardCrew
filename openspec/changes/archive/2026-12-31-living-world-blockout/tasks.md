# Tasks

Write the test first in every task that names one, see it fail, then make it pass. Run one test file with `npx vitest run <file>`.

## 1. Setup

- [x] 1.1 Work on `dev` (owner's choice, instead of a worktree and branch); verify `npm run typecheck` and `npm test` pass before any edit
- [x] 1.2 Save reference frames of ordinary 3D scenes, the volcano and the fireworks; verify `npm run ref:frames -- --check` passes

## 2. World maths (`remotion/lib/world/`, pure)

- [x] 2.1 Add `actions.ts` with `THING_KINDS`, `WORLD_ACTIONS`, `WORLD_VIEWS` (names from design.md, decision 4) and `types.ts` with `WorldPlan`, `PlannedEvent { do, thing?, from, to, ... }` (frames from the start of the video), `PlannedStop` and `WorldState`; verify `npm run typecheck`
- [x] 2.2 Add `terrain.ts`: `groundAt(place, pits, x, z): number`, where a pit is `{ x, z, radius, depth, amount }`; verify `tests/remotion/world-terrain.test.ts` shows bank at 0, bed at `-depth`, a half-dug pit at half depth, and no hole going below rock
- [x] 2.3 Add `state.ts`: `worldAt(plan, frame): WorldState` for arrivals, `remove`, ground, `daylight` and `rain`; verify `tests/remotion/world-state.test.ts` shows nothing before an event's first frame, the settled place at its last, the same result 1,000 frames later, and equal output for frames asked for in reverse order
- [x] 2.4 Add water: level, speed, and a separate level inside a pumped `wall-box`; verify tests show the river unchanged while the box empties, and a second `water` event starting from where the first ended
- [x] 2.5 Add `bend`, `crack`, `collapse`, `wash-away` and `cross`; verify tests show collapsed pieces resting on the ground or bed and not under it, washed pieces moving downstream, and a crossing thing following the bent deck
- [x] 2.6 Test that one event starting while another on the same thing is unfinished causes no jump over 0.2 m between frames; verify it in `world-state.test.ts`

## 3. Camera path

- [x] 3.1 Add `views.ts`: `stopPose(plan, stop, lens): Pose`, using `aimAt` and the angles in the style bible; verify `tests/remotion/world-camera.test.ts` projects each looked-at thing inside the clear area for every view
- [x] 3.2 Add `path.ts`: `cameraAt(plan, frame, lens): Seen` with the monotone cubic from design.md, decision 5; verify tests show no jump in position or speed across stops, a drift while holding, a turn past 180° taking the short way, and an exact jump at a `cut`
- [x] 3.3 Add ground clearance and `pathHits(plan, lens): { stop, thing }[]`; verify tests with a stop behind the bank and one inside a pier
- [x] 3.4 Add `autoStops.ts`: `autoStops(plan): PlannedStop[]`, giving `act` at the start of an event and `result` after it, merging stops under 1.2 s apart and keeping written stops; verify tests for no stops, some stops and two events on one word

## 4. Script, plan and checks

- [x] 4.1 Add the `world` block to the style bible types, fallback and both channels' `style_bible.yaml`; verify `npm run validate-channel` passes for both and a test loads a channel without the block
- [x] 4.2 Add `src/script/worldSchema.ts` and the optional top-level `world` in `scriptJson.ts`; verify `tests/script/world-schema.test.ts` accepts the design.md example and rejects an unknown action, kind and view
- [x] 4.3 Add `src/render/planWorld.ts`: `planWorld(world, scenes, styleBible): WorldPlan`, and `world?: WorldPlan` on `RenderPlan`; skip default transitions and cut sounds for world videos; verify `tests/render/plan-world.test.ts` puts an event on its word's frame counted from the start of the video, clamps a word past the end of its scene to the last word, and handles a scene with no word timings
- [x] 4.4 Add `src/script/worldChecks.ts`: `worldErrors` and `worldWarnings`, called from `validate`; verify `tests/script/world-checks.test.ts` has one test for each error and warning in the spec, including a thing used after `remove` and two events in the wrong order on one word
- [x] 4.5 Let world videos through the "must include scene3d or geoMap" rules in `checks.ts` and `check-scenes.ts`, and require captions-only and the payoff ending; verify both commands accept a world script and still reject a normal scene without a picture
- [x] 4.6 Print the chosen stops in `validate`, one line each with the reason; verify in the test for `validate`
- [x] 4.7 Document `world` in `docs/SCRIPT_SYNTAX.md`; verify a test parses the documented example

## 5. Drawing (`remotion/three/world/`)

- [x] 5.1 Add `WorldView.tsx` with the canvas, camera, daylight, banks, bed, water and distant hills in plain colours, and draw it once in `Short.tsx` under captions only; verify stills of the first frame, a scene join and the last frame
- [x] 5.2 Add `Things.tsx` with plain shapes for every kind in decision 4, including bent, cracked and broken ones; verify one labelled sheet of all kinds and states
- [x] 5.3 Add the slice for ground, water and things; verify stills closed, half open and open, with no gaps at the front face
- [x] 5.4 Add arrows, the gauge, rain and simple splash and dust puffs; verify a frame strip shows them only during their event
- [x] 5.5 Add the "blockout" mark and the thumbnail frame; verify a still of each
- [x] 5.6 Draw frames 100 and 900 alone, in reverse and twice; verify the images are identical

## 6. Sound and QA

- [x] 6.1 Place the stand-in sounds on landing and failure frames; verify a plan test, including `sfx: false` keeping its scene quiet
- [x] 6.2 Make `npm run qa` fail a blockout with a clear message; verify a QA test

## 7. The bridge blockout

- [x] 7.1 Write `tests/fixtures/living-world/script.json` from section 7 of the approved design, in Tagalog, about 40 s (planned as 50–65 s; the owner approved the finished video at 40 s), marked as a draft story; verify `npm run validate` gives no errors and no still-stretch warnings
- [x] 7.2 Render it with `npm run video -- <copy in the scratch folder> --draft`; verify by looking at 5 frames a second across every scene join and every failure, and fix pops, hidden subjects and dead stretches
- [x] 7.3 Compare with the reference using the same measurement (frames 0.2 s apart); record the median, longest still stretch and render time in design.md
- [x] 7.4 Show the owner the draft video; verify they approve story, camera and rhythm, or list what to change, before any later change starts

## 8. Finish

- [x] 8.1 Update `README.md` and `docs/ARCHITECTURE.md` (folders, the world path through the code, where to change things); verify the documentation test in `tests/agents/` passes
- [x] 8.2 Verify `npm run ref:frames -- --check` shows older scenes unchanged
- [x] 8.3 Run `npm run typecheck` and `npm test`; verify both pass
