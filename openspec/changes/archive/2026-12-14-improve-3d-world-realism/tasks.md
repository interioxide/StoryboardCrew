# Tasks

## 1. Procedural Noise & PBR Texture Engine

- [x] 1.1 Create `remotion/lib/noise.ts` with deterministic tileable 2D value noise, fBm, ridged multifractal, Worley cellular noise, and `heightfieldToNormalRGBA`; add `tests/remotion/noise.test.ts` verifying determinism, value ranges, seamless periodic wrapping, and unit-length tangent normals (`npx vitest run tests/remotion/noise.test.ts`).
- [x] 1.2 Extend `SurfaceMaterialKind` and `MATERIAL_PRESETS` in `remotion/lib/materials.ts` with `rock`, `bark`, `roof-tile`, `stucco`, `asphalt`, `snow`, and `sand`, and add `normalScale` tuning; update `tests/remotion/materials.test.ts` (or create if absent) to verify every kind resolves valid PBR presets (`npx vitest run tests/remotion/`).
- [x] 1.3 Upgrade `remotion/three/textures.ts` and `remotion/three/materials.tsx` so `SurfaceMaterial` binds cached 256×256 tangent-space `normalMap` and `roughnessMap` DataTextures in `"pbr"` mode (preserving `"toon"` fallback), and upgrade `getGroundTextures()` with true normal/roughness maps and low-frequency anti-tiling macro variation; verify `tests/remotion/textures.test.ts` passes (`npx vitest run tests/remotion/textures.test.ts`).

## 2. Mountains, Hills, Valley Mist & Layered Sky / Clouds

- [x] 2.1 Create `remotion/lib/terrain3d.ts` with pure-math builders for ridged alpine mountain strips, rolling temperate/tropical hill ridges, and slope/elevation-based vertex colors (rock cliffs, vegetated slopes, slope-biased snowline); add `tests/remotion/terrain3d.test.ts` verifying vertex bounds, finite normals, triangle budgets, and slope-driven color transitions (`npx vitest run tests/remotion/terrain3d.test.ts`).
- [x] 2.2 Upgrade `MountainRange3D` in `remotion/three/Environments.tsx` to render cached heightfield ridge meshes with `rock` normal maps, elevation/slope vertex colors, and translucent atmospheric valley mist bands between depth layers; verify `npm run typecheck` passes.
- [x] 2.3 Upgrade outdoor clouds and `getSkyGradientTexture()` in `remotion/three/Environments.tsx` and `remotion/three/textures.ts` with sculpted 8–12 puff flat-bottomed cumulus clusters shaded by `mood.key`/`mood.fill` (no ink outline in PBR mode), horizon Mie glow, and subtle high-altitude cirrus streaks; verify `npm run typecheck` passes.

## 3. Reflective PBR Ocean, Organic Shoreline Foam & River Embankments

- [x] 3.1 Upgrade `remotion/three/Water3D.tsx` to render `meshPhysicalMaterial` in `"pbr"` mode with dual scrolling procedural water normal maps, shallow-to-deep vertex colors, Worley-noise scalloped shoreline foam bands, and a `mode?: "ocean" | "river"` prop while keeping `waterWaveAt()` buoyancy intact; add/update unit tests in `tests/remotion/water3d.test.ts` verifying buoyancy and normal/foam helpers (`npx vitest run tests/remotion/water3d.test.ts`).
- [x] 3.2 Update `river-bank` and `ocean-front` in `remotion/three/Environments.tsx` to pass `mode="river"` for rivers, add a wet-sand shoreline strip on `ocean-front`, and replace the boxy `river-bank` `InkBox` curb with a sloped natural embankment lined with sculpted river stones and reed tufts; verify `npm run typecheck` passes.

## 4. Houses, Buildings, Towns & Weathered Roads

- [x] 4.1 Add cached procedural architectural roof (`roof-tile`, `shingle`, `thatch`) and wall (`stucco`, `brick`, `siding`, `bamboo`, `adobe`) albedo+normal textures and a reusable `Window3D` recessed reflective glass assembly (daytime sky reflection, night/golden warm emissive glow behind muntins) in `remotion/three/textures.ts` and `remotion/three/Environments.tsx`; verify `npx vitest run tests/remotion/textures.test.ts`.
- [x] 4.2 Upgrade `DetailedHouse3D`, `backdrop="town"` (modern, tropical, arid, temperate), `AerialCommunity3D` colonial/pre-colonial houses, and hero `house`/`building` props in `remotion/three/Environments.tsx` and `remotion/three/Props3D.tsx` to use pitched gable/hip roofs, architectural wall/roof textures, and recessed reflective windows without altering building footprints; verify `npx vitest run tests/remotion/`.
- [x] 4.3 Upgrade outdoor road strips (`ground.road`) and community streets in `remotion/three/Environments.tsx` with weathered `asphalt` / `cobble` textures, subtle lane wear, and textured concrete curbs while keeping horizon-continuous spans (`ROAD_HORIZON_SPAN`) intact; verify `npm run typecheck` passes.

## 5. Trees, Bushes, Rocks, Island & Common Prop Materials

- [x] 5.1 Add deterministic noise-displaced foliage canopy (with vertical/radial vertex AO), scalloped pine bough, boulder (with upward-facing moss tint), and sculpted beach-and-ridge island geometry builders to `remotion/lib/terrain3d.ts` with unit tests in `tests/remotion/terrain3d.test.ts` (`npx vitest run tests/remotion/terrain3d.test.ts`).
- [x] 5.2 Upgrade `PineTree3D`, `DeciduousTree3D`, wilderness bushes/boulders in `remotion/three/Environments.tsx`, and `tree`, `island`, `ship`, `monument`, `merlion`, `rocket`, and `cash-stack` coin materials in `remotion/three/Props3D.tsx` to use the sculpted geometries and physically accurate `SurfaceMaterial` `kind`s (`bark`, `foliage`, `rock`, `wood`, `metal`, `stone`, `fabric`, `sand`); verify `npm run typecheck` passes.

## 6. Documentation & Full Verification

- [x] 6.1 Update `docs/ARCHITECTURE.md` (and `docs/STYLE_GUIDE.md` if surface kinds are listed there) to document `remotion/lib/noise.ts`, `remotion/lib/terrain3d.ts`, and the expanded PBR world materials; verify `npx vitest run tests/agents/architecture-doc.test.ts` passes.
- [x] 6.2 Run full `npm run typecheck` and `npm test` across the entire repository and verify zero type errors and all tests pass.
