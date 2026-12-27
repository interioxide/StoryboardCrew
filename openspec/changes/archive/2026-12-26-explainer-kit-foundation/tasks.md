# Tasks

## 1. Protect What Exists

- [x] 1.1 Record reference frames for the engine proof scenes (all strokes, cut, heat, exploded view, labels) in both formats. Verify `npm run ref:frames -- --check` covers them and passes twice in a row

## 2. Shared Scene Code

- [x] 2.1 Split `EngineScene` into a shared subject scene and an engine subject. Verify engine frames match 1.1
- [x] 2.2 Make bounds, exploded view, anchors, heat and overlay content take a subject instead of engine tables. Verify existing engine tests pass unchanged and frames match
- [x] 2.3 Make `planMachine` and `engineeringChecks` work on a subject. Verify all engine validation tests pass unchanged
- [x] 2.4 Update `docs/ARCHITECTURE.md` for the new split. Verify every file it names exists

## 3. Settle the Format

- [x] 3.1 Write draft models on paper for a gearbox, a house circuit, a suspension bridge and a faulted rock block. Verify each fits the format with no field-specific field in the core; record any changes in design.md
- [x] 3.2 Add the model file schema, `scene3d.model` and the shared schema fragment. Verify tests cover a valid model, an unknown name, a typed size and an unconnected part

## 4. Fact Sheet

- [x] 4.1 Add unit kinds and conversion for all listed units. Verify tests cover mixed lengths, wrong unit kinds and imperial output
- [x] 4.2 Add model-required values, typical values with their note, and defining values. Verify the spec scenarios as tests, and that the engine sheet still passes
- [x] 4.3 Add reduced scales and declared exaggeration with their notes. Verify 1:500 and 3x height scenarios
- [x] 4.4 Document the sheet changes in `docs/SCRIPT_SYNTAX.md`. Verify the documented examples validate

## 5. Assembly and Motion

- [x] 5.1 Add the registry and basic parts: housing, shaft, plate, block, pipe, bolt. Verify each part's bounds and connection points in tests
- [x] 5.2 Add placement through connections. Verify a size change moves attached parts and every joint stays closed
- [x] 5.3 Add drives and motion through connections, with fixed, bearing, slider and coupled-shaft connections. Verify frame-order independence and exact ratios
- [x] 5.4 Add conflict, missing-drive and collision checks. Verify a locked loop and a collision are rejected with both names
- [x] 5.5 Add the three motion bases, time scaling and planner-stored curves. Verify the accuracy spec's scenarios, including the 600 times example

## 6. Showing Models

- [x] 6.1 Render models through the shared scene with materials, cuts, see-through and instancing. Verify stills of a basic assembly and hatched faces on every cut part
- [x] 6.2 Derive exploded-view order from connections. Verify no parts cross and all return exactly
- [x] 6.3 Add labels, dimensions, arrows, flow and heat for any part. Verify the label overlap tests with model anchors
- [x] 6.4 Fit the stage, grid, shadows and lens to size. Verify stills of a 10 mm and a 1,000 m subject with equal framing
- [x] 6.5 Add illustrative, typical, scale, exaggeration and time notes in English and Tagalog, plus the no-motion warning. Verify notes appear only when they apply
- [x] 6.6 Add a 500-part model benchmark beside `bench:engineering` (moved from group 1: it needs the model renderer) and run both. Verify at most 2x the baseline
- [x] 6.7 Document `scene3d.model` in `docs/SCRIPT_SYNTAX.md` and `docs/STYLE_GUIDE.md`. Verify every example validates

## 7. Library and Agents

- [x] 7.1 Add ready-made models with options and optional parts. Verify reuse with two sheets and a broken removal
- [x] 7.2 Add the catalogue command and its out-of-date test. Verify every catalogue example validates
- [x] 7.3 Add the model preview command. Verify it renders views with part names and lists errors
- [x] 7.4 Update `researcher`, `scene-director`, `visual-auditor`, `scene-reviewer` and `/make-video`, then run `npm run sync-agents`. Verify the agent-file tests pass
- [x] 7.5 Update `README.md` with the new commands. Verify each command runs as written

## 8. Integration

- [x] 8.1 Render a short 9:16 fixture with one basic model through `npm run video`, `check-scenes -- --sheet` and QA. Verify QA passes
- [x] 8.2 **Owner check:** show the contact sheet and record the decision here
  - 2026-12-26: first sheet returned for framing (wide model too small in 9:16); reframed sheet approved.
- [x] 8.3 Verify all reference frames, old and new, are unchanged
- [x] 8.4 Run `npm run typecheck` and `npm test`

## Workflow follow-up

- Archive this change before starting `mechanical-explainer-kit`.
