# Design

## Context

See `proposal.md` for motivation and the three capability specs (`procedural-pbr-textures`, `cinematic-3d-lighting`, `parametric-3d-shapes`) for observable requirements.

The current Three.js stack renders in a browser context under Remotion (`remotion/three/` + browser-pure math in `remotion/lib/`), with `src/` importing pure math from `remotion/lib/` and `remotion/` using `import type` only from `src/`. All rendering must remain deterministic from frame numbers (no `Math.random()`), offline (zero render-time network calls), open-source, and fast on CPU-only software WebGL. Existing PBR foundations already live in `remotion/lib/materials.ts`, `remotion/three/materials.tsx`, `remotion/three/textures.ts`, `remotion/lib/lighting.ts`, `remotion/lib/bevelGeo.ts`, and `remotion/three/Environments.tsx`.

## Goals / Non-Goals

**Goals:**
- Keep all new texture, lighting, and geometry systems **purely modular and cache-driven** so per-frame CPU overhead stays negligible (textures and geometries built once per cache key and reused).
- Drive surface finish, lighting, and trim **dynamically from existing scene context** (`era`, `weather`, `enclosure`, active camera) and `channels/<id>/style_bible.yaml` `render_flags` so future videos gain realism automatically with zero boilerplate.
- Maintain 100% backward compatibility with existing `script.json` files and `"toon"` shading mode.

**Non-Goals:**
- No custom WebGL GLSL shader rewrites that break Three.js standard/physical shadow/IBL pipelines or require GPU-only extensions.
- No runtime network fetching of textures, HDRIs, or `.glb` models during render.
- No photorealistic raytracing or high-poly (>5k tri) hero meshes that degrade CPU render times.
- No changes to 2D character rigging/art (`Character2D3D.tsx`) or `geoMap` rendering.

## Decisions

### 1. Single-Pass Procedural PBR Texture Bundle (`getSurfacePbrSet`)
- **Decision:** Extend `remotion/three/textures.ts` with a cached `getSurfacePbrSet(kind, finish)` helper that computes the 256×256 procedural heightfield *once* per `(kind, finish)` key and derives:
  - A **neutral white-centered albedo modulation texture** (values ~0.78–1.08 with warm/cool tonal shift and dark crevices) multiplied by `material.color` in Three.js—avoiding caching separate albedo textures per hex color!
  - Paired **tangent-space normal map** (`heightfieldToNormalRGBA`), **roughness map** (modulated by `finish`), and **ambient-occlusion map** (darkened heightfield valleys).
- **Rationale:** Multiplying a neutral-centered albedo variation map by `material.color` keeps the texture cache bounded to `O(kinds × finishes)` (~60 entries max) instead of `O(kinds × colors)`, saving RAM and CPU bake time while giving every colored object synchronized grain, mortar, and crevice shading.
- **Alternative considered:** Baking per-hex-color `CanvasTexture`s (as `SetPieces.tsx` currently does for 4 kinds). Rejected because it duplicates heightfield math, scales poorly with arbitrary hex palettes, and breaks alignment with `DataTexture` normal/roughness maps.

### 2. World-Space UV Normalization via Geometry UV Scaling
- **Decision:** Add a lightweight `scaleBoxUvs(geo, w, h, d, tileMetres)` utility in `remotion/lib/geo/uv.ts` applied when caching procedural geometries (`RoundedBoxGeometry`, beveled extrusions, walls, roofs) rather than cloning materials per object size to mutate `texture.repeat`.
- **Rationale:** Cloning `THREE.Texture` instances per mesh size bloats WebGL texture units and defeats caching. Scaling the geometry's `uv` buffer attribute once at geometry cache time allows all meshes of the same material kind to share a single cached `DataTexture` while displaying true world-space grain/brick density.
- **Alternative considered:** Custom triplanar shader injection via `onBeforeCompile`. Rejected as fragile across Three.js versions and heavier on CPU fragment shading.

### 3. Context-Driven Surface Finish Resolution (`resolveSurfaceFinish`)
- **Decision:** Add a pure function `resolveSurfaceFinish({ kind, era, weatherKind, enclosureType, explicitFinish, wearFlag })` in `remotion/lib/materials.ts` (and pass scene context via `RenderStyleContext` so every nested `SurfaceMaterial` receives it automatically without prop-drilling through 20 components).
- **Mapping:**
  - Explicit `part.finish` always wins.
  - Outdoor (`enclosureType !== "room"`) + `weatherKind === "rain"` → `"wet"` (roughness × 0.45, clearcoat boost, darker porous albedo).
  - `wearFlag > 0` + `era` in `["ancient", "medieval"]` on porous/architectural kinds → `"aged"`; `"early-modern"` → `"worn"`; `"modern"` / `"futuristic"` → `"clean"`.
- **Rationale:** Passing scene finish context through `RenderStyleContext` makes every existing prop, set piece, and dressing component dynamically react to weather and era automatically.

### 4. GLB Material Harmonizer in `normalizeGlbScene`
- **Decision:** Extend `normalizeGlbScene(raw, targetHeightM, { harmonize })` in `remotion/three/Props3D.tsx`:
  - Traverse meshes and, for non-glass `MeshStandardMaterial` / `MeshPhysicalMaterial`, clamp `roughness` into `[0.22, 0.94]`, cap extreme `metalness` slightly when `roughness < 0.15` to prevent black mirror artifacts under procedural PMREM, ensure `envMapIntensity >= 0.85`, and attach a subtle cached procedural micro-roughness map when `material.roughnessMap == null` and `material.map == null`.
- **Rationale:** Keeps external CC0 models visually cohesive with procedural sets without altering author-provided UV textures.

### 5. Camera-Relative Rim Lighting, Expanded Moods & Baked Vertex AO
- **Decision:**
  - **Camera-relative rim:** In `remotion/lib/lighting.ts`, add `cameraRelativeRimPos(camPos, lookAt, elevation)` computing a rim light vector opposite the camera's horizontal forward direction (offset ~25° laterally for modeling separation). Pass `cameraPose` into `Environment3D` and gate with `render_flags.camera_relative_rim` (default `true`).
  - **Key overrides:** Support optional `keyAzimuth` / `keyElevation` on `Scene3dSpec`, converting spherical coordinates to `keyPos` before both directional light placement and PMREM key card baking.
  - **Expanded moods:** Add `overcast`, `candlelit`, `storm`, `clinical`, and `sunset` to `LIGHTING` and `PBR_MOOD_OVERRIDES` in `remotion/lib/lighting.ts` and `Scene3dSchema["lighting"]` in `src/script/scriptJson.ts`.
  - **Baked vertex AO:** Add `applyVerticalVertexAo(geo, minY, maxY, floorStrength, ceilStrength)` in `remotion/lib/geo/vertexAo.ts` applied to procedural room walls, arches, and overhangs, paired with `vertexColors: true` (keeping base color via a `color` tint in `SurfaceMaterial` when `vertexColors` is AO-only—note: Three.js multiplies `material.color * vertexColor`, so `SurfaceMaterial` MUST NOT force `baseColor = "#FFFFFF"` when `aoVertexColors` is used!).
  - **Shape-matched contact shadows:** Add `shape?: "round" | "rect"` to `ContactShadow` and a cached 64×64 deterministic rounded-rectangle SDF alpha texture in `textures.ts`.
  - **Reusable volumetric shafts:** Extract a generalized `LightShafts3D` component (reusing the soft gradient billboard technique from `UnderwaterGodRays3D`) triggered automatically on sunlit indoor windows and night/candlelit practicals, scaled by `practical_glow`.

### 6. Modular Parametric Geometry Kit (`remotion/lib/geo/`) & GLB Auto-Upgrade
- **Decision:** Create a browser- & Node-safe geometry module folder `remotion/lib/geo/` (keeping `bevelGeo.ts` re-exporting for backward compatibility):
  - `chamfer.ts`: Cached `getChamferedCylinderGeometry`, `getChamferedConeGeometry`, `getBeveledStairsGeometry`, `getBeveledRoofGeometry` (using `LatheGeometry` with 2-segment end bevels for cylinders/cones and beveled `ExtrudeGeometry` for stairs/roofs).
  - `latheProfiles.ts`: Named reusable real-world `LatheGeometry` profiles (`vase`, `amphora`, `bottle`, `chalice`, `column`, `turned-leg`, `lamp-shade`, `bowl`, `barrel`) exposed as optional `lathePreset` on `SetPiecePartSchema` when `shape === "lathe"`.
  - `organic.ts`: Deterministic seeded noise displacement (`getOrganicMeshGeometry("cushion" | "sack" | "boulder" | "foliage-clump", size, seed)`) using `tileFbm2D` from `remotion/lib/noise.ts`.
  - `trim.ts`: Procedural room trim layout helper (baseboard, crown molding, doorway/window casing specs) rendered in `Environments.tsx` when `render_flags.architectural_trim` is enabled.
  - **GLB auto-upgrade:** Add a small pure lookup `resolveCatalogModelForKind(kind, catalog)` in `remotion/lib/modelMatch.ts` (using an explicit opt-in mapping + tag match against `assets/models/catalog.json`) so `Props3D` and `dressing` can seamlessly render a matching CC0 `.glb` when present and fall back to procedural geometry otherwise.

## Risks / Trade-offs

- **[Risk] `SurfaceMaterial` sets `baseColor = "#FFFFFF"` when `vertexColors` is true** (line 58 of `materials.tsx`) → **Mitigation:** Introduce a dedicated `aoVertexColors?: boolean` prop (or preserve `color` when `vertexColors` is used for monochrome AO) so colored room walls retain their palette color while multiplying by grayscale vertex AO.
- **[Risk] Camera-relative rim light could cause subtle specular swimming on fast camera whips** → **Mitigation:** Use the damped camera target direction (`lookAt - pos` projected onto XZ) and keep `camera_relative_rim` toggleable in `style_bible.yaml`.
- **[Risk] Extra procedural geometry (chamfers + architectural trim) increasing CPU render time** → **Mitigation:** Keep chamfer bevels to 2 segments, cache every geometry by quantized dimensions, keep trim to simple instanced/batched strips, and gate architectural trim behind `render_flags.architectural_trim`.
- **[Risk] Existing videos changing appearance on re-render** → **Mitigation:** Documented in `proposal.md`; all new `render_flags` have sensible defaults that preserve `"toon"` mode untouched and allow any channel to opt out individually via `channels/<id>/style_bible.yaml`.

## Migration Plan

1. All schema additions (`Scene3dSchema` lighting moods & `keyAzimuth`/`keyElevation`, `SetPiecePartSchema` `finish`/`lathePreset`, `style_bible.yaml` `render_flags`) are strictly additive with backward-compatible defaults.
2. Roll out in three self-contained slices matching the capabilities: (1) PBR texture bundles + UVs + finishes + GLB harmonizer, (2) camera-relative rim + moods + vertex AO + contact shadows + light shafts, (3) parametric geometry kit + room trim + GLB auto-upgrade, followed by agent/doc sync and test verification.
3. Rollback of any individual visual feature requires only flipping its boolean flag in `channels/<id>/style_bible.yaml`.
