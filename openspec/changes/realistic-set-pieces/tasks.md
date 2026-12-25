# Tasks

## 1. Baseline

- [x] 1.1 Add a benchmark script and fixture scene with many set pieces; record today's render time in the change folder and verify two runs agree within 10%
- [x] 1.2 Render before-stills of set-piece scenes from three existing scripts for later comparison; verify the files exist outside the repo history

## 2. Sample sheet (owner approval gate)

- [x] 2.1 Add the recipe format and registry with a footprint per object; verify unit tests for determinism and finite geometry
- [x] 2.2 Add the drawing pass (world-scaled tinted textures, vertex shading, rounded edges, ink) used by recipes; verify unit tests for texture scale and shading
- [x] 2.3 Build eight sample objects (chair, table, clay jar, sack, wooden crate, stone house, market stall, lantern) and render a sample sheet in day and night light
- [x] 2.4 Get the owner's approval of the sheet and apply their changes; do not start group 3 until approved

## 3. Drawing rules for all set pieces

- [x] 3.1 Apply the drawing pass to hand-built parts, keeping size, position and colour; verify with tests and by comparing against the before-stills
- [x] 3.2 Check toon and PBR shading modes render; verify with a still of each
- [x] 3.3 Run the benchmark and verify the rise is 25% or less; document the drawing rules in docs/SCRIPT_SYNTAX.md

## 4. Gravity

- [x] 4.1 Write the solver with surface height per shape; verify tests for floating, sunken, sloped roof, stacked, held, hanging, animated and free pieces
- [x] 4.2 Use it in the renderer in place of the tabletop lift and place contact shadows on the support; verify with stills
- [x] 4.3 Add move and instability warnings to validation; verify tests and run validate on the existing scripts, reviewing every reported move
- [x] 4.4 Document gravity and `placement: "free"` in docs/SCRIPT_SYNTAX.md and verify the examples validate

## 5. Object library

- [x] 5.1 Add the `object` field to the script schema with the unknown-name error; verify schema tests
- [x] 5.2 Furniture and household recipes (chair, table, bed, shelf, lamp, pot, book, rug); verify tests and a contact sheet
- [x] 5.3 Buildings and street recipes (house, wall, door, window, stall, stairs, column, lantern post); verify tests and a contact sheet
- [x] 5.4 Food, goods and containers recipes (sack, basket, barrel, jar, crate, pouch, coins, bread); verify tests and a contact sheet
- [x] 5.5 Tools and special items recipes (hammer, shovel, sword, shield, drum, bell, candle stand, scroll); verify tests and a contact sheet
- [x] 5.6 List the library with its options in docs/SCRIPT_SYNTAX.md and README.md; verify every listed name renders

## 6. Agents and integration

- [x] 6.1 Tell scene-director and art-director to use library objects and gravity rules, run `npm run sync-agents`, and verify the generated copies changed
- [x] 6.2 Render one existing video end to end with `npm run video` and `npm run qa`; verify QA passes and objects rest correctly
- [x] 6.3 Run the final benchmark, then `npm run typecheck` and `npm test`
