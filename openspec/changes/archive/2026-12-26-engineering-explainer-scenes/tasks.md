# Tasks

## 1. Measure First

- [x] 1.1 Add `npm run bench:engineering`, reusing the approach in `src/cli/bench-set-pieces.ts`: render the set-piece benchmark scene and an engineering fixture in the same run and report the ratio. Verify two baseline runs agree within 10%
- [x] 1.2 Throwaway spike with a hollow cylinder, inner rod, spring and grid: test stencil cut faces through `PostFx`, multisampling against a post-process edge filter, and cut-aware GTAO against baked crevice shading (design decisions 5 and 10). Record times and stills, and write the chosen options into `design.md`
- [x] 1.3 If no combination fits 2x, show the owner the measurements and stills and agree what to do before continuing (not needed: a combination fits, see design.md "Spike results")
- [x] 1.4 Save reference frames of existing scenes (set pieces, characters, night, indoor) for the "existing videos unchanged" check

## 2. Fact Sheet and Units

- [x] 2.1 Research 2–3 real single-cylinder overhead-cam engines with published bore, stroke, rod length, valve sizes, valve timing, spark timing and rated speed. Present them with sources; **owner picks one**
- [x] 2.2 Write `src/script/machineSheet.ts` (schema, bases, formulas, metric-to-imperial conversion, rounding) and a sample sheet in `tests/fixtures/` for the chosen engine. Verify with unit tests for each basis, conversion and the 1% displacement check
- [x] 2.3 Add the `engineering` block to `src/config/styleBibleTypes.ts`, `remotion/lib/styleBible.ts` and each channel's `style_bible.yaml`, optional imperial units to `channel.json`, and both to the `/new-channel` defaults. Verify `npm run validate-channel` passes for both channels
- [x] 2.4 Add `scene3d.machine` and the `engineering` enclosure to `src/script/scriptJson.ts`. Verify existing fixtures still parse unchanged

## 3. Engine Motion (no rendering)

- [x] 3.1 Build crank, rod, piston and camshaft poses in `remotion/lib/engineering/`. Test at every degree of 720°: formula match and joints within 0.1% of the stroke, and the same result in any frame order
- [x] 3.2 Add valve lift, matching cam outlines, spring length, spark timing, rocker arm angle and stroke names. Test cam contact, spring seats, overlap, and one spark per cycle
- [x] 3.3 Add shown speed, slowed factor, and word-timed start, stop and hold. Test that a hold lands exactly on its angle and that too-fast motion is caught
- [x] 3.4 Write `src/script/engineeringChecks.ts` and call it from `checks.ts`: missing sheet or values, bad sources, hand-typed measurements, rod too short, valve-piston contact, unknown parts. Test one failing case for each
- [x] 3.5 Resolve sheet values and `atWord` timings in `src/render/plan.ts`. Verify planner tests give exact scene fractions

## 4. Engine, Stage and Shading

- [x] 4.1 Build every engine part as a closed solid from the sheet. Test for closed meshes, correct sizes, stable names and cached geometry. First check the rocker arm layout, timing drive side and cylinder angle against reference drawings (no drawing found; owner chose a typical layout, see design decision 11)
- [x] 4.2 Add the six engineering materials to `remotion/lib/materials.ts`. Verify with a sample sheet in colour and greyscale
- [x] 4.3 Build the engineering stage: labelled grid, neutral light and tone mapping, no fog, no grade, no depth of field, low-distortion lens, no sparse-set warning. Verify equal framing between lenses in both formats
- [x] 4.4 Add the edge smoothing and crevice shading chosen in 1.2, for engineering scenes only. Verify the 1.4 reference frames are still identical
- [x] 4.5 Assemble the moving engine in `remotion/three/engineering/`. Render stills at 0°, 90°, 180°, 360°, 540° and one valve-overlap angle, plus one with a character (stills: evidence/engine-stills-9x16.jpg; the basic section cut from 5.1 was built early so the inside shows)
- [x] 4.6 **Owner approval 1: engine stills**, beside the reference drawings. Record the decision here before starting group 5

  Approved by the owner on 2026-12-26 from evidence/engine-stills-9x16.jpg and evidence/engine-still-16x9-materials.jpg (level cylinder kept in both formats).

## 5. Cutaways and Exploded View

- [x] 5.1 Add section cuts with hatched faces, cut ink outlines and shadows, the whole-parts convention, and out-of-range checks. Verify a cut-away region matches a still where that part is absent
- [x] 5.2 Add the see-through housing within the channel's glow settings. Verify the running piston reads clearly at Short size
- [x] 5.3 Add the ordered exploded view with guide lines and the hold-first check. Test that parts do not intersect and return exactly

## 6. Flow, Heat, Force and Labels

- [x] 6.1 Add gas flow driven by valve lift. Test that closed valves give no flow and that direction is correct in all four strokes
- [x] 6.2 Add heat colours and the legend. Test colour match within CIEDE2000 5 and order under colour-deficiency simulation
- [x] 6.3 Add force and torque arrows with directions from the current pose. Test the power stroke and an arrow with no value
- [x] 6.4 Add labels, dimensions, spotlight, scale note and slowed note with one shared layout. Test zero overlaps, safe zones, caption clearance, label limits and reading time in 9:16 and 16:9
- [x] 6.5 Run `npm run bench:engineering` on the full scene. Verify at most 2x, using the fallback order in design decision 10 if needed
- [x] 6.6 **Owner approval 2: a 10–15 second motion test** with one full cycle, a cut, flow and labels. Record the decision here

  Approved by the owner on 2026-12-26 ("Approve, continue"), on the 14-second 9:16 clip: cut, more than two full cycles, gas flow, arrows and labels.

## 7. Agents and Docs

- [x] 7.1 Update `researcher` (fact sheet, reference drawings, gaps), `scriptwriter` (plain narration, detail in labels) and `script-auditor` (allow technical labels, check mechanical claims)
- [x] 7.2 Update `art-director`, `scene-director`, `visual-auditor` and `scene-reviewer` (stage, cuts, label limits, engineering audit), and `/make-video` (when to use engineering mode)
- [x] 7.3 Run `npm run sync-agents` and verify the agent-file tests pass
- [x] 7.4 Update `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, `docs/STYLE_GUIDE.md` and `README.md`. Verify every documented example validates

## 8. Proof in Both Formats

- [x] 8.1 Build a multi-scene 9:16 engine fixture and check it with `npm run check-scenes -- --sheet`, the engineering audit and the QA gate
- [x] 8.2 Build a 16:9 version from the same fact sheet with more labels. Verify no overlaps and that both versions show the same values
- [x] 8.3 Compare all 1.4 reference frames and confirm existing scenes are unchanged
- [x] 8.4 Run `npm run typecheck` and `npm test`

## Workflow follow-up

- After both owner approvals, propose the mechanical library as the next change, then civil, then electrical.
- Archive with `npm run -s openspec -- archive engineering-explainer-scenes` after owner review.
