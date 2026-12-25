# Design

## Context

- `geoMap` scenes are drawn by `remotion/maps/GeoMap.tsx`, an SVG renderer (`d3-geo`, `world-atlas` 50m/10m countries) that `remotion/Short.tsx` picks for any scene with `scene.geoMap`.
- The camera and timing logic is pure and renderer-agnostic in `remotion/lib/geoMap.ts`:
  - `interpolateMapCamera` returns `{lon, lat, zoom, pitch?, bearing?}` and already handles `followRoute` and `continuesShot`.
  - `evaluateGeoMapTimeline` returns the reveal progress for each overlay, timed to `atWord`.
  - `layoutPinLabels` and `placeNonOverlappingLabel` handle label collisions.
  - `GEO_MAP_THEMES` holds the palettes.
- 3D scenes already render WebGL through `@remotion/three` `ThreeCanvas`, with `frameloop="never"`. Renders run in headless Chromium with `gl: "angle"`.
- The reference (`doorlessai/explainer-video` `styles/geopolitics-chokepoint/demo/index.html`, MIT) is a single fixed scene:
  - its coastlines are embedded in a custom projection centred on Hormuz;
  - `terrain()` builds procedural relief from distance to the coast plus seeded noise;
  - a `ShaderMaterial` draws the graticule with `fwidth`;
  - `fly()` changes camera distance on a log scale.

  We adapt those techniques, not its data or its code structure.
- `world-atlas` also ships `land-50m.json` and `land-10m.json`. These Natural Earth layers are public domain and already logged in `assets/LICENSES.csv`.

## Goals / Non-Goals

**Goals:**
- A self-contained `Globe3D` renderer that reads the same `GeoMapSpec`, timing and `joinFrom` as `GeoMap`, so either renderer can be swapped in on any globe-style map scene.
- Put the math in a pure module (`remotion/lib/globe3d.ts`) with unit tests: lon/lat to a 3D point, camera pose from map camera state, screen projection and back-side visibility, graticule step choice, and seeded relief.
- Build textures once per scene and reuse them across frames in a render tab.

**Non-Goals:**
- Real elevation data. Relief is schematic (distance from coast plus seeded noise), as in the reference. Natural Earth vectors carry no heights.
- Mercator or flat 3D maps, ships, the caliper, paper slips and patrol sweeps (see proposal.md).
- Changing the SVG renderer's output.

## Decisions

1. **Separate component, shared logic.** Add `remotion/maps/Globe3D.tsx` and have `Short.tsx` choose `renderer === "globe3d" ? Globe3D : GeoMap`. Both call `interpolateMapCamera` and `evaluateGeoMapTimeline`, so `followRoute`, `continuesShot` and `atWord` timing behave the same.
   - *Alternative considered:* branch inside `GeoMap.tsx`. Rejected: that file is already 1,100+ lines and the SVG and WebGL render paths share no drawing code.

2. **Map camera state to a 3D pose with pure math.**
   - `globeCameraPose(state, viewport)` places the camera above `(lon, lat)` at distance `d = R · (1 + K / zoom)`, then tilts it about the target point by `pitch` and turns it by `bearing`.
   - Zoom is mapped in log space (`exp(lerp(log a, log b, t))` applied over the eased progress), so the apparent dive speed stays steady.
   - Portrait viewports increase the distance and the vertical FOV, following the reference's portrait rules.
   - *Alternative considered:* an R3F orbit-style camera. Rejected: it isn't deterministic per frame and can't be unit-tested.

3. **Surface = sphere mesh + shader + baked textures.**
   - **Mesh:** a high-segment `SphereGeometry` (about 512×256). A height texture moves its vertices outward in the vertex shader.
   - **Base textures** (equirectangular, about 4096×2048, drawn on an offscreen canvas with `d3-geo` `geoPath(geoEquirectangular, ctx)`):
     - R = land mask;
     - G = distance from the coast, from a two-pass chamfer transform, as in the reference `coastDistance`;
     - B = border ink.

     A separate RGB **paper texture** bakes the engraved fibres and side-lit relief shading using a seeded noise function (`mulberry32`-style RNG; never `Math.random`).
   - **Regional detail patch:** when `to.zoom` is high enough that the global texture would blur (threshold in `globe3d.ts`), bake a second set of textures for the `to` bounding box from `land-10m` / `countries-10m`. The shader blends between the global and regional textures by UV range. This replaces the reference's hand-tuned non-linear projection centred on Hormuz with something that works for any region.
   - **Shader work:**
     - sea depth bands come from quantising the distance texture (G);
     - the graticule is drawn with `fwidth` on lat/lon varyings, with the step (30°, 10°, 5°, 1°, 0.25°) chosen from the camera distance and cross-faded between steps;
     - the land colour is the paper texture tinted by the theme.
   - *Alternative considered:* real 3D extruded country meshes. Rejected: heavy triangulation, seams at the antimeridian, and it doesn't give the paper look.

4. **Overlays as mask layers plus geometry.**
   - `highlightCountries`, `factions`, `territories` and `zones` are baked into **mask channels**: packed RGBA textures, 4 masks each, 16 layers at most, which fits the schema caps of 12 highlights, 6 factions, 6 territories and 4 zones after merging same-colour layers. Each mask has an opacity uniform and a colour uniform driven by the `evaluateGeoMapTimeline` progress.
   - Route lines are thin ribbons draped along great circles, slightly above the surface; `drawRange` reveals them progressively.
   - Pins are small 3D map markers.
   - *Alternative considered:* repaint an overlay canvas every frame. Rejected: repainting a 4K canvas on every frame is too slow on CPU.

5. **Labels in HTML, placed by projection.**
   - `projectToScreen(lon, lat, pose, viewport)` returns `{x, y, visible}`. It is hidden when the point faces away from the camera (dot product of its normal and the view direction ≤ 0) or falls outside the frustum.
   - Labels are rendered as positioned HTML above `ThreeCanvas`, using the same label components, `layoutPinLabels` and caption-safe bounds as `GeoMap`, so typography and collision handling stay identical.

6. **Themes.**
   - Add `"paper-atlas"` to the `theme` enum and `GEO_MAP_THEMES`.
   - Extend `GeoMapThemePalette` with the optional 3D fields `paperLand`, `shelfShallow`, `shelfDeep`, `reliefLight`, `reliefShadow` and `rim`. The fallbacks come from the existing theme fields, so all themes work on `globe3d`.
   - Palette values live in the theme table, as they already do. They are not copied from the channel style bible.

7. **Caching and determinism.** Baked textures are memoised in a module-level `Map` keyed by `theme | detail | region bbox`. Baking is synchronous inside `useMemo`, wrapped in `delayRender` / `continueRender` for safety. Every input is the frame number plus the spec, so the output is the same on every render tab.

8. **Licensing.** Add a `LICENSES.csv` row for the adapted MIT techniques, with the copyright line from the repo's `LICENSE`, and a header comment in `Globe3D.tsx` / `globe3d.ts` pointing to it. No demo code or embedded path data is copied verbatim.

## Risks / Trade-offs

- **[Slower CPU renders]** A 4K texture bake plus a 512×256 sphere under ANGLE. → Bake once per tab and cache it; cap the sphere segments; add a `detail: "standard"` path with 2048×1024 textures; record frame time in the task checks.
- **[Bake memory at 10m detail]** → Clip the regional bake to the `to` bounding box with padding; never bake 10m data globally.
- **[Labels drift from the drawn globe]** The HTML projection must match the Three.js camera exactly. → Derive both from the one `globeCameraPose` and unit-test the projection against `THREE.Vector3.project` with the same matrices.
- **[Visible seams at the antimeridian and poles]** → Equirectangular UVs with clamped polar rows and repeat wrapping on S; add a test frame over the Pacific (lon 180).
- **[The look drifts from the reference]** → Verify visually against the reference card with a contact-sheet render of a Hormuz test scene.

## Migration Plan

Additive. `renderer` defaults to `"svg"`, so no script changes. Rollback means removing `"globe3d"` from the enum; scripts that use it would then fail validation, so search `videos/` before any removal. Making `globe3d` the default is a separate future change.

## Implementation Notes (decided while applying)

- **Bakes are typed-array code, not an offscreen canvas.** `globe3dTextures.ts` fills polygons with an anti-aliased scanline rasterizer (rings unwrapped across 180°, polar rings such as Antarctica closed along their pole, ±360° copies), strokes borders with distance-based anti-aliasing, and runs the chamfer transform on plain arrays. This is deterministic, needs no canvas, and is unit-tested in Node. Measured bake times: 4096 base 3.6 s, 2048 base 0.9 s, 10m Hormuz patch (1479×2048) 2.1 s, overlay masks under 0.1 s, once per render tab.
- **Routes, pins and labels are projected SVG glyphs, not 3D ribbons and markers.** Globe3D projects great-circle samples and pin points with `projectToScreen` (far-side and behind-camera points dropped), then draws them with the same components as the SVG map (`MapRouteGlyph`, `MapPinMarker`, `MapCountryName`, `MapZoneLabel`, `GeoMapHud`, now exported from `GeoMap.tsx`). Styling, route markers (ship, plane…), label pills and collision rules match the SVG map exactly. Extracting them left SVG output byte-identical (still hashes compared before and after).
- **Zones** fill and stroke from the overlay mask; their pulse ring is a projected SVG path.
- **`cameraGeoMapSpec`** gives the camera logic `projection: "globe"` for every globe3d spec, so globe defaults and route following apply even when `projection` is omitted.
- **Derived palettes** for older themes lift land 16% toward white and keep the shelf close to the ocean colour, so land stays readable on the lit globe.
- **Atmosphere** is a thin back-face halo whose strength is capped by the theme's `rim` alpha, keeping glow low.
- **World inset** is shown on globe3d close-ups (zoom ≥ 3.2), since a regional dive otherwise loses its global context.
- **Offline render and frame time (task 4.6).** The full 82.3 s, 16-scene sample, with a globe3d paper-atlas dive, rendered under `sandbox-exec` with all outbound network blocked except localhost. It took 367 s and `npm run qa` passed. Single stills (each a fresh page, so textures re-bake every time) average about 6.8 s for a globe3d Hormuz dive with a regional patch, against about 1.6–2.5 s for the SVG map. In a video render the bake runs once per tab, and frames after it cost only the WebGL draw plus the SVG overlay.
