# Tasks

## 1. Check the Plan

- [x] 1.1 Compare this plan with earlier kits as built and correct design.md. Verify `openspec validate civil-explainer-kit --strict` passes
  - 2026-12-27: design.md decision 1 corrected and decision 8 added.
- [x] 1.2 Write a sourced fact sheet for one suspension bridge. Verify sheet validation passes and list any gaps for the owner
  - 2026-12-27: Golden Gate, in tests/fixtures/civil-bridge/ and the library example. Sourced: spans, tower heights, sag, deck width, cable diameter, hanger spacing, weight as built. Gaps (illustrative): truss depth, tower leg, anchorage and pier sizes, side cable sag, deck height above water, hanger count, truck.
- [x] 1.3 Add civil materials and pull and push colours to the style bible and `docs/STYLE_GUIDE.md`. Verify samples can be told apart, including under colour-deficiency simulation
  - 2026-12-27: tests/remotion/civil-colours.test.ts.

## 2. Lead Topic: Suspension Bridge

- [x] 2.1 Add beams, columns, slabs, cables, hangers and foundations. Verify connection and size tests
- [x] 2.2 Add the frame calculation. Verify the mid-span case, a truss solved by hand and the unstable-frame error
- [x] 2.3 Add cable shape and tension. Verify halving the sag doubles the horizontal tension
- [x] 2.4 Add force colours, load path, exaggerated bending and construction order. Verify the truck, 20 times and roof-before-walls scenarios
  - 2026-12-27: tests in model-civil.test.ts; moving truck and 20 times bending drawn from tests/fixtures/civil-truss.
- [x] 2.5 Add the ready-made bridge model with close-up views and documentation. Verify catalogue examples validate
- [x] 2.6 **Owner approval 1: stills** in 9:16, overall and close-up. Record the decision here
  - 2026-12-27: owner chose "Approve, continue" (videos/wizzy-en/civil-approvals/bridge/sheet.png).
- [x] 2.7 **Owner approval 2: a 10 to 15 second motion test** following a truck's weight. Record the decision here
  - 2026-12-27: owner chose "Approve, continue" (videos/wizzy-en/civil-approvals/bridge-motion-test.mp4).

## 3. Houses and Buildings

- [x] 3.1 Add walls, openings, roofs, insulation, plumbing, stairs, lifts and facades. Verify layer order for block and timber houses
  - 2026-12-27: lifts are a car on a driven slide; insulation and plaster materials added. tests/remotion/model-building.test.ts.
- [x] 3.2 Add the house model with home wiring. Verify each layer shows and hides on its word
  - 2026-12-27: home circuit inside the front wall; layers hide with peel and show with build.
- [x] 3.3 Add the multi-storey building model. Verify 40 storeys match the sheet height
  - 2026-12-27: office-tower, 40 storeys, 160 m.
- [x] 3.4 Document houses and buildings. Verify examples validate
- [x] 3.5 **Contact sheets** for the owner. Record the decisions here
  - 2026-12-27: owner chose "Approve, continue" (videos/wizzy-en/civil-approvals/houses.png).

## 4. Skyscraper in an Earthquake

- [x] 4.1 Add the sway calculation. Verify against the exact answer for one floor and for growth at the natural rhythm
  - 2026-12-27: remotion/lib/model/sway.ts, Newmark stepping; tests/remotion/model-sway.test.ts.
- [x] 4.2 Add dampers and base isolation. Verify the comparison uses identical inputs
  - 2026-12-27: Den Hartog tuned damper, isolator storey; same ground record with and without.
- [x] 4.3 Add ground motion and log any recording in `assets/LICENSES.csv`. Verify the asset check passes
  - 2026-12-27: ground motion is a computed ramped wave; no recording used, so nothing to log.
- [x] 4.4 Document earthquakes in buildings. Verify examples validate
- [x] 4.5 **Contact sheet** for the owner. Record the decision here
  - 2026-12-27: owner chose "Approve, continue" (videos/wizzy-en/civil-approvals/quake/sheet.png).

## 5. Dam

- [x] 5.1 Add water bodies, gates, spillways and dam types. Verify the embankment layers and that water passes only through openings
  - 2026-12-27: gravity, arch and embankment in damParts.ts; water leaves only by the open gate (spillway) and the turbine outlet. tests/remotion/model-dam.test.ts.
- [x] 5.2 Add pressure, resistance, reservoir level and hydropower. Verify the double-depth case and the gravity-dam error
  - 2026-12-27: dam.ts; published power is compared through the sheet's `published` field.
- [x] 5.3 Document dams. Verify examples validate
- [x] 5.4 **Contact sheet** for the owner. Record the decision here
  - 2026-12-27: owner chose "Approve, continue" (videos/wizzy-en/civil-approvals/dams.png).

## 6. Tunnel Boring Machine

- [x] 6.1 Add the machine parts, rings and layered ground. Verify the order from face to tail
  - 2026-12-27: tbmParts.ts, drawn cut along its length. tests/remotion/model-tbm.test.ts.
- [x] 6.2 Add the advance cycle and soil volume. Verify one ring per cycle and the volume rule
  - 2026-12-27: tbm.ts; sheet formula soilVolume.
- [x] 6.3 Document tunnelling. Verify examples validate
- [x] 6.4 **Contact sheet** for the owner. Record the decision here
  - 2026-12-27: owner chose "Approve, continue" (videos/wizzy-en/civil-approvals/tbm/sheet.png).

## 7. Integration

- [x] 7.1 Update `researcher` and `script-auditor` for structural values and claims, then run `npm run sync-agents`. Verify agent-file tests pass
  - 2026-12-27
- [x] 7.2 Update `README.md`. Verify links work
  - 2026-12-27
- [x] 7.3 Render one short English 9:16 proof per topic, with the accuracy audit and QA. Verify QA passes for all
  - 2026-12-27: videos/wizzy-en/proof-{bridge,house,quake,dam,tbm}, all QA pass; script-audit.md in each (audited inline).
- [x] 7.4 Benchmark the heaviest model. Verify at most 2x the baseline
  - 2026-12-27: shaking tower 1.26x, jet 1.09x, motor 1.11x (limit 2x).
- [x] 7.5 Verify all reference frames are unchanged
  - 2026-12-27: 28 reference frames same.
- [x] 7.6 Run `npm run typecheck` and `npm test`
  - 2026-12-27: typecheck ok; 2028 passed, 8 skipped.

## Workflow follow-up

- Archive this change before starting `geology-explainer-kit`.
