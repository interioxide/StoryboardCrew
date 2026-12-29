# Tasks

## 1. Setup

- [x] 1.1 Create a git worktree and branch from `dev`; verify `npm run typecheck` and `npm test` pass there before any edit
- [x] 1.2 Save reference frames of the volcano, dam, river and ordinary 3D scenes; verify `npm run ref:frames -- --check` passes

## 2. Model and site

- [x] 2.1 Add the shell and mortar part kinds and `config/model-library/aerial-shell.json`; run `npm run model-catalogue` and verify the library and catalogue tests pass
- [x] 2.2 Add `remotion/lib/model/fireworksSite.ts` with the site, cut, star layouts and named places; verify tests cover sheet sizes, part order and same output on repeat calls
- [x] 2.3 Add the shell's flight; verify a test shows speed falling all the way up and the shell at the burst point on time

## 3. Script block and checks

- [x] 3.1 Add the `fireworks` blocks to the script and model schemas and resolve word timing in the plan; verify a plan test turns `atWord` into the right time for events, bursts and shots
- [x] 3.2 Add validation for missing parts, unknown places, clashing settings, a closed shell and a first joined shot; verify a test for each message
- [x] 3.3 Document the block in `docs/SCRIPT_SYNTAX.md`; verify the example passes validation as a test fixture

## 4. Camera

- [x] 4.1 Share the volcano's solving, joining and easing maths; verify volcano camera tests and reference frames are unchanged
- [x] 4.2 Add the fireworks places and moves; verify tests put every place inside the clear frame in 9:16 and 16:9, and show no jump at a join
- [x] 4.3 Keep the camera out of ground, tube and casing; verify a test samples every move and place

## 5. First look

- [x] 5.1 Draw the night site, mortar rack and closed shell with their materials; verify wide and close stills in both aspect ratios
- [x] 5.2 Draw the cutaway with lift charge, fuse, burst charge and stars, including ring and heart layouts; verify each part can be told apart in a phone-size still
- [x] 5.3 Draw one peony burst; verify a test counts at least 200 stars and a frame strip shows it slow, droop and fade
- [ ] 5.4 Show the owner the closed shell, cutaway and burst stills beside the volcano's; verify they approve before continuing

## 6. Events and effects

- [ ] 6.1 Draw lift-off: flash, smoke and climbing shell; verify a frame strip shows nothing before its word and the shell never hidden
- [ ] 6.2 Draw the burning fuse, coloured stars and blue washing out; verify stills before, during and after each word
- [ ] 6.3 Add the other patterns and multiple bursts; verify stills show a facing heart and a squashed edge-on one
- [ ] 6.4 Light smoke, ground and mortars from bursts, and draw the sonic boom; verify stills show no flat discs, circles or cornered rings, and a test caps flashes at three a second
- [ ] 6.5 Attach labels to parts and stars; verify a strip shows them following and clear of captions
- [ ] 6.6 Plan launch and burst sounds; verify a plan test puts each on its event's frame
- [ ] 6.7 Add an 8-burst scene to `npm run bench:engineering`; verify it stays within the limit and one frame drawn in two tabs matches

## 7. Roles and guides

- [ ] 7.1 Teach `.claude/agents/scene-director.md` and `.claude/agents/art-director.md` when and how to use the view; run `npm run sync-agents` and verify the agents tests pass
- [ ] 7.2 Update `README.md` and `docs/ARCHITECTURE.md`; verify every file they name exists

## 8. Integration

- [ ] 8.1 Render a fixture that uses every event, pattern and joined shot; watch it for jumps, flicker and wrong timing
- [ ] 8.2 Verify `npm run ref:frames -- --check` shows no change to other scenes
- [ ] 8.3 Run `npm run typecheck` and `npm test`; verify both pass

## Workflow follow-up

- Join the branch with `dev` once its uncommitted edits are committed.
- Remake the fireworks video that prompted this with the new view, through the normal video workflow.
