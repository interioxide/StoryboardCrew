# Tasks

## 1. Check the Plan

- [x] 1.1 Compare this plan with the foundation as built and correct design.md. Verify `openspec validate mechanical-explainer-kit --strict` passes
- [x] 1.2 Write sourced fact sheets for the gearbox and differential. Verify sheet validation passes and list any gaps for the owner

## 2. Lead Topic: Gearbox and Differential

- [x] 2.1 Add spur, helical, ring and bevel gears. Verify meshing tests over a full turn and the mismatched-teeth error
- [x] 2.2 Add gear, planetary, differential, clutch and collar rules. Verify ratio tests, including 20:40, a held ring and the corner case
- [x] 2.3 Add timed gear selection and the load-path highlight. Verify speeds change without a jump in angle, and two selections fail
- [x] 2.4 Add the ready-made gearbox and differential models and document them. Verify catalogue examples validate
- [x] 2.5 **Owner approval 1: stills** of the gearbox and differential in 9:16. Record the decision here
  - 2026-12-26: approved stills of both, with the typical tooth sizes, angles and widths. No reverse gear.
- [x] 2.6 **Owner approval 2: a 10 to 15 second motion test** with a gear change and a corner. Record the decision here
  - 2026-12-26: approved the 13.5 s motion test (1st to 2nd gear; straight into a corner).

## 3. Hydraulic Brakes

- [x] 3.1 Add pistons, lines, booster, caliper, pads and disc with pressure and volume rules. Verify the 4:1 force and travel tests
- [x] 3.2 Add the disc brake model and its documentation. Verify pads touch only while pressed
- [x] 3.3 **Contact sheet** for the owner. Record the decision here
  - 2026-12-26: approved the brake contact sheet, with the forum-listed Civic sizes, the illustrative drawing sizes and the screen-paced slowing.

## 4. Car Engines

- [x] 4.1 Add cylinder count, layout and firing order. Verify 1-3-4-2 timing, V engines and the impossible-order error
- [x] 4.2 Add double overhead cams, four valves, water jackets, flywheel and oil pan. Verify valve and piston contact checks for every cylinder
- [x] 4.3 Add diesel. Verify no spark, air-only intake and injection timing
- [x] 4.4 Document car engines. Verify examples validate and single-cylinder frames are unchanged
- [x] 4.5 **Contact sheet** for the owner. Record the decision here
  - 2026-12-26: approved both car engine contact sheets, with typical rod length and timing, illustrative valve sizes and injection timing, and no timing chain drawn.

## 5. Jet Engine and Turbines

- [x] 5.1 Add blade rows, ducts, nacelle, combustor and tower. Verify stage counts match the sheet and blades curve correctly
- [x] 5.2 Add separate shafts and stage-by-stage flow. Verify shaft speeds and the marker split for a bypass ratio of 10
- [x] 5.3 Add wind power and its limit. Verify the 59.3% error
- [x] 5.4 Add turbofan, wind turbine and steam turbine models and documentation. Verify examples validate
- [x] 5.5 **Contact sheets** for the owner. Record the decisions here
  - 2026-12-26: approved the turbofan, wind and steam contact sheets, with 24 fan blades (the source also says 22), illustrative steam stage counts and rotor/generator speeds, and a faint nozzle highlight.

## 6. Integration

- [x] 6.1 Update `researcher` (which values each topic needs) and `script-auditor` (mechanical claims), then run `npm run sync-agents`. Verify agent-file tests pass
- [x] 6.2 Update `README.md` with the new topics. Verify links work
- [x] 6.3 Render one short English 9:16 proof per topic, with the accuracy audit and QA. Verify QA passes for all
  - 2026-12-27: six proofs (videos/wizzy-en/proof-*) pass QA. Accuracy audit done by the implementing agent against the fact sheets and sampled frames, not by a separate auditor.
- [x] 6.4 Benchmark the heaviest model. Verify at most 2x the baseline
- [x] 6.5 Verify all reference frames are unchanged
- [x] 6.6 Run `npm run typecheck` and `npm test`

## Workflow follow-up

- Archive this change before starting `electrical-explainer-kit`.
