# Tasks

## 1. Guard what exists

- [x] 1.1 Run `npm run typecheck` and `npm test` before the first edit and note the result here (types clean; 2703 passed, 8 skipped)
- [x] 1.2 Save stills of `tests/fixtures/living-world` at 12 frames, finished and draft, as the comparison for "the river does not change"; verify a second run gives identical files

## 2. Describe a place

- [x] 2.1 Add the `land` place to the schema with the limits in design decision 2, and list its names in `actions.ts` and `places.ts` (`ready: false`); verify schema tests for a coast, a dry plain and each wrong field
- [x] 2.2 Ground from landforms behind `groundAt`, with layers, pits and an edge that runs on; verify tests for each form, overlaps without jumps, digging, and the river's heights unchanged
- [x] 2.3 Water bodies as a list with `surfaceAt`, and `water` events that name one; verify tests for two bodies, no body, and the river's levels unchanged
- [x] 2.4 Checks: unknown and repeated names, unnamed body, water event without water, things that neither rest nor float; verify each message names the part and gives the height there
- [x] 2.5 Document the place format in `docs/SCRIPT_SYNTAX.md`; verify its example validates in a test

## 3. Move land and water

- [x] 3.1 `lift`, smooth and along a break line, lasting; verify tests for the step, its slice and things standing on it
- [x] 3.2 `shake` with its limit in the style bibles; verify tests for start, end, strength and frames drawn out of order
- [x] 3.3 `wave` with speed and height from depth, run-up, draining and `lead: "trough"`; verify tests that it is faster and lower in deep water, stops at its run-up and keeps its seconds
- [x] 3.4 `house` and `boat` things; boats follow `surfaceAt`; verify tests for floating, tilting and settling on the ground
- [x] 3.5 People checks against levels and waves; verify the message names the person, the wave and where the water stops
- [x] 3.6 Document the actions and things in `docs/SCRIPT_SYNTAX.md`; verify the documented examples validate

## 4. Film and draw it

- [x] 4.1 Stops on landforms and water bodies, `across`, longer moves, automatic stops for the new actions, camera above waves; verify camera tests on a coast and the river's path unchanged
- [x] 4.2 Draft drawing of described places; verify a blockout of the tsunami fixture renders and shows the label
- [x] 4.3 Finished ground, layers and surfaces; verify close, middle and wide stills of the coast, the mountain lake and the dry plain show no edge, seam or stretched texture
- [x] 4.4 Finished water and waves, with foam, spray and dirty run-up; verify a short clip of a wave from deep water to houses, looked at frame by frame
- [x] 4.5 Surroundings: trees, palms, pines, rocks, houses, buildings, mountains; verify none stand in water, on a road or in the camera's way
- [x] 4.6 Realistic house and boat in every state they can reach; verify the test that names kinds without a drawing passes
- [x] 4.7 Sounds for the sea, a wave and a rumble: made by our own code, or free files that the owner has agreed to download and that are logged in `assets/LICENSES.csv`; verify sound tests and that the voice stays clear
- [x] 4.8 Compare with the stills from 1.2; verify the river is identical, finished and draft
- [x] 4.9 Measure render time per second of video against the bridge; verify it is at most twice, or simplify the distance and measure again

## 5. Tsunami sample

- [x] 5.1 Write `tests/fixtures/world-tsunami` (about 40 s), with facts from the sources behind the existing tsunami explainer; verify `validate` passes with no warning
- [x] 5.2 **Owner gate:** the blockout, for story and camera
- [x] 5.3 **Owner gate:** stills of the three places and of the big wave, for the look
- [x] 5.4 Render the finished sample to `out/living-world/`; verify QA passes and the frames around the lift, the wave and the ending are looked at
- [x] 5.5 **Owner gate:** the finished sample

## 6. Use it in make-video

- [x] 6.1 `world-places` lists what a described place can be made of and what it can't show; verify its test takes the lists from the schema
- [x] 6.2 Update the researcher (world facts: ground, depths, what is shortened), scriptwriter, world-director, scene-reviewer and the make-video skill; run `npm run sync-agents`; verify the agent tests
- [x] 6.3 Two stories through the roles without rendering, such as a mountain lake that overflows into a valley and a storm at a harbour; verify `validate` passes with no hand edits and look at both sheets
- [x] 6.4 After 5.5 is approved, set `land` to `ready: true`; verify a tsunami topic gets the camera question and a topic inside the body does not
- [x] 6.5 Update `README.md` and `docs/ARCHITECTURE.md`; verify the commands in them run as written

## 7. Final checks

- [x] 7.1 Verify `npm run typecheck`, `npm test`, `npm run sync-agents` (no changes left) and `npm run -s openspec -- validate universal-land-and-water --strict` pass
