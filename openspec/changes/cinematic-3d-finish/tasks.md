# Tasks

## 1. Safety net and the switch

- [x] 1.1 Add the realistic, full-view and living-world fixtures to `ref:frames`, save them, and verify that `npm run ref:frames -- --check` reports no change on a second run
- [x] 1.2 Add `finish` to the script schema, plan and `RenderStyleContext`, with a missing value meaning standard; verify schema and plan tests, and unchanged reference frames
- [x] 1.3 Add `render_flags.finish` (default `standard` for now) and the `finish_3d` block to the style-bible schema; verify tests for defaults and for an invalid value named in the error
- [x] 1.4 Make `new-video` write `Finish:` for realistic videos, with a `--finish` option; verify tests for the default, the option and an illustrated video
- [x] 1.5 Fail validation when brief and script differ, or when the finish is used with the illustrated look; verify a test for each
- [x] 1.6 Add fixtures for a rainy night street, a lake, a sunlit room, a sunset forest, a classroom, a white-cloth scene, and a one-take world with rain, digging, trucks and a sunset; verify that each validates
- [x] 1.7 Document the setting in `README.md`, `docs/SCRIPT_SYNTAX.md` and `docs/STYLE_GUIDE.md`; verify that the documented example validates

## 2. Shared chain, glow and grade

- [x] 2.1 Build `FinishFx` with a multisampled scene target and shared depth; verify that it draws the same picture on the normal and the software renderer, and that edges stay smooth
- [x] 2.2 Use it in `Scene3D`, `WorldView` and thumbnails for cinematic videos only; verify stills of all three and unchanged standard frames
- [x] 2.3 Add the light layer and mark lamps, flames, sparks and screens; verify that the white-cloth fixture has no glow, a hidden lamp has no halo, and a test lists every marked kind
- [x] 2.4 Count glowing explosions towards the flash limit; verify that the flash test passes on the effects fixture
- [x] 2.5 Add the grade for all ten moods, blended through mood changes and world time, in place of the CSS layer; verify tests for neutral greys, colour-patch limits and smooth blending
- [x] 2.6 Use the same glow and grade in the full realistic views, in place of `FILM`; verify matching stills beside an ordinary scene and an unchanged studio stage
- [x] 2.7 Describe the chain in `docs/ARCHITECTURE.md`; verify that every file it names exists

## 3. First look (stop for approval)

- [x] 3.1 Show the owner before and after stills of glow and grade by day, at sunset, at night, in a room and in a one-take video; continue only after approval

## 4. Reflections

- [x] 4.1 Write `mirrorFor` and the mirrored camera; verify tests for the chosen surface, none in view, under water and clipping at the surface
- [x] 4.2 Draw the half-size mirror image and use it in `Sea.tsx`; verify lake stills at low and high angles, with people joined to their reflection
- [x] 4.3 Use it on wet ground and polished floors; verify the rainy-street fixture, and that dry ground draws no mirror
- [x] 4.4 Use it in living-world rivers and seas, fading with waves, foam and mud; verify the tsunami and river worlds show no flat image on a wave or a cut face
- [x] 4.5 Verify frames drawn out of order are the same, and update `docs/ARCHITECTURE.md`

## 5. Beams of light

- [x] 5.1 Build beam volumes with thickness, depth fade and dust; verify tests for thickness from several angles and a strip of frames that circles a beam
- [x] 5.2 Use them in realistic rooms from the same openings as the floor light; verify that beam and patch line up, and that overcast light has none
- [x] 5.3 Use them for lamps, streetlights and torches in place of today's cones; verify night and mist stills with a person inside a beam
- [x] 5.4 Add low-sun rays; verify the sunset forest, and that the rays fade as the sun leaves the picture
- [x] 5.5 Add beams and low-sun rays to one-take videos, following `daylight` and `rain`; verify a frame strip from day to sunset with no jump
- [x] 5.6 Verify that a document read in a sunlit room is as readable as with the standard finish, and update `docs/ARCHITECTURE.md`

## 6. Surfaces

- [x] 6.1 Add metalness and crevice shade to each pattern in `surface.ts` for the finish; verify close-ups of every pattern, dry and wet
- [x] 6.2 Name the true surface of raw materials in vehicle interiors, underwater, space, set pieces and the rest; verify that the coverage test fails for a guessed surface and passes for all current kinds
- [x] 6.3 Use the matched channels for every thing in one-take videos through `world/finish.tsx`; verify a test over every place and thing kind, and stills dry and in rain
- [x] 6.4 Verify a slow push from wide to close-up on wall, wood and metal shows no shimmer, stretching or repeat

## 7. Ground detail and repeats

- [x] 7.1 Move `Copies` to a shared place; verify that world reference frames are unchanged
- [x] 7.2 Write `groundDetail` for each ground kind, with its clear rules; verify tests for paths, roads, water, camera space, era, weather and sameness between runs
- [x] 7.3 Draw it in ordinary scenes; verify wide and close stills of forest, beach, field and desert
- [x] 7.4 Draw it in one-take videos, clear of the whole camera path and planned steps, and hidden where ground is dug, flooded or cut; verify a frame strip in which nothing pops in, floats or blocks the view
- [x] 7.5 Draw repeated dressing together; verify that the classroom looks the same with fewer draw calls
- [x] 7.6 Update `docs/ARCHITECTURE.md` with where to add detail for a new ground kind; verify that the files it names exist

## 8. Speed, approval and default

- [x] 8.1 Make `bench:look` measure the 2x look limit with the standard finish, and compare finishes with the 1.5x limit, including a living world; verify that every fixture passes, and that `bench:engineering` still passes
- [x] 8.2 Render one ordinary and one one-take test video with the finish; verify that QA passes on both, and that the one-take video's events and camera match its standard version frame for frame
- [x] 8.3 Show the owner both videos beside the standard version; continue only after approval
- [x] 8.4 Teach `art-director`, `scene-director`, `world-director` and `scene-reviewer` what the finish does and what to check, and copy `Finish:` into the script; run `npm run sync-agents` and verify that the copies match
- [x] 8.5 Set `finish: cinematic` in both channels and the schema default, and update `README.md` and `docs/STYLE_GUIDE.md`; verify `npm run validate-channel` and that a new video records it
- [x] 8.6 Run `npm run ref:frames -- --check`, `npm run typecheck` and `npm test`; verify that all pass
