# Design

## Context

See `proposal.md` for motivation and scope.

Current map rendering lives in three places:
- `src/script/scriptJson.ts` (`GeoMapSpecSchema`) and `src/script/checks.ts` (country name validation via `unknownHighlightCountries`).
- `remotion/lib/geoMap.ts` (browser- and Node-pure math: Mercator scaling, `resolveMapDestination`, `interpolateMapCamera`, `evaluateGeoMapTimeline`, `sampleGreatCircleRoute`, `buildProjectedRoute`, `layoutPinLabels`).
- `remotion/maps/GeoMap.tsx` (2D SVG renderer using `d3-geo` + `world-atlas/countries-50m.json`).

Architectural constraints from `AGENTS.md`:
- All timing decisions belong in `src/render/plan.ts`, never inside Remotion components.
- `remotion/` may only `import type` from `src/`; shared pure math belongs in `remotion/lib/`.
- Every frame must be deterministic from the frame number alone (no `Math.random()` or mutable state across frames).
- 100% offline, free, CPU-only (no external tile servers, paid APIs, or GPU-only dependencies).

## Goals / Non-Goals

**Goals:**
- Support multi-color country `factions` (with simultaneous or sequential spread), custom `territories` polygons, and multiple multi-waypoint `routes` with moving SVG icons (`arrow`, `ship`, `plane`, `army`, `train`, `dot`).
- Resolve all optional `atWord` triggers into exact scene-local frame numbers in `src/render/plan.ts` so `GeoMap.tsx` stays purely frame-driven.
- Schedule subtle, rate-safe offline map SFX cues in `src/render/plan.ts` using deterministic `lavfi` recipes in `src/render/sfx.ts`.
- Preserve 100% visual backward compatibility for existing `script.json` files.

**Non-Goals (deferred to v2):**
- 3D globe (`geoOrthographic` / Three.js sphere) and tilted 2.5D perspective camera flyovers.
- `continuesShot` camera carry-over across consecutive `geoMap` scenes.
- Sub-national administrative boundaries (states/provinces) and physical terrain/river/elevation tiles.
- Cartographic widgets (legend, scale bar, year ticker, flag badges) and host picture-in-picture overlay.

## Decisions

### 1. Keep `GeoMapSpec` backward-compatible with additive optional fields
- **Choice:** Add `factions`, `territories`, `routes`, `sfx` (boolean, default `true`), and optional `atWord` on pins, zones, routes, factions, and territories to `GeoMapSpecSchema`. Keep `highlightCountries` and singular `route` intact.
- **Normalization:** In `remotion/lib/geoMap.ts`, provide pure helpers `normalizeGeoRoutes(spec)` (merges legacy `spec.route` into the `routes` list) and `resolveCountryHighlight(featureName, featureId, spec)` (checks `factions` first, then falls back to `highlightCountries` with theme highlight color).
- **Alternative considered:** Replacing `highlightCountries` and `route` with breaking schemas. Rejected because it would break existing scripts and tests.

### 2. Resolve `atWord` into a `PlannedGeoMapTiming` object in `src/render/plan.ts`
- **Choice:** Add an optional `geoMapTiming?: PlannedGeoMapTiming` field on `ScenePlan` (`src/render/types.ts`) containing resolved scene-local start frames for each pin, zone, route, faction, and territory (computed via existing `wordFrame(a.words, item.atWord, durationFrames)`). When an item omits `atWord`, `plan.ts` stores `null` so `evaluateGeoMapTimeline` uses its existing percentage-based default.
- **Rationale:** Keeps all word-to-frame timing in `src/render/plan.ts` (matching `onScreen` and `revealFrames`), avoids passing raw word arrays into `GeoMap.tsx`, and lets `buildPlan` emit SFX at the exact same resolved frames the renderer draws.
- **Alternative considered:** Computing `atWord` inside `GeoMap.tsx` from `scene.words`. Rejected because it violates the `plan.ts` timing boundary and would cause SFX and visuals to drift.

### 3. Multi-waypoint route sampling & camera auto-fit
- **Choice:** Extend `remotion/lib/geoMap.ts` with `sampleMultiWaypointRoute(waypoints, stepsPerSegment)` which chains `d3.geoInterpolate` great-circle segments between consecutive `[lon, lat]` pairs (deduplicating shared vertices). Reuse `buildProjectedRoute` so antimeridian splitting, tangent angle, and midpoint calculation work identically for 2-point and N-point routes.
- **Auto-fit:** Update `resolveMapDestination` to include all `routes` waypoints and midpoints (plus `territories` vertices when no pins/routes are set) in `fitPoints` so multi-route scenes stay framed cleanly on both `9:16` and `16:9`.

### 4. Inline SVG travel markers for routes
- **Choice:** Render `arrow`, `ship`, `plane`, `army`, `train`, and `dot` as crisp, bold-ink SVG `<g>` glyphs in `GeoMap.tsx` (matching the existing pin aesthetic), rotated along `routeGeom.headAngleDeg` (with upright flip handling for `ship`, `army`, and `train` when heading west so they don't render upside-down).
- **Rationale:** Zero external assets or licensing overhead, instant CPU rendering, crisp at any resolution.

### 5. Custom territory polygons via `d3.geoPath` GeoJSON `Polygon`
- **Choice:** Convert each `territory.points` (`[lon, lat][]`, >= 3 vertices, auto-closed if last != first) into a GeoJSON `Feature<Polygon>` and project it through the existing `pathGen`.
- **Winding note:** `d3-geo` uses spherical clockwise exterior rings; add a pure helper `normalizeGeoPolygonRing(points)` in `remotion/lib/geoMap.ts` using `d3.geoArea` so any polygon whose spherical area exceeds `2π` (half the globe, caused by counter-clockwise winding) is automatically reversed before projection.
- **Alternative considered:** Requiring authors to specify exact RFC 7946 / d3 winding order. Rejected because AI scene-directors frequently author polygons in either winding direction and an inverted polygon would fill the entire world ocean.

### 6. Deterministic offline map SFX in `src/render/plan.ts` & `src/render/sfx.ts`
- **Choice:** Reuse existing `glide_whoosh` (fly-in when `spec.from` is set), `pop` (each pin pop, capped at 4 pops per scene to prevent audio clutter), `quill_scratch` (route draw start, 1 per scene or staggered), and `message_ping` (zone reveal, 1 per scene) — or add a dedicated `map_ping` / `map_draw` `lavfi` recipe if gentler timbre is needed. Respect `geoMap.sfx === false` to opt out.
- **Rationale:** Keeps audio 100% offline, deterministic, and within phone-speaker highpass (`>= 90 Hz`) standards in `src/render/sfx.ts`.

## Risks / Trade-offs

- **[Polygon winding inversion]** Authoring `[lon, lat]` rings in counter-clockwise order makes `d3-geo` fill the complement of the globe → **Mitigation:** `normalizeGeoPolygonRing` checks `geoArea` and flips rings with area `> 2π`, covered by a unit test.
- **[Visual clutter with multiple routes + labels]** Up to 6 routes with midpoint pills could overlap each other or pins → **Mitigation:** Cap `routes` at 6, apply viewport clamping on route labels, and document concise label discipline in `.claude/agents/scene-director.md`.
- **[SFX density on busy map scenes]** Emitting a sound for every pin, route, zone, and faction in a 4-second scene could sound noisy → **Mitigation:** Coalesce/cap automatic map SFX cues (min 6-frame spacing per category, max 4 pin pops per scene) and provide `sfx: false` override.
- **[Backward compatibility of audio]** Existing videos re-rendered after this change will get automatic map SFX → **Mitigation:** Keep map SFX subtle and explicitly document `sfx: false` if a silent map is desired.
