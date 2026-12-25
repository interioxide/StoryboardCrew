# Tasks

## 1. Carry-over between scenes

- [x] 1.1 Add `continues` to the character schema and a pure `carryOverCharacters` in `src/script/`; verify with unit tests for reactions, several scenes in a row, overrides and unmarked characters
- [x] 1.2 Apply it in `src/render/plan.ts` and start `evaluateActor3dCore` from the carried state and time; verify tests show `trip_fall` opening on the ground and a new action easing in
- [x] 1.3 Run script checks on the carried state, reject invalid `continues`, warn on time-jump transitions; verify with tests in `tests/script/checks.test.ts`
- [x] 1.4 Teach scene-director when to use `continues`, document it in `docs/SCRIPT_SYNTAX.md` and `docs/ARCHITECTURE.md`, run `npm run sync-agents`; verify the sync reports no differences

## 2. Partner reactions

- [x] 2.1 Add `take_hit` and `offer_hand` to the schema and `STORY_ACTIONS`; verify the story-action smoothness test passes for both
- [x] 2.2 Add `react` to the schema and a pure `reactToPartners`, used in both places `Scene3D.tsx` places characters; verify tests for each row of the table, scripted wins, opt-out, busy characters and hit timing
- [x] 2.3 Warn when no one can react; verify with a test in `tests/script/checks.test.ts`
- [x] 2.4 Render sample stills of every pair facing left and right; verify contact looks right and no one clips
- [x] 2.5 Update scene-director, scene-reviewer and `docs/SCRIPT_SYNTAX.md`, run `npm run sync-agents`; verify the sync reports no differences

## 3. Sitting down and standing up

- [x] 3.1 Give `seatedLegLayout` a `sit` amount and drive it from the action blend; verify `seatedlegs` tests pass and a new test limits movement to 0.12 units per frame both ways
- [x] 3.2 Draw the blended legs and hips in `Character2D3D.tsx`; verify with stills through the movement for trousers, skirt and robe
- [x] 3.3 Remove any "start seated" advice from scene-director and docs, run `npm run sync-agents`; verify the sync reports no differences

## 4. Hands

- [x] 4.1 Describe the hand shapes as matching parts; verify stills of the unchanged shapes match today's
- [x] 4.2 Blend between shapes using the action blend, with a capped cache; verify a test finds at least three in-between shapes and grips stay fixed

## 5. Cloth and hair

- [x] 5.1 Add `acting.cloth_sway` to the style-bible types, defaults and both channels, documented in `docs/STYLE_GUIDE.md`; verify `npm run validate-channel` passes
- [x] 5.2 Add a pure `clothSway`; verify tests for limits, smoothness, frame order, sudden stops, indoors and strength 0
- [x] 5.3 Apply it to skirts, dresses, robes, hakama, sarongs, capes, aprons, scarves and long hair; verify stills of each while walking show no gap at the fixed edge

## 6. Final checks

- [x] 6.1 Render one short clip that uses every part, without touching `videos/`; verify by watching it and by render time staying within 5% of before
- [x] 6.2 Update the character-acting line in `README.md`; verify it matches what was built
- [x] 6.3 Run `npm run typecheck` and `npm test`; verify both pass
