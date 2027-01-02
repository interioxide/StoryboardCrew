# Tasks

## 1. Check the Plan

- [x] 1.1 Compare this plan with the foundation and mechanical kit as built and correct design.md. Verify `openspec validate electrical-explainer-kit --strict` passes
- [x] 1.2 Write a sourced fact sheet for an electric car motor. Verify sheet validation passes and list any gaps for the owner
  - 2026-12-27: Nissan Leaf 80 kW motor (ORNL). Not published: air gap, turns per coil, magnet count and shape; drawn as illustrative.
- [x] 1.3 Add the electrical colours and materials to the style bible and `docs/STYLE_GUIDE.md`. Verify colour order and contrast tests, including colour-deficiency simulation

## 2. Lead Topic: Electric Car Motor

- [x] 2.1 Add coils, laminated cores, magnets, rotors and housings. Verify simplified windings keep the real count in calculations
- [x] 2.2 Add rotating field, rotor and torque rules. Verify 1,500 rpm at 50 Hz with four poles, slip, and torque reversal
- [x] 2.3 Add field lines. Verify they never cross and join unlike poles
- [x] 2.4 Add ready-made motor and generator models and documentation. Verify catalogue examples validate
- [x] 2.5 **Owner approval 1: stills** in 9:16. Record the decision here
  - 2026-12-27: approved the motor stills, with illustrative air gap, turns, magnet shape and field lines, fewer drawn turns and a plain battery block.
- [x] 2.6 **Owner approval 2: a 10 to 15 second motion test** with driving and braking. Record the decision here
  - 2026-12-27: approved videos/wizzy-en/electrical-approvals/motor-motion-test.mp4.

## 3. Circuits and Home Wiring

- [x] 3.1 Add the circuit calculation. Verify series, parallel, alternating-current and unsolvable cases against hand calculations
- [x] 3.2 Add wires, switches, loads, breakers, earth and current markers. Verify a short trips the breaker and a normal load does not
- [x] 3.3 Add the home circuit model with regions, the explain-only audit rule and documentation. Verify unsourced wire colours fail
- [x] 3.4 **Contact sheet** for the owner. Record the decision here
  - 2026-12-27: approved videos/wizzy-en/electrical-approvals/home-circuit-sheet.png (plain block parts; sizes, trip figures and region source are test placeholders).

## 4. Transformer and Grid

- [x] 4.1 Add the transformer. Verify the 10:1 case and that steady direct current does not pass
- [x] 4.2 Add the grid model with line loss and frequency. Verify the hundredth-loss case and the direction of frequency change
- [x] 4.3 Document both. Verify examples validate
- [x] 4.4 **Contact sheet** for the owner. Record the decision here
  - 2026-12-27: approved videos/wizzy-en/electrical-approvals/grid-sheet.png (placeholder figures, symbol buildings).

## 5. Battery

- [x] 5.1 Add cell forms, layers, ions and electrons. Verify layer order, a constant ion count and that electrons never cross the separator
- [x] 5.2 Add charge level and packs. Verify the 50% and 96-by-2 cases
- [x] 5.3 Document batteries. Verify examples validate
- [x] 5.4 **Contact sheet** for the owner. Record the decision here
  - 2026-12-27: approved videos/wizzy-en/electrical-approvals/battery-sheet.png (placeholder figures, plain charger box).

## 6. Computer Parts

- [x] 6.1 Add components at standard sizes. Verify board outline and hole positions against the source
- [x] 6.2 Add teardown order and data paths. Verify the cooler lifts before the processor
- [x] 6.3 Add the chip zoom and transistor. Verify the scale readout, illustrative note and gate behaviour
- [x] 6.4 Document computers. Verify examples validate
- [x] 6.5 **Contact sheet** for the owner. Record the decision here
  - 2026-12-27: approved videos/wizzy-en/electrical-approvals/computer-sheet.png (plain blocks; case, cooler, card and chip plan illustrative).

## 7. Integration

- [x] 7.1 Update `researcher` and `script-auditor` for electrical values, claims and safety, then run `npm run sync-agents`. Verify agent-file tests pass
- [x] 7.2 Update `README.md`. Verify links work
- [x] 7.3 Render one short English 9:16 proof per topic, with the accuracy audit and QA. Verify QA passes for all
  - 2026-12-27: proof-home-circuit, proof-power-grid, proof-battery, proof-computer and motor-motion (videos/wizzy-en/) pass QA, with short-duration warnings. Accuracy checked by the implementing agent against the pages in each research.md, not by a separate auditor. Sizes and ratings without a source are marked illustrative.
- [x] 7.4 Benchmark the heaviest model. Verify at most 2x the baseline
  - 2026-12-27: electric motor 1.14x the baseline; jet 1.03x, 500-part model 0.96x.
- [x] 7.5 Verify all reference frames are unchanged
  - 2026-12-27: 28 frames same.
- [x] 7.6 Run `npm run typecheck` and `npm test`
  - 2026-12-27: typecheck clean, 1973 passed, 8 skipped.

## Workflow follow-up

- Archive this change before starting `civil-explainer-kit`.
