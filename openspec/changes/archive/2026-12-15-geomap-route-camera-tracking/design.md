# Design

## Context

See `proposal.md` for motivation and scope. Currently in `remotion/lib/geoMap.ts`:
- `interpolateMapCamera(spec, progress, staticMode, viewport, joinFrom)` interpolates linearly/cubically between `effectiveFrom` and `toBase` via a single `geoInterpolate(from, to)(t)` call.
- `resolveMapDestination` auto-fits zoom to contain all pins/waypoints on Mercator, which shrinks long transcontinental routes into tiny world strips; on `projection: "globe"`, `from` and `to` can be geographically close while intermediate waypoints wrap around the opposite hemisphere, leaving them hidden behind the sphere.
- `remotion/maps/GeoMap.tsx` evaluates `interpolateMapCamera` on line 264 and `evaluateGeoMapTimeline` on line 265, then draws each route with `timeline.routeProgressAt(idx)`.

## Goals / Non-Goals

**Goals:**
- Automatically detect distant / multi-hemisphere `geoMap` routes (`followRoute: "auto"`) and smoothly track the camera along the primary route's great-circle path synchronized with `timeline.routeProgressAt(0)`.
- Guarantee buttery-smooth angular motion across multi-waypoint routes (no speed surges on long legs, no sudden direction snaps at sharp corners, smooth ease-in/ease-out, gentle zoom breathing, and a subtle end-of-scene push-in hold).
- Support both `projection: "globe"` (full 3D sphere rotation keeping the active tracking head and upcoming pins in the front hemisphere) and `projection: "mercator"` (smooth pan along the tracking line without zooming out to an unreadable world overview).
- Remain 100% pure, deterministic, stateless per-frame math in `remotion/lib/geoMap.ts` (zero `Math.random()`, zero mutable frame state, Remotion seek-safe).

**Non-Goals:**
- Tracking multiple simultaneous diverging routes (camera tracks primary route `routes[0]`).
- Changing the visual styling of route lines, pins, or map themes.
- Breaking `continuesShot` continuity (a following scene's `joinFrom` still resolves cleanly from the previous scene's final camera state at `progress = 1`).

## Decisions

### 1. Automatic Activation Heuristic (`shouldFollowRoute`)
- **Decision:** Add optional `followRoute: z.union([z.literal("auto"), z.boolean()]).optional()` (default `"auto"`) to `GeoMapSpecSchema`.
- When `followRoute === false`: never follow route (always direct `from → to`).
- When `followRoute === true`: follow `routes[0]` whenever `routes[0].waypoints.length >= 2`.
- When `followRoute === "auto"` (or omitted): activate when `routes[0]` has `>= 2` waypoints AND either:
  - Total cumulative spherical arc length `geoRouteArcRad(waypoints) > Math.PI / 3` (`60°`, ~6,670 km), OR
  - On `projection: "globe"`, any waypoint lies more than `55°` (`~0.96 rad`) from the `from → to` midpoint (catching wrap-around routes where start and end are close!).
  - On `projection: "mercator"`, `resolveMapDestination` would otherwise have to shrink `zoom` below `0.65 * requestedZoom` to fit all route waypoints simultaneously.

### 2. Arc-Length Parameterization + Spherical Corner Smoothing (`sampleSmoothedRouteGeo`)
- **Decision:** Build a pure-TS geodesic sampler over `routes[0].waypoints`:
  1. Compute exact spherical segment lengths `d_i = geoDistance(w_i, w_{i+1})` and cumulative normalized arc-length stations `s_0 = 0, ..., s_n = 1`.
  2. Define raw geodesic lookup `rawAt(u)` using `geoInterpolate(w_i, w_{i+1})(localT)` — this guarantees constant angular speed along the entire route regardless of uneven waypoint spacing.
  3. To eliminate sharp angular jerks at bends (e.g., Cape of Good Hope, Strait of Magellan), apply a deterministic symmetric 5-tap spherical weighted average (converting 5 samples at `u + k * window`, `window = 0.06`, `k ∈ {-2,-1,0,1,2}` with Gaussian weights `[0.12, 0.22, 0.32, 0.22, 0.12]` to 3D unit vectors on the sphere, summing, normalizing, and converting back to `[lon, lat]`).
  4. Pin the endpoints smoothly (`u = 0` → exact start waypoint, `u = 1` → exact end waypoint by tapering `window` near `0` and `1`) so `continuesShot` handoffs and destination landings remain exact.
- **Why 3D unit-vector spherical averaging?** Averaging `[lon, lat]` directly breaks across the antimeridian (`±180°` Pacific crossing!) and distorts near high latitudes. Unit-vector averaging on `S²` is antimeridian-proof, pole-safe, and costs < 0.01 ms per frame.

### 3. Synchronized Camera Timeline & Zoom Breathing
- **Decision:** In `remotion/maps/GeoMap.tsx`, evaluate `timeline = evaluateGeoMapTimeline(...)` *before* `interpolateMapCamera(...)`, and pass `routeProgress = timeline.routeProgressAt(0)` as an optional 6th argument to `interpolateMapCamera`.
- **Camera phases when route-following is active:**
  - **Pre-route hold (`routeProgress === 0`):** Gently ease from `effectiveFrom` toward `waypoints[0]` so there is never a static freeze before the line starts drawing.
  - **Active tracking (`0 < routeProgress < 1`):** Camera center `(lon, lat)` follows `sampleSmoothedRouteGeo(waypoints, routeProgress)` with a tiny forward lead (`+0.03` clamped to `1`) so the moving ship/arrow marker sits slightly behind center with upcoming coastline clearly visible ahead.
  - **Zoom breathing:** Start near `effectiveFrom.zoom`, gently ease out by `~10–15%` at mid-voyage (`sin(π * routeProgress)`) so long oceanic legs show surrounding continents for spatial context, then ease smoothly into `toZoom` as the route arrives at the final pin, plus the existing gentle end-of-scene push-in (`holdFrac`).
- **Static mode (`staticMode = true`):** Skip route-following and return the resolved destination view (so single-frame thumbnails / contact-sheet checks stay predictable).
- **Mercator auto-fit guard:** When route-following is active on Mercator, do **not** crush `toZoom` down to fit the entire route at once — instead preserve a readable regional zoom (`to.zoom`) so the camera genuinely pans along the line.

## Risks / Trade-offs

- **[Antimeridian (±180°) crossing artifacts]** → Naive longitude interpolation jumps 360° across the Pacific. *Mitigation:* Perform all spherical smoothing in 3D Cartesian unit vectors on `S²` and rely on `d3-geo`'s `geoInterpolate` for every segment; add an explicit Pacific antimeridian crossing test in `tests/remotion/geoMap.test.ts`.
- **[Route starting late via `atWord` leaving camera idle early]** → If `routes[0].atWord` delays route start until 30% of the scene, locking camera strictly to `routeProgress` could freeze early frames. *Mitigation:* During `routeProgress === 0`, apply a gentle drift/ease from `effectiveFrom` toward `waypoints[0]` so frame-1 motion QA always passes.
- **[Pin labels clipping during fast globe rotation]** → As pins enter from the limb of the globe, labels can briefly touch the edge. *Mitigation:* The small forward camera lead (`+0.03`) brings each waypoint/pin into the center-front hemisphere right as its `atWord` reveal fires.

## Migration Plan

- Purely additive optional field `followRoute` (default `"auto"`). All existing `script.json` files remain valid.
- Rollback is a clean git revert of the `geoMap.ts`, `GeoMap.tsx`, and schema changes.
