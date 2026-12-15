# Proposal

## Why

When a `geoMap` scene connects distant pins or multi-hemisphere waypoints with a tracking route (such as a transoceanic or round-the-world voyage), `interpolateMapCamera` currently interpolates straight along the shortest chord from `from` to `to`. On a 3D globe, intermediate waypoints and pins on the far hemisphere disappear off the edge of the Earth while the route line vanishes behind the sphere; on Mercator, auto-fit zooms all the way out into a tiny, unreadable overview. Making the camera smoothly follow the active tracking line when pins/routes are far apart keeps the journey, intermediate pins, and moving marker clearly framed throughout the scene.

## What Changes

- **Schema (`src/script/scriptJson.ts`):** Add optional `followRoute?: "auto" | boolean` (default `"auto"`) to `GeoMapSpecSchema` so long-distance routes automatically engage smooth route-following camera animation while still allowing explicit opt-in (`true`) or opt-out (`false`).
- **Arc-Length Route Camera Tracker (`remotion/lib/geoMap.ts`):**
  - Add pure geodesic helpers to measure total spherical route arc-length (`geoRouteArcRad`) and max pin separation (`geoMaxPinSpanRad`), and detect when `"auto"` route-following should activate (e.g., total route arc `> 60°` / `π/3` rad on a globe, multi-hemisphere routes where start and end are close but intermediate waypoints wrap around the globe, or Mercator routes spanning beyond comfortable single-frame zoom).
  - Add `sampleSmoothedRouteCamera(waypoints, routeProgress)` using cumulative spherical arc-length parameterization (`geoDistance` + `geoInterpolate`) with a Gaussian/cubic look-ahead smoothing kernel across waypoint bends so the globe rotates or the map pans at a smooth, constant angular pace without abrupt direction jerks at sharp corners.
  - Synchronize `interpolateMapCamera` with the primary route's `routeProgress` (including `atWord` timing), adding gentle zoom breathing (subtle pull-back during long oceanic legs, smooth zoom-in as the route lands at the destination pin) and preserving the final push-in hold so frames never freeze.
- **Renderer Wiring (`remotion/maps/GeoMap.tsx`):** Evaluate `evaluateGeoMapTimeline` before `interpolateMapCamera` and pass `timeline.routeProgressAt(0)` into `interpolateMapCamera` so camera tracking stays locked to the animated tracking-line head and ship/arrow marker.
- **Tests & Documentation:** Add comprehensive unit tests in `tests/remotion/geoMap.test.ts`, update `docs/SCRIPT_SYNTAX.md` and `.claude/agents/scene-director.md` (plus `npm run sync-agents`).

## Capabilities

### New Capabilities
<!-- None — this extends the existing geo-map camera capability -->

### Modified Capabilities
- `geo-map-camera-and-projection`: Add smooth route-following camera animation for `geoMap` scenes when pins or route waypoints are too far apart to frame comfortably in one view, synchronized with the animated tracking line.

## Impact

- **Existing videos:** Yes — existing `geoMap` scenes with long-distance or multi-hemisphere routes (whose `followRoute` is omitted, defaulting to `"auto"`) will automatically pan/rotate smoothly along the tracking line on re-render instead of clipping intermediate waypoints behind the globe or zooming out excessively. Short local routes (`≤ 60°` arc fitting comfortably in one viewport) and scenes without routes render identically to before.
- **Affected code:** `src/script/scriptJson.ts`, `remotion/lib/geoMap.ts`, `remotion/maps/GeoMap.tsx`, `tests/remotion/geoMap.test.ts`, `docs/SCRIPT_SYNTAX.md`, `.claude/agents/scene-director.md`, and synced copies via `npm run sync-agents`.
- **Constraints:** 100% offline `d3-geo` math, deterministic per-frame evaluation (zero mutable state across frames), CPU-only friendly, zero network calls at render time.
