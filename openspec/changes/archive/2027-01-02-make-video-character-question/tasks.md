# Tasks

## 1. Test clip

- [x] 1.1 In the scratchpad, render `tests/fixtures/one-take-places` with 2D people, and a second copy where one person has a photo head made with `fetch-refs` and `cut-heads` from a public-domain photo; verify both pass `validate`, and look at frames before, during and after every join and wherever the camera goes round a person
- [x] 1.2 **Owner gate:** both clips. Record in design.md whether 2D people need a limit on camera travel; if either style is turned down, stop and revise the plan

## 2. Creating and checking videos

- [x] 2.1 `new-video` accepts 2D people and photo heads with either one-take style, and still records 3D for a realistic one-take with no choice; verify tests for each pairing in `tests/script/character-style.test.ts` and `tests/cli/new-video.test.ts`, including 3D with photo heads still creating nothing
- [x] 2.2 `validate` reports `Shot: world` with 2D people in the realistic look, and with photo heads in any look; verify tests for both, and that every one-take fixture still validates
- [x] 2.3 Test that a photo head stays the same across `continuesShot` and a `passage`; verify it passes
- [x] 2.4 Update the `Characters:` and photo head entries in `README.md`, `docs/SCRIPT_SYNTAX.md` and `docs/CHARACTER_BIBLE.md`; verify no text still says that one-takes are always 3D or that photo heads need separate scenes

## 3. Questions in make-video

- [x] 3.1 In `SKILL.md`, put the prompts in the order in design.md, replace the Characters and Photo heads questions with the one question, and skip the length for a one-take; verify `tests/agents/agent-files.test.ts` checks the order, the three labels, and that no Photo heads question is left
- [x] 3.2 In `SKILL.md`, settle the kind of one-take before Characters; for a changing place ask the same question with the 2D options saying they use separate scenes, switch the camera on a 2D pick, and ask what the one-take had skipped; ask how to go on when 2D was chosen earlier; keep the characters when the camera changes in steps 1 and 2; verify agent tests for each rule
- [x] 3.3 Update `.claude/commands/make-video.md` (order, `--characters 2d|3d|cutout`) and the list of questions in `README.md`; verify the agent tests
- [x] 3.4 Scene-director and scene-reviewer: 2D people in a one-take, with the limit from 1.2 if there is one; run `npm run sync-agents` and verify the copies match
- [x] 3.5 Walk through the questions on paper for seven cases: one-take through places, changing place with 3D picked, changing place with 2D picked, separate scenes, fiction, illustrated look, and typed `--characters cutout`; verify each asks what the specs say and gives a `new-video` command that works in a temporary folder

## 4. Final checks

- [x] 4.1 Verify `npm run sync-agents` leaves no changes and `npm run -s openspec -- validate make-video-character-question --strict` passes
- [x] 4.2 Verify `npm run typecheck` and `npm test` pass
