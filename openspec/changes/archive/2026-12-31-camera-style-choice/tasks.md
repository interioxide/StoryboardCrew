# Tasks

Write the test first in every task that names one, see it fail, then make it pass. Do this change after the realistic look of the worlds and before `/make-video` learns to write them.

## 1. Record the choice

- [x] 1.1 Work on `dev`; verify `npm run typecheck` and `npm test` pass before any edit
- [x] 1.2 Add `places.ts` and `npm run -s world-places`; verify a test that every place kind in the schema is listed, and that the command prints only ready places or says there are none
- [x] 1.3 Add `--camera` to `new-video` and a reader for `Camera:` in `channels.ts`; verify `tests/script/camera-style.test.ts` for each value, an unknown value, 16:9 with one-take, no ready place, and no folder left behind after a failure
- [x] 1.4 Document `--camera`, `Camera:` and `world-places` in `README.md`; verify the documented command runs as written

## 2. Hold the script to it

- [x] 2.1 Compare the brief with the script in `validate`; verify `tests/script/validate-cli.test.ts` for each mismatch in the spec and for a brief without `Camera:`
- [x] 2.2 Set `max_cuts` to 5 in the style bible types, fallback and both channels; verify `npm run validate-channel` for both, and check tests for 5 and 6 cuts
- [x] 2.3 Warn about a cut more than 1 s from any event; verify a check test
- [x] 2.4 Correct the cut limit in `openspec/changes/living-world-blockout/specs/living-world/spec.md` and `docs/SCRIPT_SYNTAX.md`; verify `npm run -s openspec -- validate living-world-blockout --strict`

## 3. Ask the owner

- [x] 3.1 Add the question, the guidance for judging, the skipped case and the second look after the angle to `SKILL.md` and `make-video.md`; tell the scene-director to read `Camera:`; run `npm run sync-agents` and verify `tests/agents`
- [x] 3.2 Try the wording on six stories, with the river counted as ready: a bridge, a well, a fort's history, a flood, a person's life, a top-5 list; verify each recommendation comes with a reason about that story, and note the results in design.md
- [x] 3.3 Render the bridge fixture with 3 to 5 cuts beside the one-take version; verify the owner has seen both and approves the limit or changes it
- [x] 3.4 Update the living-world design document, which still says one-take is only for how-it-works videos; verify it matches this change

## 4. Integration

- [x] 4.1 Verify `npm run typecheck`, `npm test` and `npm run -s openspec -- validate camera-style-choice --strict` pass
