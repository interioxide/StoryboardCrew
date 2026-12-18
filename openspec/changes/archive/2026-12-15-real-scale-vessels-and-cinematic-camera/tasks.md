# Tasks

## 1. Real-Life Vehicle & Vessel Scale Registry

- [x] 1.1 Create pure-TS `remotion/lib/vehicleScale.ts` defining canonical real-life dimensions (`length`, `width`, `height`, `deckY`, `deckLength`, `deckWidth`, `boundingRadius`, `monumental`) anchored to `1u ≈ 1m` for `wooden-skiff`, `fishing-boat`, `ship` (historic & modern), `warship`, `motorcycle`, `car`, `jeepney`, `tank`, `bus`, `train`, `helicopter`, `fighter-jet`, and `airplane`, plus helper `getVehicleScale(type, era)` and `isMonumentalProp(prop, era)`. Verify with unit tests in `tests/remotion/vehicle-scale.test.ts` confirming human-relative proportions and pure-TS importability.

## 2. Real-Scale Playable Curved Watercraft & Vehicles

- [x] 2.1 Upgrade `remotion/three/Watercraft3D.tsx` and `remotion/lib/geo/hull.ts` so historic `ship` (carrack/galleon `16.5 × 5.2 × 3.8u` hull + tall rigged masts), modern cargo `ship` (`20 × 5.6u`), `warship` (`22 × 4.6u`), `fishing-boat` (`6.8 × 2.1u`), and `wooden-skiff` (`3.8 × 1.25u`) render at real-life scale from `vehicleScale.ts` with wide playable curved waist decks, human-scale (~`0.95u`) gunwales, forecastle/sterncastle, shrouds, and clear central character staging space. Verify with `npx vitest run tests/remotion/hull.test.ts`.
- [x] 2.2 Upgrade `remotion/three/ExtraProps3D.tsx` and `remotion/three/Vehicles3D.tsx` so `car`, `motorcycle`, `jeepney`, `tank`, `bus`, `train`, `helicopter`, `fighter-jet`, and `airplane` render at their real-life scale from `vehicleScale.ts` while remaining grounded cleanly at `y = 0` (land vehicles) or airborne altitude (aircraft). Verify with `npx vitest run tests/remotion/vehicles.test.ts`.

## 3. Synced Placement, Boarding & Box-Platform Validator Guardrail

- [x] 3.1 Update `remotion/lib/worldPlacement.ts` and `remotion/lib/obstacles3d.ts` to derive `DECK_SPECS`, boarding gangplank/ladder footprints, and vehicle collision boxes from `vehicleScale.ts` so characters and deck props ground accurately onto real-scale ship/boat decks and ramps. Verify with `npx vitest run tests/remotion/world-placement.test.ts tests/remotion/obstacles3d.test.ts`.
- [x] 3.2 Add a validator warning in `src/script/checks.ts` flagging `setPieces` whose name denotes a boat/ship hull or deck (`hull`, `deck`, `boat`, `ship`, `canoe`, `skiff`, `raft`, `carrack`, `galleon`) and whose structural parts contain only `box`/`rounded-box` primitives without a `"boat-hull"` shape, directing authors to use a real-scale watercraft prop or `"boat-hull"`. Add unit tests in `tests/script/checks.test.ts` and verify with `npx vitest run tests/script/checks.test.ts`.

## 4. Scale-Aware Cinematic 3D Camera & Scene Frustum

- [x] 4.1 Extend `src/script/scriptJson.ts` to add `"ESTAB"` to `Scene3dSpec.shot` / `shots[].shot` and optional `frameScale?: "auto" | "vessel" | "characters"` on `Scene3dSpec` and per-shot `shots[]`. Verify schema parsing in `tests/remotion/camera.test.ts`.
- [x] 4.2 Implement monumental-prop detection (`findHeroMonumentalProp`), bounding-sphere portrait/landscape viewport distance solving, cinematic three-quarter/low-angle hero framing for `ESTAB` / `vessel` / `auto` establishing shots, and a deterministic hull-clearance guard for on-board character `CU`/`MS`/`followTarget` shots in `remotion/lib/camera3d.ts` and `remotion/lib/sceneCamera.ts`. Add unit tests in `tests/remotion/camera.test.ts` covering both `9:16` and `16:9` framing, monumental establishing pull-backs, and on-board character clearance, and verify with `npx vitest run tests/remotion/camera.test.ts`.
- [x] 4.3 Update `remotion/three/Scene3D.tsx` to dynamically expand `camera.far`, horizon `fog.far`, and directional light shadow frustum bounds when a scene contains a monumental vessel or aircraft (`maxRadius >= 5u`) so tall masts, bows, and wings never clip shadows or wash out in fog. Verify with `npm run typecheck`.

## 5. Agent Roles, Documentation & Full Verification

- [x] 5.1 Update `.claude/agents/scene-director.md`, `.claude/agents/visual-auditor.md`, `docs/ARCHITECTURE.md`, `docs/SCRIPT_SYNTAX.md`, and `README.md` to document real-life vehicle/vessel scale, `"ESTAB"` shot + `frameScale`, and the rule against building square `box`/`rounded-box` boat/ship platforms; run `npm run sync-agents` and verify `npx vitest run tests/agents/`.
- [x] 5.2 Run full `npm run typecheck && npm test` and confirm all test suites pass with zero errors.
