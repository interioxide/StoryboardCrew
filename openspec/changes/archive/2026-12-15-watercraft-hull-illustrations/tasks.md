# Tasks

## 1. Pure-TS 3D Hull Lofting Engine (`remotion/lib/geo/hull.ts`)

- [x] 1.1 Create `remotion/lib/geo/hull.ts` with `HULL_STYLES` (`"skiff" | "dugout" | "sampan" | "galleon" | "junk" | "cargo" | "warship"`), multi-station longitudinal lofter (`buildBoatHullGeometry` / cached `getBoatHullGeometry`), hollow cockpit shell vs. recessed deck cap topology, plank-aligned UVs, creased gunwale normals, and pure query helpers (`sampleHullBeam`, `sampleHullSheer`, `hullDeckY`), and verify `npm run typecheck` passes on the new module.
- [x] 1.2 Create `tests/remotion/hull.test.ts` verifying every `HullStyle` preset produces finite non-NaN positions/normals/UVs, grounded keel at `y = 0`, bounded `[length, height, beam]` envelope, outward-facing normals, hollow cockpit cavity for open boats (`skiff`, `dugout`, `sampan`), deck alignment with `DECK_SPECS` (`ship`, `warship`, `fishing-boat`, `wooden-skiff`), and deterministic cache reuse; verify `npx vitest run tests/remotion/hull.test.ts` passes.

## 2. Schema & Parametric `boat-hull` Set-Piece Integration

- [x] 2.1 Add `"boat-hull"` to `SET_PIECE_SHAPES`, export `HULL_STYLES`, add optional `hullStyle` and `hollow` fields to `SetPiecePartSchema`, and add optional `boarding` (`"gangplank" | "ladder" | "none"`) and `boardingSide` (`"starboard" | "port"`) to `Prop3dSchema` in `src/script/scriptJson.ts`; verify with schema parsing tests in `tests/remotion/hull.test.ts` and `npm run typecheck`.
- [x] 2.2 Wire `shape: "boat-hull"` in `remotion/three/SetPieces.tsx` using `getBoatHullGeometry` (grounded with keel at `y = 0`, respecting `hullStyle`, `hollow`, `material`, and `color`/`inkOutline`) and verify `npm run typecheck` passes.

## 3. Upgraded Procedural Watercraft Props (`remotion/three/Watercraft3D.tsx`)

- [x] 3.1 Create `remotion/three/Watercraft3D.tsx` implementing realistic sculpted 3D `wooden-skiff` (hollow double-ended curved hull, gunwale trim, interior floor ribs, thwarts, oarlocks, sculpted blade oars) and `fishing-boat` (hollow upturned-prow sampan hull, gunwale trim, ribbed bamboo canopy, mast/yardarm, rudder/tiller), and verify `npm run typecheck` passes.
- [x] 3.2 Implement lofted historic `ship` (3D tapered galleon/carrack hull with beakhead bow, tumblehome, curved rubbing wales & gunports seated via `sampleHullBeam`, recessed walkable waist deck, sculpted sterncastle, sails & rigging), modern `ship` (flared raked bow, bulbous keel foot, recessed deck coaming, containers, crane, bridge, smokestack), and `warship` (flared clipper bow, sheer rise, naval superstructure, radar mast, forward turret) in `remotion/three/Watercraft3D.tsx`, and verify `npm run typecheck` passes.
- [x] 3.3 Wire `Watercraft3D` into `remotion/three/Props3D.tsx` for `ship`, `fishing-boat`, `wooden-skiff`, and `warship`, remove the superseded inline hull builders and JSX blocks from `Props3D.tsx` and `ExtraProps3D.tsx`, confirm `PROP_FOOTPRINT` (`remotion/lib/obstacles3d.ts`) matches the new hulls, and verify `npx vitest run tests/remotion/` passes.

## 4. Character Onboarding, Sloped Gangplanks & Cockpit Grounding

- [x] 4.1 Extend `DeckSupport` and `deckSupportAt` in `remotion/lib/worldPlacement.ts` with sloped ramp interpolation (`slopeAxis`, `deckYStart`, `deckYEnd`), auto-register sloped gangplanks for `ship`/`warship` props with `boarding: "gangplank"` and `/gangplank|boarding/i` setPieces, auto-register `"boat-hull"` setPieces (including beam `< 1.5u`) at their recessed cockpit `hullDeckY`, and update `DECK_SPECS` for hollow small boats (`wooden-skiff: 0.16`, `fishing-boat: 0.18`); add unit tests in `tests/remotion/worldPlacement.test.ts` verifying smooth sloped elevation and cockpit grounding and run `npx vitest run tests/remotion/worldPlacement.test.ts`.
- [x] 4.2 Render planked boarding gangplanks (with cross-cleats, stanchions, twin rope handrails, and waist bulwark entry gap) and curved-hull rope boarding ladders in `remotion/three/Watercraft3D.tsx` for `boarding: "gangplank" | "ladder"`, and verify `npm run typecheck` passes.

## 5. Agent Roles & Documentation

- [x] 5.1 Update `.claude/agents/art-director.md` and `.claude/agents/scene-director.md` to document `shape: "boat-hull"` with `hullStyle` presets, `boarding: "gangplank" | "ladder"`, and the upgraded watercraft props, run `npm run sync-agents`, and verify `npx vitest run tests/agents/agent-files.test.ts` passes.
- [x] 5.2 Update `docs/ARCHITECTURE.md` (add `remotion/lib/geo/hull.ts` and `remotion/three/Watercraft3D.tsx` to the "Where to change things" table), `docs/SCRIPT_SYNTAX.md` (document `boat-hull`, `hullStyle`, `hollow`, `boarding`, `boardingSide`), and `README.md` if affected; verify `npx vitest run tests/agents/` passes.

## 6. Final Verification

- [x] 6.1 Run `npm run typecheck` and `npm test` and confirm zero errors or regressions across the full test suite.
- [x] 6.2 Visually verify upgraded boat/ship silhouettes, hollow-cockpit character occlusion, and gangplank boarding via `npm run check-scenes -- <existing-watercraft-script.json> --sheet`.
