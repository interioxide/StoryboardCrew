# Tasks

## 1. Schema & Validation (`src/script/`)

- [x] 1.1 Extend `GeoMapSpecSchema` in `src/script/scriptJson.ts` with optional `factions` (`countries`, `color`, `label?`, `atWord?`, `spread?`), `territories` (`points`, `color`, `borderColor?`, `label?`, `atWord?`), `routes` (up to 6 items with `waypoints`, `color?`, `label?`, `atWord?`, `marker?`), `sfx` (default `true`), and optional `atWord` on `pins` and `zones`, keeping legacy `highlightCountries` and `route` intact; verify with schema parsing unit tests in `tests/remotion/geomap.test.ts`.
- [x] 1.2 Update `src/script/checks.ts` to validate faction country names via `unknownHighlightCountries`, reject degenerate territory polygons (`< 3` vertices or out-of-range lat/lon), and validate route waypoint counts; verify with validation tests in `tests/remotion/geomap.test.ts`.

## 2. Map Math, Multi-Waypoint Routes & Polygons (`remotion/lib/geoMap.ts`)

- [x] 2.1 Add `normalizeGeoRoutes`, `sampleMultiWaypointRoute`, `resolveCountryHighlight` (factions + sequential spread progress + `highlightCountries` fallback), and `normalizeGeoPolygonRing` (using `d3.geoArea` to auto-fix inverted winding) in `remotion/lib/geoMap.ts`; verify with unit tests in `tests/remotion/geomap.test.ts` covering multi-waypoint antimeridian splitting, sequential spread ordering, and clockwise/CCW polygon normalization.
- [x] 2.2 Update `resolveMapDestination` in `remotion/lib/geoMap.ts` to auto-fit all `routes` waypoints/midpoints and `territories` vertices, and extend `evaluateGeoMapTimeline` to accept optional resolved per-item start frames (`PlannedGeoMapTiming`) while falling back to the existing percentage timeline when omitted; verify with unit tests in `tests/remotion/geomap.test.ts`.

## 3. Plan Timing & Offline Map SFX (`src/render/`)

- [x] 3.1 Add `PlannedGeoMapTiming` to `src/render/types.ts` and resolve `atWord` fields for `pins`, `zones`, `routes`, `factions`, and `territories` into scene-local frames via `wordFrame` in `src/render/plan.ts`; verify with unit tests asserting exact frame resolution and `null` fallback when `atWord` is omitted.
- [x] 3.2 Emit automatic, coalesced offline map SFX cues in `src/render/plan.ts` (fly-in glide when `from` is set, pin pops capped at 4, route draw start, zone ping) using deterministic `lavfi` recipes from `src/render/sfx.ts`, respecting `geoMap.sfx === false`; verify with unit tests checking generated `plan.sfx` frames and opt-out behavior.

## 4. Renderer (`remotion/maps/GeoMap.tsx` & `remotion/Short.tsx`)

- [x] 4.1 Wire `scene.geoMapTiming` from `remotion/Short.tsx` into `GeoMap.tsx` and render multi-color `factions` (with sequential spread glow/fill) and custom `territories` polygons (with centroid labels and animated reveal); verify with `npm run typecheck` and unit/render checks.
- [x] 4.2 Render all normalized `routes` in `remotion/maps/GeoMap.tsx` with per-route colors, midpoint label pills, and tangent-aligned SVG travel `marker` icons (`arrow`, `ship`, `plane`, `army`, `train`, `dot`, upright-flipped when heading west) plus word-synced pin/zone reveals; verify legacy singular `route` renders identically and `npm test -- tests/remotion/geomap.test.ts` passes.

## 5. Agent Instructions, Docs & Final Verification

- [x] 5.1 Document the new `geoMap` fields (`factions`, `territories`, `routes`, `marker`, `atWord`, `sfx`) in `.claude/agents/scene-director.md`, run `npm run sync-agents`, and update `README.md`, `docs/ARCHITECTURE.md`, and `docs/SCRIPT_SYNTAX.md`; verify `npm test -- tests/agents/agent-files.test.ts` passes.
- [x] 5.2 Run `npm run typecheck` and `npm test` and confirm all checks pass with zero regressions.
