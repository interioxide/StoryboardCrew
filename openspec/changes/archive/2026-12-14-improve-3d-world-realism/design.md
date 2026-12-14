# Design

## Context

See `proposal.md` for motivation and scope. All 3D scene rendering runs inside browser-pure Remotion + Three.js (`remotion/three/`) on CPU-only software WebGL (SwiftShader / headless Chromium) with zero render-time network calls and strict frame determinism (frames can render in any order, so no `Math.random()` or frame-to-frame mutable state). Pure math helpers in `remotion/lib/` must stay React- and DOM-free so Vitest tests in Node can verify them directly.

## Goals / Non-Goals

**Goals:**
- Deliver realistic procedural textures (normal + roughness + multi-tone albedo) and sculpted 3D geometry for mountains, hills, clouds, oceans, rivers, houses, buildings, trees, rocks, islands, roads, and common props.
- Keep CPU render overhead minimal via aggressive geometry/texture caching, modest triangle budgets (~1.5k–3k tris per terrain band), and zero runtime GLSL shader compilation stalls.
- Preserve existing `script.json` schemas, prop footprints (`PROP_FOOTPRINT`), buoyancy (`waterWaveAt`), and legacy `"toon"` mode fallback.

**Non-Goals:**
- Adding external bitmap texture packs, paid assets, or network fetches at render time.
- GPU-only features (ray-marched volumetric clouds, real-time planar mirror reflections, high-res tessellation, or SSR).
- Changing `script.json` schema fields or breaking existing video scripts.

## Decisions

### 1. Deterministic Tileable Noise Engine (`remotion/lib/noise.ts`)
- **Choice:** Implement a self-contained, zero-dependency 2D noise module in `remotion/lib/noise.ts` with periodic integer hashing (`tileValueNoise2D`, `tileFbm2D`, `tileRidged2D`, `tileWorley2D`) and a height-to-tangent-normal helper (`heightfieldToNormalRGBA`).
- **Rationale:** Pure math in `remotion/lib/` runs identically in Node (unit-testable) and browser (texture & geometry generation), guarantees seamless tile wrapping via modulo lattice coordinates, and avoids adding npm dependencies.
- **Alternative considered:** Adding `simplex-noise` or external PNG normal maps. Rejected to avoid non-periodic edge seams, asset bloat, and extra licensing rows.

### 2. Cached Tangent-Space Normal & Roughness DataTextures (`remotion/three/textures.ts`, `remotion/three/materials.tsx`)
- **Choice:** Upgrade `SurfaceMaterial` to bind `normalMap` + `normalScale` (alongside `roughnessMap`) in `"pbr"` mode, generating cached 256×256 `DataTexture`s per `SurfaceMaterialKind` (`wood`, `stone`, `brick`, `metal`, `fabric`, `cloth`, `plaster`, `thatch`, `foliage`, `rock`, `bark`, `roof-tile`, `stucco`, `asphalt`, `snow`, `sand`). Ground planes (`getGroundTextures`) emit paired 512×512 albedo + normal + roughness maps plus a low-frequency tonal variation pass to break up repetition in aerial shots.
- **Rationale:** True tangent-space normal maps produce dramatically crisper directional relief under key/fill/rim lights and PMREM IBL than greyscale bump maps, while 256×256 DataTextures generate in <15ms once per session and cache indefinitely.
- **Alternative considered:** Custom `onBeforeCompile` triplanar shaders. Rejected because custom shader patching is fragile across Three.js upgrades and increases SwiftShader compile time.

### 3. Heightfield Terrain & Slope/Elevation Vertex Shading (`remotion/lib/terrain3d.ts`, `remotion/three/Environments.tsx`)
- **Choice:** Build deterministic heightfield ridge strips (`buildMountainRidgeGeometry`, `buildHillRidgeGeometry`) in `remotion/lib/terrain3d.ts` (returning typed position/normal/color/uv/index arrays) consumed by `MountainRange3D`. Vertex colors blend rock, vegetation, and snow based on normalized elevation and computed `normal.y` slope, paired with the `rock` normal map and 2–3 translucent mist ribbons between depth bands.
- **Rationale:** Pure-math geometry builders are fast to unit-test in Node (checking vertex bounds, finite normals, slope-driven snow/rock colors, and triangle budgets) and keep `Environments.tsx` clean and cached via `useMemo`.
- **Alternative considered:** High-poly sculpted `.glb` mountain meshes. Rejected because procedural ridges adapt automatically to `flora` (`pine`, `temperate`, `tropical`, `arid`) and palette colors without bloating the repo.

### 4. Mood-Lit Multi-Puff Clouds & Layered Sky (`remotion/three/Environments.tsx`, `remotion/three/textures.ts`)
- **Choice:** Replace the 3-sphere unlit cloud triplets with deterministic 8–12 puff flattened-base cumulus clusters using `meshStandardMaterial` (high roughness `0.95`, vertex-colored warm sunlit top / cool shadowed underside derived from `mood.key` and `mood.fill`, no ink outline in PBR mode). Enrich `getSkyGradientTexture()` with horizon Mie glow and subtle high-altitude fBm cirrus streaks.
- **Rationale:** Vertex-shaded + lit soft puff clusters react naturally to `day`, `golden`, `night`, and `noir` moods at negligible CPU cost compared to volumetric raymarching.

### 5. PBR Water, Organic Shoreline Foam & River Embankments (`remotion/three/Water3D.tsx`, `remotion/three/Environments.tsx`)
- **Choice:** In `"pbr"` mode, render `Water3D` with `meshPhysicalMaterial` (`roughness: 0.1`, `clearcoat: 0.75`, `ior: 1.33`, `envMapIntensity: 1.35`) driven by two scrolling tileable water-ripple normal maps (different speeds/scales) and vertex-color shallow-to-deep gradients. Keep `waterWaveAt()` unchanged so boat buoyancy stays synchronized. Replace the flat foam rectangle with a Worley-noise lacy alpha foam texture across 2 staggered lapping bands. Add a `mode?: "ocean" | "river"` prop to `Water3D` so `river-bank` scrolls directionally along X with calmer ripples, and replace the boxy `river-bank` `InkBox` curb with a sloped earth/grass embankment lined with noise-displaced river stones and reed tufts.
- **Rationale:** Dual scrolling normal maps on `meshPhysicalMaterial` with the existing PMREM environment produce realistic sunlit water sparkles and sky reflections on CPU WebGL with minimal extra geometry.

### 6. Architectural Roofs, Wall Textures, Reflective Windows & Common Props (`Environments.tsx`, `Props3D.tsx`)
- **Choice:**
  - Share cached gable/hip roof geometries (`makeGableRoofGeo` / `makeHipRoofGeo`) across `DetailedHouse3D`, `backdrop="town"`, and `prop.type === "house"`, textured with cached procedural `roof-tile`, `shingle`, or `thatch` albedo+normal maps.
  - Add cached procedural architectural wall textures (`getWallMaterialTexture`: stucco with bottom AO weathering, running-bond brick, clapboard siding, woven bamboo, adobe) and reflective recessed window assemblies (dark interior backing + `kind="glass"` pane + night/golden emissive interior card + muntins).
  - Upgrade `PineTree3D`, `DeciduousTree3D`, `tree` prop, wilderness bushes, boulders, and `island` prop using cached noise-displaced geometries with vertical/radial vertex AO and `bark`/`foliage`/`rock` material kinds.
  - Audit `Props3D.tsx` (`ship`, `monument`, `merlion`, `rocket`, `cash-stack` coins, roads) to assign physically accurate `SurfaceMaterial` `kind`s instead of `"matte"`.

## Risks / Trade-offs

- **[Risk] CPU render slowdown from higher-resolution textures or excessive triangle counts** → **Mitigation:** Cap procedural `DataTexture`s at 256×256 (512×512 only for ground/sky), cache all textures and geometries in module-level maps/memos, keep mountain ridge strips under ~2,500 tris each, and disable `castShadow` on distant mountain bands, clouds, and outer aerial rings.
- **[Risk] Visual regression in legacy `"toon"` mode** → **Mitigation:** Gate `normalMap` and physical water/un-inked cloud shading on `shadingMode === "pbr"` so `"toon"` mode stays clean and consistent.
- **[Risk] Ground/road/house silhouette changes clipping nearby actors or props** → **Mitigation:** Keep all prop bounding footprints (`PROP_FOOTPRINT`), `WATER_LAYOUT_METRICS`, and `AerialCommunity3D` hero-stage clearing bounds (`|x| < 5.6, z ∈ [-5.2, +4.8]`) strictly unchanged.
- **[Risk] Overly noisy normal maps creating aliasing flicker in 9:16 mobile video** → **Mitigation:** Enable mipmaps + linear filtering + `anisotropy = 4` on all procedural textures and tune `normalScale` conservatively (`0.35–0.75`).
