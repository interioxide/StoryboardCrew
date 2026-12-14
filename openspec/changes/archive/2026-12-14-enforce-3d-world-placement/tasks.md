# Tasks

## 1. Shared Spatial-Domain & World-Zone Module

- [x] 1.1 Create `remotion/lib/worldPlacement.ts` exporting shared `WATER_LAYOUT_METRICS`, `ROOM_WALL_BOUNDS`, `ROAD_Z_BOUNDS`, `PlacementDomain`, object-domain classifiers (`propDomain`, `dressingDomain`, `animalDomain`), `worldZonesFor(scene3d)`, `deckHeightAt(zones, x, z)`, and `validateWorldPlacement(scene3d, characters, modelCatalog?)`; verify with unit tests in `tests/remotion/world-placement.test.ts` covering water zones, shorelines, ship decks, and all habitat domains.
- [x] 1.2 Refactor `remotion/three/Environments.tsx` to import `WATER_LAYOUT_METRICS` from `remotion/lib/worldPlacement.ts` so shoreline Z coordinates and water `baseY` values have one single source of truth; verify with `npm run typecheck`.

## 2. Schema Override & Blocking Validation Gate

- [x] 2.1 Add optional `placement: z.enum(["logical", "free"]).optional()` to `Scene3dSchema`, `Prop3dSchema`, `DressingItemSchema`, and `AnimalSpecSchema` in `src/script/scriptJson.ts`, and optional `domain` metadata to `assets/models/catalog.json` / `src/assets/modelCatalog.ts`; verify with `npm run typecheck` and schema parsing tests.
- [x] 2.2 Wire `validateWorldPlacement` into `checkScriptJson` (blocking errors for physically impossible placements such as ships without water/on land, land vehicles/buildings/unsupported characters in water, underwater/space/airborne habitat mismatches, and floating wall-mounted dressing) and `sceneWarnings` (advisory warnings for indoor furniture outdoors) in `src/script/checks.ts`, replacing the legacy incomplete watercraft check; verify with unit tests in `tests/script/checks.test.ts` covering blocking errors, ship-deck exceptions, and `placement: "free"` overrides.

## 3. Deterministic Render-Time Grounding

- [x] 3.1 Update `remotion/three/Scene3D.tsx`, `remotion/lib/stageCast.ts`, and `remotion/three/Props3D.tsx` to deterministically snap watercraft props with default `y` to `zones.waterY`, elevate characters and deck props within a ship/boat/island footprint to `deckHeightAt`, and keep indoor wall-mounted dressing flush with room wall bounds; verify with unit tests in `tests/remotion/world-placement.test.ts` and `npm run typecheck`.

## 4. AI Role Instructions & Documentation

- [x] 4.1 Add the real-world placement cheat sheet (shoreline Z-bounds, deck boarding, `placement: "free"` override) to `.claude/agents/scene-director.md` and the physical habitat grounding check to `.claude/agents/scene-reviewer.md`, then run `npm run sync-agents`; verify with `npx vitest run tests/agents/agent-files.test.ts`.
- [x] 4.2 Document `placement: "free"` and real-world habitat placement rules in `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, and `README.md`; verify links and field names match `src/script/scriptJson.ts`.

## 5. Final Verification

- [x] 5.1 Run `npm run typecheck` and `npm test` and confirm all test suites (including `tests/agents/agent-files.test.ts` and `tests/script/checks.test.ts`) pass with zero errors.
