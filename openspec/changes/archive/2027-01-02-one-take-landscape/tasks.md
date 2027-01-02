# Tasks

## 1. Guard what exists

- [x] 1.1 Run `npm run typecheck` and `npm test` before the first edit and note the result here (types clean; 3456 passed, 8 skipped)
- [x] 1.2 Save finished stills of `tests/fixtures/living-world` and `tests/fixtures/world-tsunami` at 12 frames each as the vertical comparison; verify a second run gives identical files (all camera stops, 52 stills; identical)

## 2. Allow and frame a wide world

- [x] 2.1 Make `worldClear` and `worldLens` follow the format, and pass it in validation, planning, `video.ts`, `Short.tsx` and `Thumbnail.tsx`; verify tests that 9:16 values are unchanged and that in 16:9 every stop's subject projects inside the clear area, for the river and the land fixtures
- [x] 2.2 Accept 16:9 in `worldErrors`, and "payoff" in 16:9 only with a world or a one-take `Camera:`; verify tests for a wide world, a wide video with separate scenes, and a brief without a script
- [x] 2.3 Accept `--camera one-take` and `one-take-cuts` with `--format 16:9` in `new-video`, with a 60 s target when no length is given (the limits of a vertical one); verify the updated cases in `tests/script/camera-style.test.ts`
- [x] 2.4 Update the world rules and the ending rule in `docs/SCRIPT_SYNTAX.md` and `README.md`, and the living-worlds part of `docs/ARCHITECTURE.md`; verify the wide fixtures validate in a test

## 3. Fill the wide picture

- [x] 3.1 Add 16:9 fixtures of the bridge and the tsunami; verify `validate` passes for both and `check-scenes --sheet` makes a wide sheet
- [x] 3.2 Look at stills of every stop and halfway through every move, and fix each bare edge, cut-off shadow, missing rain or tree in the way; verify with new stills of the same frames
- [x] 3.3 Render both wide thumbnails; verify the headline does not cover the subject
- [x] 3.4 Compare with the stills from 1.2; verify the vertical ones are identical
- [x] 3.5 Measure render time per second of video against the vertical tsunami; verify it is at most 1.5 times, or thin out the sides and measure again (1.05 and 1.04 times)

## 4. Sample

- [x] 4.1 **Owner gate:** the two wide review sheets, for framing and look
- [x] 4.2 Render the wide tsunami to `out/living-world/`; verify QA passes and look at frames around the lift, the wave and the ending
- [x] 4.3 **Owner gate:** the finished sample

## 5. Use it in make-video

- [x] 5.1 After 4.3, remove the "becomes vertical" options from the make-video skill and offer the usual three for 16:9; update the command and the scriptwriter, world-director and scene-reviewer roles; run `npm run sync-agents` and verify the agent tests
- [x] 5.2 Take one 16:9 story through the roles without rendering; verify `validate` passes with no hand edits and look at the sheet

## 6. Final checks

- [x] 6.1 Verify `npm run typecheck`, `npm test`, `npm run sync-agents` (no changes left) and `npm run -s openspec -- validate one-take-landscape --strict` pass
