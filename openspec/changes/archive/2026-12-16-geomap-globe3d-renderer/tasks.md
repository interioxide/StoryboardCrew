# Tasks

## 1. Schema, theme and validation

- [x] 1.1 Add `renderer: z.enum(["svg", "globe3d"]).optional()` to `GeoMapSpecSchema` and `"paper-atlas"` to the `theme` enum in `src/script/scriptJson.ts`. Verify: `npm run typecheck` passes, and a schema test in `tests/script/` rejects `renderer: "mapbox"`.
- [x] 1.2 Extend `GeoMapThemePalette` with the optional 3D fields (`paperLand`, `shelfShallow`, `shelfDeep`, `reliefLight`, `reliefShadow`, `rim`), add the `paper-atlas` entry to `GEO_MAP_THEMES`, and add a resolver that fills the 3D fields from existing fields for older themes. Verify: a unit test in `tests/remotion/geomap.test.ts` checks that every theme resolves to a full 3D palette.
- [x] 1.3 Add checks to `src/script/checks.ts`: an error for `globe3d` + `projection: "mercator"`, and a `continuesShot` mismatch error when the `renderer` differs between joined scenes. Verify: new cases in `tests/script/checks.test.ts` pass.
- [x] 1.4 Confirm that the SVG `GeoMap` renders `paper-atlas` sensibly: render a still of a sample paper-atlas SVG scene and inspect it.

## 2. Pure globe math (`remotion/lib/globe3d.ts`)

- [x] 2.1 Implement `geoToVec3(lon, lat, h)`, `globeCameraPose(mapCameraState, viewport)` (distance changes on a log scale with zoom, pitch tilts about the target, bearing turns the view, portrait gets a wider FOV and more distance), and `projectToScreen(lon, lat, pose, viewport)` with back-side and frustum visibility. Verify: tests in `tests/remotion/globe3d.test.ts` cover the target landing at screen centre at progress 1, the back-side point being hidden, and `projectToScreen` matching `THREE.Vector3.project` within 0.5 px.
- [x] 2.2 Implement `graticuleStep(distance)` with the step sequence and cross-fade weights, plus a seeded RNG and noise helper for relief and paper fibres. Verify: tests show the step only ever gets finer as the camera gets closer, and the same seed gives identical noise.
- [x] 2.3 Implement `needsRegionalPatch(spec, viewport)` and `regionalBounds(spec)` (the `to` bounding box with padding, including pins and route waypoints). Verify: tests show a high-zoom Hormuz `to` triggers a patch and a globe-zoom view of Europe does not.

## 3. Texture baking (`remotion/maps/globe3dTextures.ts`)

- [x] 3.1 Bake the base equirectangular textures on an offscreen canvas from `world-atlas` `land-50m` / `countries-50m`: the land mask, the chamfer coast-distance field, border ink, and the seeded paper / relief shading texture. Memoise them in a module-level cache keyed by theme, detail and bounds. Verify: a test bakes a small (512×256) version twice and gets identical pixel hashes.
- [x] 3.2 Bake the regional detail patch from the 10m datasets, clipped to `regionalBounds`. Verify: a test checks the patch's UV range matches the bounds and the bake stays under the size cap.
- [x] 3.3 Bake overlay masks (`highlightCountries`, `factions`, `territories`, `zones`) into packed RGBA textures, merging same-colour layers, with at most 16 channels. Verify: a test maps each overlay to a channel and checks that zone circles are drawn at the right radius in km.

## 4. Globe3D renderer (`remotion/maps/Globe3D.tsx`)

- [x] 4.1 Build the `Globe3D` component: `ThreeCanvas` with `frameloop="never"`, the sphere mesh with the relief vertex shader, a fragment shader for the paper land, sea bands, adaptive graticule, regional-patch blend, overlay mask tinting with per-layer opacity and colour uniforms, and a rim. The camera is driven by `interpolateMapCamera` → `globeCameraPose`. Support `staticMode`. Verify: render a still of a Hormuz dive test scene at its start, middle and end frames and compare it against the reference card.
- [x] 4.2 Add route ribbons along great circles, revealed through `drawRange` from the `evaluateGeoMapTimeline` route progress, and 3D pin markers with the timeline reveal. Verify: render stills before and after each `atWord` and check the reveals happen.
- [x] 4.3 Add the HTML label layer: pins and country labels placed with `projectToScreen`, reusing the `GeoMap` label components, `layoutPinLabels` and the caption-safe bounds, with back-side labels hidden. Verify: in a dive still, labels stay on their pins and don't overlap, and a Europe-centred still with an Australia pin shows no label.
- [x] 4.4 Wire `remotion/Short.tsx` to pick `Globe3D` when `scene.geoMap.renderer === "globe3d"`, passing the same props as `GeoMap` and keeping `hostOverlay` working. Verify: `npm run video` on a sample script that mixes an SVG map scene and a globe3d scene renders both, and a sample without `renderer` produces an identical frame hash to before the change.
- [x] 4.5 Check the antimeridian and the poles: render a Pacific (lon 180) still and a high-latitude still and confirm there are no seams.
- [x] 4.6 Check offline, CPU-only rendering: run with network disabled and record the average time per frame for globe3d against the SVG map in the change notes. Verify: the render completes and the frame time is written down.

## 5. Licensing, agents and docs

- [x] 5.1 Add an `assets/LICENSES.csv` row for the adapted MIT techniques (`doorlessai/explainer-video`, MIT, with its copyright line) and add header comments in `globe3d.ts` / `Globe3D.tsx` that point to it. Verify: `npm run qa`'s license check accepts the ledger.
- [x] 5.2 Update `.claude/agents/scene-director.md` to say when to pick `renderer: "globe3d"` (geopolitics, trade routes, straits, globe-to-region dives) and when to keep `"svg"` (flat Mercator, dense factions on a flat map). Then run `npm run sync-agents`. Verify: `npx vitest run tests/agents` passes.
- [x] 5.3 Document `renderer` and `paper-atlas` in `docs/SCRIPT_SYNTAX.md`, add `Globe3D` / `globe3d.ts` to the "Where to change things" table in `docs/ARCHITECTURE.md`, and mention the 3D globe renderer in the `README.md` geoMap bullet. Verify: `npx vitest run tests/agents/architecture-doc.test.ts` passes.

## 6. Final verification

- [x] 6.1 Run `npm run typecheck` and `npm test` and confirm both pass with no regressions.
- [x] 6.2 Run `npm run validate` and `npm run video` on a full sample script with a globe3d dive scene, then `npm run qa` on the output, and confirm `qa_report.md` passes.
