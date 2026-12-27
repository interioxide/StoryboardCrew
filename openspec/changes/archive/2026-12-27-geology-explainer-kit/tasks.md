# Tasks

## 1. Check the Plan

- [x] 1.1 Compare this plan with earlier kits as built and correct design.md. Verify `openspec validate geology-explainer-kit --strict` passes
  - 2026-12-27: blocks are side profiles carried back, not 2D height grids; see design decision 1.
- [x] 1.2 Write sourced fact sheets for one fault and one plate boundary. Verify sheet validation passes and list any gaps for the owner
  - 2026-12-27: tests/fixtures/geo-fault and geo-boundary. Gaps (illustrative): block size and depth, crust thicknesses, S wave speed.
- [x] 1.3 Confirm the ETOPO licence and size. Verify the terms are recorded in design.md before any file is added
  - 2026-12-27: CC0 1.0, about 1.2 MB at a third of a degree; design decision 3.
- [x] 1.4 Add rock patterns, magma, ash and water materials to the style bible and `docs/STYLE_GUIDE.md`. Verify the five rock types can be told apart in greyscale
  - 2026-12-27: rock_* and wave colours in the style bible; a pattern per rock. Greyscale: patterns differ as well as brightness.

## 2. Lead Topic: Plates and Earthquakes

- [x] 2.1 Add layered blocks. Verify layer order, no crossings or gaps, and the older-on-top error
  - 2026-12-27: stratum parts; tests/remotion/model-terrain.test.ts.
- [x] 2.2 Add folds and faults. Verify every layer is offset by the same slip
  - 2026-12-27
- [x] 2.3 Add plate boundaries and the three fault types. Verify directions for pulling, pushing and sliding
  - 2026-12-27: spreading, collision, subduction, and strike-slip for sliding past.
- [x] 2.4 Add strain, sudden slip and P and S waves. Verify the 100 km arrival gap and the 32 times energy ratio
  - 2026-12-27
- [x] 2.5 Add the time readout and map hand-off. Verify north stays the same across the join
  - 2026-12-27: handOff.ts.
- [x] 2.6 Add ready-made models and documentation. Verify catalogue examples validate
  - 2026-12-27
- [x] 2.7 **Owner approval 1: stills** in 9:16. Record the decision here
  - 2026-12-27: owner chose "Approve, continue" (videos/wizzy-en/geo-approvals/), told about the profile design change.
- [x] 2.8 **Owner approval 2: a 10 to 15 second motion test** with strain, slip and waves. Record the decision here
  - 2026-12-27: owner chose "Approve, continue" (videos/wizzy-en/geo-approvals/earthquake-motion-test.mp4).

## 3. Volcanoes

- [x] 3.1 Add volcano types, chambers, conduits and eruption layers. Verify sizes and alternating layers
  - 2026-12-27: volcanoParts.ts, drawn cut; tests/remotion/model-volcano.test.ts.
- [x] 3.2 Add eruption styles and hazards. Verify the mismatch warning and that hazards look different
  - 2026-12-27: eruption from silica and gas, mismatch warning, lava, ash, pyroclastic flow and mudflow.
- [x] 3.3 Document volcanoes. Verify examples validate
  - 2026-12-27: docs/SCRIPT_SYNTAX.md, ARCHITECTURE.md, MODEL_CATALOG.md.
- [x] 3.4 **Contact sheet** for the owner. Record the decision here
  - 2026-12-27: owner chose "Approve, continue" (videos/wizzy-en/geo-approvals/4-volcanoes.png).

## 4. Tsunamis

- [x] 4.1 Add the height grid and log it in `assets/LICENSES.csv`. Verify the asset check passes and rendering makes no network calls
  - 2026-12-27: assets/geo/etopo2022-third-degree.i16, logged in assets/LICENSES.csv; read from disk when planning.
- [x] 4.2 Add seafloor start, speed and growth. Verify 710 km/h at 4,000 m and doubling at 250 m
  - 2026-12-27: remotion/lib/model/tsunami.ts; tests/remotion/model-tsunami.test.ts.
- [x] 4.3 Add arrival lines on the maps. Verify a past event is within 10% in open ocean
  - 2026-12-27: Chile 1960 to Hilo 14.7 h (published 14.8) and Japan 22.8 h (22), Aleutians 1946 to Hilo 4.8 h (4.9); tests/geo/travelTime.test.ts.
- [x] 4.4 Document tsunamis. Verify examples validate
  - 2026-12-27: docs/SCRIPT_SYNTAX.md, ARCHITECTURE.md, MODEL_CATALOG.md.
- [x] 4.5 **Contact sheet** for the owner. Record the decision here
  - 2026-12-27: owner chose "Approve, continue" (videos/wizzy-en/geo-approvals/5-tsunami.png).

## 5. Rivers, Caves and Sinkholes

- [x] 5.1 Add rivers, water tables and erosion by hardness. Verify the uphill error and the undercut waterfall
  - 2026-12-27: river-land, waterfall and water table; tests/remotion/model-water.test.ts.
- [x] 5.2 Add caves and sinkholes. Verify the granite error and that hole size fits the cave
  - 2026-12-27: cave part and collapse; same tests.
- [x] 5.3 Document them. Verify examples validate
  - 2026-12-27: docs/SCRIPT_SYNTAX.md, ARCHITECTURE.md, MODEL_CATALOG.md.
- [x] 5.4 **Contact sheet** for the owner. Record the decision here
  - 2026-12-27: owner chose "Approve, continue" (videos/wizzy-en/geo-approvals/6-rivers-caves.png).

## 6. Integration

- [x] 6.1 Update `researcher`, `script-auditor` and `visual-auditor` for geology values, prediction claims and safety advice, then run `npm run sync-agents`. Verify agent-file tests pass
  - 2026-12-27: researcher, script-auditor, visual-auditor; synced.
- [x] 6.2 Update `README.md`. Verify links work
  - 2026-12-27: README geology paragraph (no new links).
- [x] 6.3 Render one short English 9:16 proof per topic, with the accuracy audit and QA. Verify QA passes for all
  - 2026-12-27: videos/wizzy-en/proof-{earthquake,volcano,tsunami,sinkhole}; audited inline (not independent); all QA PASS.
- [x] 6.4 Benchmark the heaviest model. Verify at most 2x the baseline
  - 2026-12-27: erupting volcano 0.98x; all others within 1.26x.
- [x] 6.5 Verify all reference frames are unchanged
  - 2026-12-27: 28 same.
- [x] 6.6 Run `npm run typecheck` and `npm test`
  - 2026-12-27: typecheck passes; 2080 tests pass, 8 skipped.

## Workflow follow-up

- After all four kits, consider 16:9 and Tagalog proofs as a separate change.
