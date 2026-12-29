# Tasks

## 1. Setup

- [x] 1.1 Create a git worktree and branch from `dev`; verify `npm run typecheck` and `npm test` pass there before any edit
- [x] 1.2 Save reference frames of the dam, river and current volcano models; verify `npm run ref:frames -- --check` passes on them

## 2. Volcano geometry

- [x] 2.1 Add `remotion/lib/model/volcanoSection.ts`: land height, shoulder, gullies, rim, layer lines, pipe, zone and named places; verify tests cover sheet proportions, asymmetry and same output on repeat calls
- [x] 2.2 Add the downhill lava path; verify a test shows height never increases along it
- [x] 2.3 Add the view's figures to the model schema and `config/model-library/stratovolcano.json`; run `npm run model-catalogue` and verify the catalogue lists them

## 3. Script block and checks

- [x] 3.1 Add the `volcano` block (events, shots) to `src/script/scriptJson.ts` and pass it through the plan with word timing; verify a plan test turns `atWord` into the right time
- [x] 3.2 Add validation: missing figures, unknown place, clashing settings, exaggeration, eruption style against magma; verify a test for each message
- [x] 3.3 Document the block in `docs/SCRIPT_SYNTAX.md`; verify the documented example passes `npm run validate` in a test fixture

## 4. Aimed camera

- [x] 4.1 Add `remotion/lib/model/volcanoCamera.ts` with the end-pose solver; verify tests project every place inside the safe frame above the captions in 9:16 and 16:9
- [x] 4.2 Add the moves and joined shots; verify tests show no jump at a join and the final pose equals the solved one
- [x] 4.3 Add ground clearance; verify a test samples every move and place and finds the camera outside solid rock on every frame
- [x] 4.4 Add the optional exact camera to `subject.ts` and `SubjectScene.tsx`; verify `npm run ref:frames -- --check` shows no change to other subjects

## 5. Exterior

- [x] 5.1 Draw slopes, rock shader, sky, haze and distant hills; verify with wide and summit stills in both aspect ratios
- [x] 5.2 Add forest canopy, nearby plants and grass; verify stills show no round lumps at the foot of the mountain
- [x] 5.3 Compare stills with the river cutaway at full size and fix what falls short before continuing; verify the owner has seen them
- [x] 5.4 Verify `npm run bench:engineering` stays within its limit

## 6. Inside the volcano

- [x] 6.1 Draw the cut face: ground beds, uneven ash and lava layers, pipe and distant magma zone; verify with a summit-to-zone descent strip of stills
- [x] 6.2 Draw the close magma zone with grains and pockets; verify a still measures more rock than melt, wide and close
- [x] 6.3 Draw the pipe interior, rising magma and growing bubbles; verify a test shows bubble size increasing with height, and check stills
- [x] 6.4 Add layers that build the mountain; verify stills at start, middle and end

## 7. Crater, lava and ash

- [x] 7.1 Draw the crater and vent; verify an orbit strip shows an uneven bowl
- [x] 7.2 Draw flowing lava with crust along the downhill path; verify a frame strip shows it moving down
- [x] 7.3 Draw ash, steam and thrown rock; verify close stills show no circle outlines and nothing before the event's word
- [x] 7.4 Verify one frame drawn in two tabs matches, and `npm run bench:engineering` stays within its limit

## 8. Roles and guides

- [x] 8.1 Teach `.claude/agents/scene-director.md` and `.claude/agents/art-director.md` the view, places and moves; run `npm run sync-agents` and verify the agents tests pass
- [x] 8.2 Update `README.md`, `docs/ARCHITECTURE.md` and `docs/MODEL_CATALOG.md`; verify every file they name exists

## 9. Integration

- [x] 9.1 Render a test scene that uses every event and joined shots; watch it for camera jumps, flicker and wrong timing
- [x] 9.2 Merge with the motorcycle work; verify only the engine's own scenes change in `npm run ref:frames -- --check`
- [x] 9.3 Run `npm run typecheck` and `npm test`; verify both pass
