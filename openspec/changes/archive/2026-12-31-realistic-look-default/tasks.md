# Tasks

## 1. Setup

- [x] 1.1 Branch from `dev` after `realistic-fireworks-view` is merged; verify `npm run typecheck` and `npm test` pass before any edit (the work is merged into `dev`; no record shows the tests were run before the first edit, and they pass now)
- [x] 1.2 Save reference frames of ordinary scenes and of the dam, river, volcano and fireworks views; verify a second render matches

## 2. The look switch

- [x] 2.1 Add `look` to the script and style-bible schemas, the plan and `RenderStyleContext`, with a missing look meaning illustrated; verify schema and plan tests, and unchanged reference frames
- [x] 2.2 Make `new-video` write `Look:` from the channel default, with a `--look` option; verify tests for the default and the option
- [x] 2.3 Fail validation when brief and script looks differ; verify a test for a mismatch and for a missing value
- [x] 2.4 Document the setting in `docs/SCRIPT_SYNTAX.md` and `README.md`; verify the documented example validates

## 3. Shared surfaces

- [x] 3.1 Move the shared shaders out of the four views into `remotion/three/realistic/`; verify the views' reference frames are unchanged
- [x] 3.2 Add realistic wood, metal, stone, concrete, paper, fabric and glass to `SurfaceMaterial`, without ink lines; verify close-up stills of each and unchanged illustrated frames

## 4. First look (stop for approval)

- [x] 4.1 Draw realistic ground, sky and distance for one day scene and one night city scene, with the automatic camera; verify stills in 9:16 and 16:9
- [x] 4.2 Match a person's light and shadow in both scenes; verify the face stays readable in a phone-size still
- [x] 4.3 Show the owner before and after stills beside the fireworks and volcano stills; continue only after approval

## 5. Places and effects

- [x] 5.1 Cover every ground kind, backdrop, weather and lighting mood, indoors and outdoors; verify a contact sheet with one still for each
- [x] 5.2 Draw realistic water and plants; verify stills by day, golden hour and night
- [x] 5.3 Draw realistic smoke, dust, fire, explosions and sparks for every effect kind; verify frame strips show no circles, stars, jumps or flicker, and the flash-limit test passes
- [x] 5.4 Use the realistic surfaces on the studio stage; verify label, colour-blind and cut-face tests pass and compare stills of five models
- [x] 5.5 Move objects with their own materials (vehicle interiors, space, underwater, anatomy, documents and the rest) to the realistic surfaces; verify a test covers every object kind and a contact sheet shows each group
- [x] 5.6 Extend the automatic camera to model scenes and realistic views in the realistic look; verify tests for framing, readable labels, variety and unchanged scripted and illustrated cameras

## 6. Coverage and planning

- [x] 6.1 Add `realisticView` to the model library and show it in the catalogue; verify library and catalogue tests
- [x] 6.2 Warn when a realistic video shows a covered model without its view; verify a test for the message
- [x] 6.3 Add the subject list and owner question to make-video and the researcher; verify a dry run on one covered and one missing subject
- [x] 6.4 Teach art-director, scene-director and scene-reviewer the realistic look, and write the steps for building a new view in `docs/ARCHITECTURE.md`; run `npm run sync-agents` and verify the synced copies match

## 7. Turn it on

- [x] 7.1 Benchmark the same scenes in both looks; verify each is within the 2× limit
- [x] 7.2 Render one short test video that is not about fireworks, in both aspect ratios; verify QA passes and the owner approves it
- [x] 7.3 Set `look: realistic` in both channels and the new-channel defaults, and update `docs/STYLE_GUIDE.md`; verify `npm run validate-channel` passes and a new video records the look
- [x] 7.4 Verify reference frames of illustrated scenes are unchanged, then run `npm run typecheck` and `npm test`
