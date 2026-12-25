# Proposal

## Why

Our `geoMap` scenes are flat SVG drawings. Even `projection: "globe"` is a shaded 2D circle, so map beats look much flatter than the 3D world scenes around them. The MIT-licensed `doorlessai/explainer-video` "3D Geopolitical Map & Globe" style (`styles/geopolitics-chokepoint`) shows a free, offline Three.js approach: an embossed paper relief globe, sea depth bands, a graticule that sharpens with zoom, and a smooth dive from the whole globe down to a region. That approach fits our CPU-only rules. Its demo is a one-off, hand-coded scene of the Strait of Hormuz, so we want its look as a general, script-driven renderer rather than a copy of the demo.

## What Changes

- **Opt-in renderer:** add `geoMap.renderer: "svg" | "globe3d"` (default `"svg"`). `"globe3d"` draws the map scene in WebGL with the same Three.js / Remotion setup as `scene3d`.
- **Paper relief globe:** a 3D sphere built from the offline Natural Earth land already bundled through `world-atlas`, with raised relief on land, side lighting, an engraved paper texture generated with deterministic seeds, inked country borders and pale coastlines.
- **Sea and graticule:** sea depth bands that fade from the coast into deep water, and latitude/longitude lines that switch to finer steps and stay hairline-thin as the camera gets closer.
- **Globe-to-region dive:** the camera is driven by the existing `from` / `to` (`lat`, `lon`, `zoom`, `pitch`, `bearing`) and `followRoute`. Zoom changes on a log scale so the dive from the whole globe to a region feels even, and it ends tilted and banked.
- **Existing overlays on the 3D surface:** `highlightCountries`, `factions`, `territories`, `zones`, `routes` (lines only) and `pins` are drawn on the globe with their `atWord` timing. Pin and country labels are projected to the screen and keep their existing look and collision handling. Overlays on the hidden side of the globe are hidden.
- **New map theme:** add a `"paper-atlas"` theme (ochre paper land, slate sea, gold / cyan / vermilion accents) next to the existing themes. `globe3d` also works with the existing themes.
- **Validation:** schema and `npm run validate` checks for `renderer`. `globe3d` cannot be combined with `projection: "mercator"`; `continuesShot` requires the same `renderer` in both scenes.
- **Licensing:** record the adapted MIT techniques in `assets/LICENSES.csv` with the original copyright notice.
- **Agents and docs:** the scene-director learns when to choose `globe3d`. Update `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md` and `README.md`, then run `npm run sync-agents`.
- **Out of scope for v1:** ship convoys and lane ribbons, the caliper measuring tool, paper-slip annotations, and radar or patrol sweeps.

## Capabilities

### New Capabilities
- `geo-map-3d-globe-renderer`: the opt-in WebGL renderer for `geoMap` scenes. Covers the paper relief globe, sea bands, adaptive graticule, globe-to-region dive, overlays on the 3D surface, screen-projected labels, the `paper-atlas` theme and the rules for choosing a renderer.

### Modified Capabilities
<!-- None: the SVG renderer, its projections and its overlays keep their current requirements; globe3d is additive and opt-in. -->

## Impact

- **Existing videos:** no change. `renderer` defaults to `"svg"`, so every current script renders exactly as before. Only scenes that set `renderer: "globe3d"` look different.
- **Affected code:** `src/script/scriptJson.ts`, `src/script/checks.ts`, `remotion/lib/geoMap.ts` (new theme; camera reused), new `remotion/lib/globe3d.ts` (pure math), new `remotion/maps/Globe3D.tsx` plus its helpers, `remotion/Short.tsx` (picks the renderer), tests in `tests/remotion/` and `tests/script/`, `.claude/agents/scene-director.md` plus the synced copies, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, `README.md`, `assets/LICENSES.csv`.
- **Dependencies:** none new. Uses `three`, `@react-three/fiber`, `@remotion/three`, `d3-geo`, `topojson-client` and `world-atlas`, which are already installed.
- **Constraints:** offline, CPU rendering through ANGLE, deterministic per frame (no `Math.random`, no time-based state), no network calls during rendering. Render time per map frame will rise compared with SVG.
