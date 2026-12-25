# Tasks

## 1. Schema & Geodesic Route-Following Math (`src/script/scriptJson.ts`, `remotion/lib/geoMap.ts`)

- [x] 1.1 Add optional `followRoute: z.union([z.literal("auto"), z.boolean()]).optional()` to `GeoMapSpecSchema` in `src/script/scriptJson.ts` and verify `npm run typecheck` passes.
- [x] 1.2 Implement `geoRouteArcRad`, `shouldFollowRoute`, and antimeridian-safe 3D unit-vector `sampleSmoothedRouteGeo` in `remotion/lib/geoMap.ts`, and update `interpolateMapCamera` (accepting optional `routeProgress?: number`) and `resolveMapDestination` (preserving readable zoom on Mercator when route-following is active) with smooth zoom breathing and pre-route drift; verify `npm run typecheck` passes.
- [x] 1.3 Add unit tests in `tests/remotion/geoMap.test.ts` covering: (a) auto-activation for distant/multi-hemisphere routes (`> 60°` arc and wrap-around routes like Malacca → Europe → Asia), (b) smooth non-jerky angular step deltas across sharp waypoint bends and antimeridian (`±180°`) crossings, (c) exact start/end convergence and `continuesShot` compatibility, and (d) opt-out (`followRoute: false`) and short local routes preserving direct `from → to` behavior; verify `npx vitest run tests/remotion/geoMap.test.ts` passes.

## 2. Renderer Synchronization (`remotion/maps/GeoMap.tsx`)

- [x] 2.1 Update `remotion/maps/GeoMap.tsx` to evaluate `evaluateGeoMapTimeline` before `interpolateMapCamera` and pass `timeline.routeProgressAt(0)` into `interpolateMapCamera` so globe rotation and Mercator panning track the animated route head frame-for-frame; verify `npm run typecheck` passes.

## 3. Agent Guidance & Documentation

- [x] 3.1 Document `followRoute` (`"auto" | true | false`) in `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md` (if needed), and `.claude/agents/scene-director.md`, run `npm run sync-agents`, and verify `npx vitest run tests/agents/agent-files.test.ts` passes.

## 4. Final Verification

- [x] 4.1 Run `npm run typecheck` and `npm test` and confirm zero errors or regressions across the full test suite.
- [x] 4.2 Visually verify smooth globe rotation along a multi-hemisphere route by inspecting rendered frames across start/middle/end of a long-distance `geoMap` scene.
