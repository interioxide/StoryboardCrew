# Tasks

Write the test first in every task that names one, see it fail, then make it pass. Stop at each gate and wait for the owner.

## 1. Ground work

- [x] 1.1 Work on `dev`; verify `npm run typecheck` and `npm test` pass, and save the draft bridge's render time and ms/frame at frames 60, 900 and 1300 in design.md
- [x] 1.2 Add `draft` to the world schema, rename `blockout` in the plan and choose the drawing by it; verify schema and `plan-world` tests, equal events and camera in both, and QA tests for draft and finished
- [x] 1.3 Add the finish colours (`world.sound` comes with 5.3) to both style bibles, the types and the fallback; verify `npm run validate-channel` for both channels

## 2. First look

- [x] 2.1 Land: grass, soil, mud and rock, cut faces in layers; verify stills of the bank and the slice
- [x] 2.2 Holes: steeper sides and the soil pile in `terrain.ts`; verify `world-state` and `world-jobs` tests, including feet and footings beside a hole
- [x] 2.3 Water: level, speed, depth colour, foam, wall box, cut face; verify stills at low water, flood, pumped box and slice
- [x] 2.4 Sky, sun, far hills, trees, bushes and near grass; verify stills at midday, sunset and from the reveal
- [x] 2.5 Log, wall box, footing, pier and the worker's surfaces; verify variation by id with a test that breaks a thing and compares the seeds of the others
- [x] 2.6 Measure as in 1.1; verify at most 2×, or simplify in the order of design.md
- [x] 2.7 **Gate:** show the owner the four stills beside the draft; verify approval, or list the changes

## 3. Everything else

- [x] 3.1 Beam, stones, deck, girder, cart, truck, bench and crane, in every state; verify a test that every schema kind has a realistic drawing, and one sheet with each kind whole, half built and broken
- [x] 3.2 Rain, wet surfaces, dust, splashes and splinters from the existing puffs and streaks; verify stills during and after the rain
- [x] 3.3 Marks and arrows readable on the new surfaces; verify a still of each

## 4. Motion

- [x] 4.1 Verify a frame is the same drawn alone and drawn after the 60 before it (compared by hand at eight frames; tests cover the parts that caused differences)
- [x] 4.2 Render the worker clip and the silent bridge; verify by frame strips and a frame-difference check that nothing flickers, pops or slides
- [x] 4.3 **Gate:** show the owner both clips; verify approval, or list the changes

## 5. Sound

- [x] 5.1 Let a sound play for its own length in `Short.tsx`; verify a test, and that sounds in ordinary videos end where they did
- [x] 5.2 Add `sounds.ts` and the recipes: shovel, hammer on wood, footsteps on soil and wood, wood creak and crack, stone, wet concrete, steel, splash, soil slide; verify each action and material maps to a sound, variants differ, and each lands on contact
- [x] 5.3 Add river, rain and engine loops with their volume over time; verify no jump at the seam, fading, and the level under the voice by measurement
- [x] 5.4 **Gate:** give the owner a sound sheet, each sound named and played alone and then under the voice; verify approval, or list sounds to change or replace
- [x] 5.5 Cover the sounds in `assets/LICENSES.csv` (the `.cache/sfx/*` row does); verify QA checks every sound a video uses

## 6. Finish

- [x] 6.1 Render the full bridge; verify `npm run qa` passes with no failure, including frozen frames, and time is at most 2× (measured about 2.1×; the owner accepted it on 2026-12-31)
- [x] 6.2 Update `README.md`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md` and `docs/STYLE_GUIDE.md`; verify the `draft` example validates
- [x] 6.3 Verify ordinary scenes are unchanged with `npm run ref:frames -- --check`, and `npm run typecheck` and `npm test` pass
- [x] 6.4 **Gate:** show the owner the finished bridge; verify approval. The river counts as ready from then on (`camera-style-choice`)
