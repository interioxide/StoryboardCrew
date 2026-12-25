# Tasks

## 1. Style-Bible 3D Render Flags & Context

- [x] 1.1 Add `shading_mode` (`"pbr" | "toon"`, default `"pbr"`), `ink_outlines` (`"off" | "subtle" | "toon"`, default `"subtle"`), and `contact_shadows` (boolean, default `true`) to `render_flags` in `src/config/styleBibleTypes.ts`, `remotion/lib/styleBible.ts`, `channels/wizzy-en/style_bible.yaml`, and `channels/kahit-ano-tl/style_bible.yaml`; verify with unit tests in `tests/config/` covering defaults and invalid values.
- [x] 1.2 Create `remotion/three/RenderStyleContext.tsx` and wire `render_flags` from `remotion/Short.tsx` into `Scene3D.tsx` so all child 3D components read `shadingMode`, `inkOutlines`, and `contactShadows`; verify `npm run typecheck` passes with no `src/` runtime imports in `remotion/`.
- [x] 1.3 Document the new 3D `render_flags` in `docs/STYLE_GUIDE.md` and `README.md` and verify channel validation (`npm run validate-channel` or channel tests) passes for both channels.

## 2. PBR Materials, Procedural Maps & Lighting Calibration

- [x] 2.1 Add `remotion/three/materials.ts` with named PBR surface presets (`wood`, `stone`, `brick`, `metal`, `glass`, `fabric`, `plaster`, `plastic`, `ceramic`, `foliage`, `paper`, `matte`, `water`) and a `<SurfaceMaterial />` component that renders `meshStandardMaterial` in `"pbr"` mode and `meshToonMaterial` in `"toon"` mode; verify preset parameters and fallback behavior with unit tests in `tests/remotion/`.
- [x] 2.2 Extend `remotion/three/textures.ts` to generate and cache deterministic procedural bump and roughness `CanvasTexture` maps for core surface types (wood, plaster, stone, brick, fabric, brushed metal); verify deterministic output and caching with unit tests.
- [x] 2.3 Update `remotion/lib/lighting.ts` (`moodFor` and `blendLightMood`) and `remotion/three/Environments.tsx` so `"pbr"` mode uses PBR-calibrated `envIntensity`, lower flat `ambientIntensity`, and strong key/rim separation via the offline PMREM `RoomEnvironment`; verify all 5 moods and mood blending in `tests/remotion/lighting.test.ts`.
- [x] 2.4 Migrate core 3D world renderers (`Environments.tsx`, `SetPieces.tsx`, `Props3D.tsx`, `Desk3D.tsx`, `dressing/prims.tsx`, `dressing/furniture.tsx`, `dressing/outdoor.tsx`) to use `<SurfaceMaterial />` with appropriate material classes while keeping `"toon"` fallback intact; verify `npm run typecheck` and existing `tests/remotion/` pass.

## 3. Configurable Outlines, Contact Shadows & Beveled Edges

- [x] 3.1 Update `remotion/three/Inked.tsx` (and `remotion/lib/ink3d.ts` if needed) to read `inkOutlines` from `RenderStyleContext`: omit inverted hulls and render light low-opacity creases in `"subtle"`, skip ink geometry in `"off"`, and keep legacy hulls + creases in `"toon"`; verify outline mode logic with unit tests in `tests/remotion/`.
- [x] 3.2 Create `remotion/three/ContactShadow.tsx` (cached deterministic radial-gradient alpha decal) and place grounded contact shadows under floor/tabletop furniture (`dressing/`), `Desk3D`, floor-resting `Props3D`, `SetPieces`, and characters (`Character2D3D`) when `contactShadows` is enabled; verify toggling `contact_shadows: false` omits decals and `npm run typecheck` passes.
- [x] 3.3 Add cached `RoundedBoxGeometry` (low-segment bevels) for primary slabs and bodies in `Desk3D.tsx`, `dressing/prims.tsx`, and `"box"` parts in `SetPieces.tsx` when `shadingMode === "pbr"`; verify geometry caching and clean TypeScript compilation.

## 4. Curated CC0 `.glb` Model Catalog & Pipeline

- [x] 4.1 Create `src/assets/modelCatalog.ts` (Zod schema + loader/writer for `assets/models/catalog.json` recording `id`, `category`, `tags`, `targetHeightM`, `footprint`, `triCount`, `license`) and initialize `assets/models/catalog.json`; verify schema parsing and catalog-to-license parity with unit tests in `tests/assets/`.
- [x] 4.2 Upgrade `src/cli/fetch-models.ts` to inspect `.glb` binary JSON chunks for triangle counts, reject candidates exceeding the CPU polygon budget (`25,000` tris) or non-commercial licenses, and automatically update `assets/models/catalog.json` alongside `assets/LICENSES.csv`; verify with unit tests using synthetic GLB buffers in `tests/cli/`.
- [x] 4.3 Add `modelId` existence and license-ledger checks for `prop.type === "model"` in `src/script/checks.ts`, and pass referenced catalog `targetHeightM` metadata through `RenderPlan` (`src/render/types.ts`, `src/render/plan.ts`, `remotion/Short.tsx`, `Scene3D.tsx`, `Props3D.tsx`) so `normalizeGlbScene` scales cataloged models to real-world height in metres (with graceful fallback for uncataloged `.glb` files); verify with unit tests in `tests/script/` and `tests/render/`.
- [x] 4.4 Seed an initial starter set of commercial-safe CC0 `.glb` models into `assets/models/` (recording each in `assets/models/catalog.json` and `assets/LICENSES.csv`) and document the catalog workflow in `docs/ASSET_PIPELINE.md`, `docs/ARCHITECTURE.md`, and `README.md`; verify every catalog entry exists on disk and has a valid `assets/LICENSES.csv` row.
- [x] 4.5 Update `.claude/agents/scene-director.md` to inspect `assets/models/catalog.json` and prefer cataloged `.glb` models for complex everyday/hero objects, then run `npm run sync-agents`; verify `tests/agents/agent-files.test.ts` passes.

## 5. Final Verification

- [x] 5.1 Run `npm run typecheck` and `npm test` and confirm all unit, schema, and agent-sync tests pass with zero errors.
- [x] 5.2 Render a sample scene contact sheet (`npm run check-scenes -- <sample-script.json> --sheet`) in both `"pbr"` and `"toon"` modes to visually confirm PBR material differentiation, contact shadows, beveled edges, and backward-compatible toon rendering.
