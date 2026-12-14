# Tasks

## 1. Schema, `continuesShot` Validation & Types

- [x] 1.1 Extend `GeoMapSpecSchema` in `src/script/scriptJson.ts` with optional `projection` (`"mercator" | "globe"`), `pitch` (`0..45`) and `bearing` (`-45..45`) on `from`/`to`, `detail` (`"standard" | "high"`), `showOceans`, `showRivers`, `widgets` (`legend`, `scaleBar`, `yearTicker`), `hostOverlay` (`corner`, `size`), `pin.flag`, and `route.showDistance`; verify with schema parsing and out-of-range rejection tests in `tests/remotion/geomap.test.ts`.
- [x] 1.2 Update `shotJoinErrors` in `src/script/carryOver.ts` to allow `continuesShot: true` between consecutive `geoMap` scenes with matching `projection` and `theme` while rejecting mismatched projection/theme or `geoMap ↔ scene3d` joins; verify with unit tests in `tests/remotion/geomap.test.ts`.

## 2. Globe, Tilt, Distance & Widget Math (`remotion/lib/`)

- [x] 2.1 Update `interpolateMapCamera` in `remotion/lib/geoMap.ts` to interpolate `pitch` and `bearing` and accept optional `joinFrom?: GeoMapSpec` (starting smoothly from the outgoing map's final camera state), and add `isGeoPointVisibleOnGlobe`, `computeRouteDistanceKm`, `computeScaleBar`, and `evaluateYearTicker`; verify with unit tests in `tests/remotion/geomap.test.ts`.
- [x] 2.2 Create `remotion/lib/geoPhysical.ts` with curated offline ocean/sea labels and major world river polylines (Node- and browser-pure, zero network calls); verify coordinates are within valid `[-180..180, -90..90]` bounds via unit tests in `tests/remotion/geomap.test.ts`.

## 3. Globe, 2.5D Tilt, High-Res & Physical Layers (`remotion/maps/GeoMap.tsx`)

- [x] 3.1 Add `projection: "globe"` (`d3.geoOrthographic` with shaded sphere, atmosphere rim, and back-hemisphere clipping for pins/labels) and 2.5D Mercator tilt (`pitch`/`bearing` CSS perspective transform with edge-safe overscan) plus `joinFrom` handoff in `remotion/maps/GeoMap.tsx` and `remotion/Short.tsx`; verify with `npm run typecheck` and unit tests.
- [x] 3.2 Add lazy `world-atlas/countries-10m.json` loading when `detail: "high"` and render `showRivers` polylines and `showOceans` italic labels in `remotion/maps/GeoMap.tsx`; verify `detail: "standard"` keeps 50m borders and `npm run typecheck` passes.

## 4. Editorial Widgets & Host Picture-in-Picture (`remotion/`)

- [x] 4.1 Render un-tilted screen-space editorial widgets in `remotion/maps/GeoMap.tsx`: `widgets.legend` (auto-populated from labeled `factions` and `territories`), `widgets.scaleBar`, `widgets.yearTicker`, automatic `route.showDistance` km labels, and inline SVG `pin.flag` mini badges; verify corner collision avoidance with unit tests in `tests/remotion/geomap.test.ts`.
- [x] 4.2 Wire `geoMap.hostOverlay` in `remotion/Short.tsx` to render `<CharacterCast>` inside a framed picture-in-picture badge over `<GeoMap>` (above captions, with lip-sync `mouthShape` and `headAccentBob`) when `scene.characters.length > 0`; verify with `npm run typecheck` and layout checks.

## 5. Agent Instructions, Docs & Verification

- [x] 5.1 Document all v2 `geoMap` fields (`projection`, `pitch`/`bearing`, map `continuesShot`, `detail`, `showOceans`, `showRivers`, `widgets`, `showDistance`, `flag`, `hostOverlay`) in `.claude/agents/scene-director.md`, run `npm run sync-agents`, and update `README.md`, `docs/ARCHITECTURE.md`, and `docs/SCRIPT_SYNTAX.md`; verify `npm test -- tests/agents/agent-files.test.ts` passes.
- [x] 5.2 Run `npm run typecheck` and `npm test` and confirm all checks pass with zero regressions.
