# Tasks

Write the test first in every task that names one, see it fail, then make it pass. Nothing from `videos/` goes into this change.

## 1. The script

- [x] 1.1 On `dev`; verify `npm run typecheck` and `npm test` pass before any edit
- [x] 1.2 Read `Turn:` in `scriptMd.ts`; verify tests that it is unspoken, leaves the narration hash alone, takes both values and reports an unknown one
- [x] 1.3 Read `[danger]` and `[water]` in `tags.ts` as the meaning of the next marked word; verify tests that they are never spoken, and that a tag without a marked word or a page with two groups gives a warning
- [x] 1.4 Add script warnings for one-take videos: fewer than 3 problem-and-fix links, more than 12 s without a turn, more than 125 words, an outro; leave out the Strange Act warnings; verify `tests/script` for each, and that ordinary scripts get none of them
- [x] 1.5 Warn when no event runs during a sentence, naming scene and sentence; verify a check test

## 2. Captions by meaning

- [x] 2.1 Add the three colours to `captions:` in the style bible types, fallback and both channels, and the meaning of each word to the plan; verify `validate-channel` for both and a plan test
- [x] 2.2 Draw them in world videos only; verify reference frames of ordinary videos are unchanged
- [x] 2.3 **Owner gate:** stills with each colour over grass, water and a storm; verify the owner approves them

## 3. Checking a world

- [x] 3.1 Let `world-places` print the kinds and actions for each ready place; verify a test ties them to the schema's lists
- [x] 3.2 Make `check-scenes --sheet` draw every stop and failure of a world with its label; verify a test of the chosen frames and look at the sheet of the bridge fixture
- [x] 3.3 Let `metadata.heroSceneId` choose the thumbnail's moment in a world: the first failure or arrival in that scene, else its middle; verify a test and a thumbnail of the bridge's collapse

## 4. The agents

- [x] 4.1 Write `.claude/agents/world-director.md` (input, order of work, placing things, timing, stops and cuts, a small worked example, self-check, output); verify `tests/agents`
- [x] 4.2 Add Build-and-Fix to the scriptwriter and formula 17 to `docs/HOOK_FORMULA.md`; add its checks to the script-auditor
- [x] 4.3 Add `## World facts` to the researcher and the world checks to the visual-auditor, scene-reviewer and publisher; shorten "Camera style" in the scene-director to separate scenes
- [x] 4.4 Route one-take videos in the make-video skill: skip the art-director, run the world-director, the missing-thing question, the note on length (about 40 s), and where a resumed video continues; update the command; run `npm run sync-agents` and verify `tests/agents`
- [x] 4.5 Update `README.md`, `AGENTS.md`, `CLAUDE.md`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md` and `docs/STYLE_GUIDE.md`; verify every documented command runs

## 5. The first real video

- [x] 5.1 Switch the river on; verify `world-places` lists it and `new-video --camera one-take` works
- [x] 5.2 Run `/make-video` for a researched bridge video in Tagalog; note every place an agent got stuck and fix its instructions, not the video by hand
- [x] 5.3 **Owner gate:** the script, at the usual approval step
- [ ] 5.4 Render it; verify `npm run qa` passes and compare it with the approved bridge and a reference reel for cuts, pace and still stretches
- [ ] 5.5 **Owner gate:** the finished video; if it is rejected, switch the river off again
- [ ] 5.6 Write the script and world, without rendering, for a flood story, to check the instructions do not only fit bridges; verify `validate` passes with no hand edits

## 6. Integration

- [ ] 6.1 Verify `npm run typecheck`, `npm test`, `npm run sync-agents` (no changes left) and `npm run -s openspec -- validate living-world-make-video --strict` pass
