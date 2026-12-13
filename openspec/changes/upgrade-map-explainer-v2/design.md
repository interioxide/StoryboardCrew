# Design

## Context

See `proposal.md` for motivation and v2 scope. This builds directly on `upgrade-map-explainer-v1` (multi-color factions, custom territories, multi-waypoint routes with markers, `atWord` timing, offline map SFX).

Key codebase facts:
- `d3-geo` (`^3.1.2`) and `world-atlas` (`^2.0.2`, including `countries-10m.json` and `countries-50m.json`) are already installed.
- `remotion/Short.tsx` already passes `joined` (the previous `ScenePlan` when `scene.continuesShot` is true) to `Scene3D`, and already renders `CharacterCast` for non-3D/non-map scenes.
- `src/script/carryOver.ts` (`shotJoinErrors`) currently restricts `continuesShot` to `scene3d` → `scene3d`.
- `remotion/` runs in a browser and may only `import type` from `src/`; shared pure geometry/layout math lives in `remotion/lib/`.

## Goals / Non-Goals

**Goals:**
- Provide a crisp, CPU-fast 3D orthographic globe (`d3.geoOrthographic`) and 2.5D tilted Mercator flyover (`pitch` / `bearing`) with zero WebGL overhead.
- Enable seamless `continuesShot` camera handoff between consecutive `geoMap` scenes.
- Add high-res 10m offline coastlines, curated offline oceans & major rivers, editorial cartographic widgets (legend, dynamic scale bar, year ticker, auto-distance, pin flags), and a framed `CharacterCast` host PiP overlay.
- Keep 100% backward compatibility for existing `script.json` files.

**Non-Goals:**
- External map tile servers, Mapbox/MapLibre GL, or GPU-only WebGL terrain shaders.
- Full global sub-national admin-1 (thousands of province/state polygons) bundled into the browser JS bundle (high-res 10m coastlines + custom `territories` cover regional focus cleanly without multi-MB bundle bloat).

## Decisions

### 1. 3D Globe via `d3.geoOrthographic` instead of a Three.js WebGL sphere
- **Choice:** Use `d3.geoOrthographic().rotate([-cam.lon, -cam.lat]).clipAngle(90)` inside `GeoMap.tsx` with an SVG spherical ocean `<circle>`, radial 3D specular/terminator shading gradient, and subtle atmosphere rim glow.
- **Hemisphere visibility:** Add a pure helper `isGeoPointVisibleOnGlobe(lon, lat, centerLon, centerLat)` in `remotion/lib/geoMap.ts` using `d3.geoDistance([lon, lat], [centerLon, centerLat]) < Math.PI / 2 - 0.04` so back-hemisphere pins, route labels, and country labels are cleanly hidden.
- **Alternative considered:** Rendering a Three.js textured sphere inside `Scene3D`. Rejected because crisp vector borders, animated multi-color factions, custom territories, and bold-ink pins/routes already share the SVG `pathGen` pipeline and stay much faster on CPU-only renders.

### 2. 2.5D Tilted Flyovers via CSS 3D perspective on the map layer
- **Choice:** Add optional `pitch` (`0..45`) and `bearing` (`-45..45`) to `from`/`to` in `GeoMapSpecSchema` and interpolate them in `interpolateMapCamera` alongside `(lon, lat, zoom)`. Apply `transform: perspective(1400px) rotateX(${pitch}deg) rotateZ(${bearing}deg) scale(${overscan})` to the map `<svg>` (where `overscan` grows modestly with `pitch` and `|bearing|` so tilted edges never reveal empty background), while keeping editorial widgets (`legend`, `scaleBar`, `yearTicker`, world-locator inset) un-tilted in screen space above the map!
- **Rationale:** Gives cinematic Johnny Harris / Vox 2.5D depth on flat Mercator maps while keeping text HUD widgets razor-sharp and readable.

### 3. Map `continuesShot` continuity via `joinFromGeoMap`
- **Choice:** In `src/script/carryOver.ts` (`shotJoinErrors`), permit `before.geoMap && s.geoMap` when `(before.geoMap.projection ?? "mercator") === (s.geoMap.projection ?? "mercator")` and `(before.geoMap.theme ?? "vice-twilight") === (s.geoMap.theme ?? "vice-twilight")`.
- **Camera handoff:** In `remotion/Short.tsx`, when `joined?.geoMap` is present, pass `joinFrom={joined.geoMap}` to `<GeoMap>`. `interpolateMapCamera` computes the previous scene's final camera state (`interpolateMapCamera(joinFrom, 1, false, viewport)`) as the effective `from` pose for the current scene, overriding `spec.from`.
- **Rationale:** Zero jump at the seam, including the hold-drift at `progress = 1` of the outgoing scene.

### 4. Lazy 10m dataset loading & curated offline physical layer (`remotion/lib/geoPhysical.ts`)
- **Choice:** Keep `countries-50m.json` as the default (`detail: "standard"`). Parse `world-atlas/countries-10m.json` lazily on first use when `detail === "high"` (memoized at module scope so it parses at most once per worker).
- **Physical data:** Create `remotion/lib/geoPhysical.ts` containing ~20 curated major oceans/seas (`name`, `lon`, `lat`, `minZoom`) and ~16 major world rivers (`name`, `points: [lon, lat][]`) as lightweight static coordinates (< 12 KB), projected through the active `pathGen`.
- **Alternative considered:** Importing full Natural Earth 10m rivers/admin-1 shapefiles (tens of MB). Rejected to keep repo size, bundle size, and CPU render times fast.

### 5. Editorial widgets & inline SVG mini-flags
- **Choice:** Add pure helpers in `remotion/lib/geoMap.ts`:
  - `computeRouteDistanceKm(waypoints)` using `d3.geoDistance` × `6371` km, formatted cleanly (`"1,420 km"` or `"85 km"`).
  - `computeScaleBar(lat, scalePxPerRad, targetPx)` returning `{ km, widthPx, label }` snapped to cartographic steps (`10, 25, 50, 100, 250, 500, 1000, 2500, 5000`).
  - `evaluateYearTicker(ticker, progress)` interpolating integer years cleanly.
  - Mini SVG flag stripes for ~30+ common ISO-2 country codes (`US`, `GB`, `PH`, `JP`, `CN`, `FR`, `DE`, `IT`, `ES`, `RU`, `IN`, `BR`, `EG`, `GR`, `TR`, `SG`, `KR`, `AU`, `CA`, `MX`, `NL`, `UA`, `IL`, `IR`, `SA`, `VN`, `ID`, `TH`, `MY`, `PL`, etc.) with a crisp fallback 2-letter pill badge for any unlisted ISO-2 code.

### 6. Host picture-in-picture overlay in `remotion/Short.tsx`
- **Choice:** When `scene.geoMap?.hostOverlay` is set and `scene.characters.length > 0`, render a framed PiP container above `<GeoMap>` in `remotion/Short.tsx` (bottom-left or bottom-right, positioned above `layout.captions.top` with a rounded bold-ink border and subtle drop shadow) hosting `<CharacterCast>` with the scene's `mouthShape` and `headAccentBob`.
- **Rationale:** Reuses the existing 2D character rig and lip-sync pipeline with zero duplication.

## Risks / Trade-offs

- **[10m TopoJSON parse time]** `countries-10m.json` is ~3.6 MB and takes ~40–80 ms to decode once → **Mitigation:** Decode lazily only when `detail: "high"` is actually requested, and cache the decoded `Feature[]` at module scope.
- **[2.5D tilt clipping or label distortion]** Steep `pitch` + `bearing` could push pins near screen edges or make HUD text skewed → **Mitigation:** Cap `pitch` at `45°` and `bearing` at `±45°`, apply calculated overscan scale to the map SVG only, and render widgets/inset in an un-tilted overlay SVG.
- **[Widget vs inset vs PiP overlap]** `yearTicker`, `legend`, `scaleBar`, world-locator inset, and `hostOverlay` compete for corners → **Mitigation:** Assign deterministic non-overlapping corner slots: top-left (`yearTicker`), top-right (world-locator inset), bottom-left (`legend` / `scaleBar`, shifted right if `hostOverlay.corner === "bottom-left"`), bottom-right (`hostOverlay` default or `scaleBar`), all above `layout.captions.top`.
