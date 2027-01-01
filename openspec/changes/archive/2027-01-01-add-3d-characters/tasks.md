# Tasks

Stop at every task marked **Owner approval** and wait for the owner's answer.

## 1. Safety net and the switch

- [x] 1.1 Add fixtures with 2D people, a crowd, a rider, an engineering scene with a person and a one-take worker to `ref:frames`; verify that `npm run ref:frames -- --check` reports no change on a second run
- [x] 1.2 Add `characterStyle` and an optional character `gender` to the script schema, plan and `RenderStyleContext`, with a missing value meaning 2D; verify schema and plan tests, and unchanged reference frames
- [x] 1.3 Add `render_flags.characters` (default `2d` for now) and a `people_3d` block (detail sizes, limits, expression strength) to the style-bible schema; verify tests for defaults and for an invalid value named in the error
- [x] 1.4 Add `--characters 2d|3d` to `new-video` and write `Characters:`; verify tests for the default, each option, one-take, the illustrated look, `--photo-heads` alone, and 3D with photo heads failing without creating a folder
- [x] 1.5 Fail validation when brief and script differ, for 3D in the illustrated look, and for a photo head in a 3D video; verify a test for each
- [x] 1.6 Document the setting in `README.md` and `docs/SCRIPT_SYNTAX.md`, marked as not yet offered; verify that the documented example validates

## 2. The human model

- [x] 2.1 Write `npm run build-people`: read the pinned MakeHuman files, check license and checksums, and fail on an unlisted file; verify tests for a changed file, a missing file and a CC-BY file
- [x] 2.2 Pack body, eyes, teeth, lashes, skeleton, weights and the chosen shapes without genital and helper geometry; verify vertex counts, weights that add up to one, and the total size against the limit in `people_3d`
- [x] 2.3 Log the files in `assets/LICENSES.csv` and describe the command in `docs/ASSET_PIPELINE.md`; verify that the license check passes
- [x] 2.4 Write the pure shape mixer for gender, age, build, face shape and features; verify tests for proportions per age and gender, and the same result on every run
- [x] 2.5 Load the model before drawing, and fail the check before a render when it is missing or damaged; verify a test for each case

## 3. Sample scene

- [x] 3.1 Write the shared 3D pose and skeleton in `remotion/lib/people/`, with joint limits; verify tests for reach, limits, planted feet and frames drawn out of order
- [x] 3.2 Draw skin, eyes, teeth and hands with the realistic surfaces; verify close-ups in day, night and warm indoor light
- [x] 3.3 Build one hairstyle for each of two people, and one full outfit each with one fitted, one hanging and one solid item; verify turntable stills with no gaps or poke-through
- [x] 3.4 Add eight expressions and five actions (stand, walk, sit, point, recoil in shock); verify frame strips with no jumps
- [x] 3.5 Draw 3D people in `Scene3D` when `characterStyle` is `3d`; verify that contact shadows, focus, glow and mirrors include them, and that 2D reference frames are unchanged
- [x] 3.6 Add a characters part to `bench:look` with a 2x limit; verify the sample scene's result and record it here. Result (M1, 2027-01-01): 1.20x on the road, 1.10x in the close-up, 1.14x in the house
- [x] 3.7 **Owner approval:** show the sample scene as a short clip with sound off, beside the same scene in 2D, with phone-size stills; continue only after approval (approved 2027-01-01)

## 4. Faces, hair and likeness

- [x] 4.1 Add the new face fields to the schema, and make a missing `gender` an error in 3D; verify schema tests
- [x] 4.2 Finish face shapes, features, age lines, builds and children; verify a review sheet of every option from the front and the side
- [x] 4.3 Give people without settings a varied, repeatable face that suits the story's place; verify tests that no two in a scene match and that the same id always gives the same face
- [x] 4.4 Build every hairstyle and facial hair style, with length, colour, soft movement and a version under headwear; verify the coverage test and a sheet from four sides
- [x] 4.5 Add eyewear, tattoos, skin details and the silhouette option; verify stills on three face shapes
- [x] 4.6 Test likeness on three public figures with verified photos and different features; verify that the features listed for each can be seen at phone size
- [x] 4.7 Document the fields in `docs/SCRIPT_SYNTAX.md` and `docs/CHARACTER_BIBLE.md`; verify that every example validates
- [x] 4.8 **Owner approval:** show the face, hair and likeness sheets (approved 2027-01-01)

## 5. Acting

- [x] 5.1 Write all 25 expressions as facial movement recipes with eased changes and blinks; verify the sheet on a woman, a man, a child and an elder, and a test for limits
- [x] 5.2 Add eye, head and body turning for every direction, `lookAt` and `eyeGlance`; verify tests for order and limits
- [x] 5.3 Build standing, talking and gesture actions, with all hand shapes; verify a review strip per action
- [x] 5.4 Build walking, running, sneaking, marching, climbing, swimming, crawling, dancing and falling; verify tests for sliding feet and ground contact
- [x] 5.5 Build seated, kneeling, lying and sleeping actions on real furniture; verify that bodies rest on each seat and bed
- [x] 5.6 Build work, travel, everyday and emotional story actions; verify a review strip per action
- [x] 5.7 Build fighting, archery, riding and motorcycle actions; verify that arrows leave on the right frame and riders stay seated
- [x] 5.8 Build two-person actions, hand-overs, carrying a baby and automatic reactions; verify contact for a tall and a short person, and for an adult and a child
- [x] 5.9 Support `motionSegments`, `handTargets`, `holding`, `continues`, `emerge` and `hideAtPct`; verify a test for each, and named errors or warnings for 2D-only fields
- [x] 5.10 Add all 17 effects, placed clear of headwear; verify a sheet with a bare head and a wide hat
- [x] 5.11 Add the coverage test over every action, gesture, expression and effect; verify that it fails when one is removed
- [x] 5.12 Describe in `docs/ARCHITECTURE.md` and `docs/CHARACTER_BIBLE.md` how to add an action; verify that every file named exists
- [x] 5.13 **Owner approval:** show the acting as short clips by family

## 6. Wardrobe

- [x] 6.1 Write the item list with slot, form, material, periods, regions, layer and hair effect, and the three garment forms; verify tests for fit on every gender, age and build
- [x] 6.2 Add a pose test that puts each garment through extreme poses and measures poke-through; verify that it fails on a deliberately bad garment
- [x] 6.3 Build Philippine clothing: baro, Filipiniana, salakot, putong, bahag, sarong, and Spanish-era uniforms, hats, arms and accessories; verify the sheet against the sources in the attire guide
- [x] 6.4 Build modern everyday and office clothing, bags, phones and laptops, and add missing items such as jeans; verify the sheet and the pose test
- [x] 6.5 Build work clothing: construction, medical, police, military and farm, with new items such as hard hat, safety vest, scrubs, stethoscope, police cap and tool belt; verify that each job can be recognized without a label
- [x] 6.6 Build world history: Roman, medieval, Renaissance, Ottoman, Indian, Korean, Chinese and Japanese clothing, armor, headgear and arms; verify the sheet against the attire guide
- [x] 6.7 Build the remaining items: religious and royal dress, space and future wear, instruments, badges and custom accents; verify the coverage test over every name the schema accepts
- [x] 6.8 Dress people whose garments are missing, by period; verify tests for each slot, both genders and a child
- [x] 6.9 Check periods and regions in validation from the item list, and reject 3D-only items in 2D videos; verify tests for a wrong period, a foreign item, two cultures meeting and a story that moves through time
- [x] 6.10 Update `docs/HISTORICAL_ATTIRE_GUIDE.md` with sources and `docs/SCRIPT_SYNTAX.md` with the item table made from the list; verify a test that the table matches the list
- [x] 6.12 Hold every item and action prop at its real grip point, with the fingers closed on it, for both hands and left-handers; verify with the grip tests and close-up sheets
- [x] 6.13 Run the straps of the backpack and the satchel unbroken from the bag, over the shoulder (on cloth or bare skin) and back to the bag, and rest the backpack against the back; verify with `tests/people/straps.test.ts` and close-ups in still and moving poses
- [x] 6.11 **Owner approval:** show the four main wardrobe sheets

## 7. One-take worker

- [x] 7.1 Add `gender`, `age`, `build` and `appearance` to a world's `person`, keeping `wear`; verify schema tests and that old worlds still validate
- [x] 7.2 Draw the shared 3D people in worlds that record 3D characters, with today's walking, jobs and carrying; verify that hands stay on tools, feet stay planted, and old worlds match their reference frames
- [x] 7.3 Give workers without settings different faces, builds and genders, and period work clothes before hard hats; verify tests for three workers and for a story set in 1890
- [x] 7.4 Add the `react` event with its expression, movement and return to work; verify a strip of a worker reacting to a collapse during a job, and validation errors for a missing target or a walking person
- [x] 7.5 Update `docs/SCRIPT_SYNTAX.md` and `world-director.md`, and run `npm run sync-agents`; verify that the documented world validates
- [x] 7.6 **Owner approval:** show the bridge fixture with a mixed crew. Approved on 2027-01-01

## 8. Crowds and other places people appear

- [x] 8.1 Build the `far` level and the shared crowd bodies; verify stills beside a main person
- [x] 8.2 Draw crowds in 3D with every behaviour, wardrobe option and hand prop, and add `people`; verify an audience, a march, a panic and an army, with no two neighbours alike
- [x] 8.3 Draw 3D people in engineering scenes and covers, and on horses, boats and vehicles; verify a still of each
- [x] 8.4 Verify that the largest crowd renders on this Mac without running out of memory, and record its time here Done 2027-01-01: 6 blocks of 8 × 14 (240 people drawn), 143 frames at full size with the usual number of tabs: 3D 69 s and 2.8 GB at most, 2D 210 s and 4.8 GB. Making the people ready takes about 5 s once per different crowd, before the render.
- [x] 8.5 Document crowds in `docs/SCRIPT_SYNTAX.md`; verify that the example validates

## 9. Checks and `/make-video`

- [x] 9.1 Warn about plain people, people who look alike and unexplained changes of look between scenes; verify a test for each, including a shared uniform
- [x] 9.2 Teach the researcher to record gender, age, features and sourced clothing, and the art director to write 3D character sheets with the likeness table; verify on one documentary topic
- [x] 9.3 Teach the scene director the 3D fields, the visual auditor to check 3D clothing, and the scene reviewer to check likeness, plainness and poke-through; run `npm run sync-agents` and verify that the copies match
- [x] 9.4 Add the Characters question to the `/make-video` skill and command, make Photo heads depend on it, and handle `--characters` and `--resume`; keep it switched off, and verify by walking through 3D, 2D, one-take, fiction and landscape
- [x] 9.5 Update `README.md`, `AGENTS.md` and `docs/STYLE_GUIDE.md`; verify that no document still says people are always 2D

## 10. Speed, approval and default

- [x] 10.1 Run `npm run bench:look` on a close-up, a dialogue, a battle, a crowd and a one-take; verify that each is within 2x, and record the results here
  - Results (2D → 3D per frame): close-up 1.18×, road dialogue 1.29×, home 1.22×, audience 1.09×, army 1.05×, largest crowd 0.65×, one-take with crew 1.68×.
- [x] 10.2 Verify that the same frames drawn alone, twice and out of order are identical, and that a render works with the network off
  - Results: home, audience, army and a one-take scene are identical in a run, in three tabs, and alone in reverse order; audience and army with the web blocked. Found and fixed: benches lacked their wood grain on a tab's first frame.
- [x] 10.3 Make one full video with 3D characters through `/make-video` on a topic the owner picks; verify that `npm run qa` passes
- [x] 10.4 **Owner approval:** show the finished video and its render time
- [x] 10.5 Switch the question on and set `render_flags.characters: 3d` for both channels and new channels; verify tests for the default and `npm run validate-channel`
- [x] 10.6 Run `npm run ref:frames -- --check`; verify that no old video, crowd or worker changed
- [x] 10.7 Run `npm run typecheck` and `npm test`; verify that both pass
