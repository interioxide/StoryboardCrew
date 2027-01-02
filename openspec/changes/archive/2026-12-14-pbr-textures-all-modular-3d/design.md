# Design

## Context

See `proposal.md` for motivation and audit counts. `SurfaceMaterial` in `remotion/three/materials.tsx` already centralizes `"pbr"` (`MeshStandardMaterial` / `MeshPhysicalMaterial` + cached 256×256 tangent-space normal & roughness maps) and `"toon"` fallback (`MeshToonMaterial`). The remaining work is routing every modular 3D object component through `SurfaceMaterial` with accurate `kind`s and preventing future regressions.

## Goals / Non-Goals

**Goals:**
- Ensure every modular 3D object (`setPieces`, `dressing`, `ExtraProps3D`, `Props3D`, `Desk3D`, `Vehicles3D`, `Drum3D`, `Shoe3D`, `Flag3D`, `Grain3D`, `InteriorWindows3D`, `Animals3D`, `Crocodile3D`, `BioProps3D`, `AnatomyProps3D`) gets full PBR normal/roughness/specular relief in `"pbr"` mode and clean `"toon"` fallback.
- Expand `SetPiecePartSpec["material"]` so authors and `scene-director` can directly pick `brick`, `stucco`, `rock`, `bark`, `roof-tile`, `asphalt`, `snow`, `sand`, `foliage`, `plaster`, `ceramic`, and `plastic`.
- Enforce coverage with an automated static test (`tests/remotion/pbr-coverage.test.ts`).

**Non-Goals:**
- Changing geometry silhouettes, prop footprints (`PROP_FOOTPRINT`), dressing footprints (`DRESSING_FOOTPRINT`), or animation timing.
- Adding new external textures, `.glb` files, or GPU-only passes.
- Modifying `Vfx3D.tsx` particle/glow effects or `Crowd3D.tsx` instanced shaders (already PBR-aware).

## Decisions

### 1. Stack Diffuse Maps + Procedural Normal/Roughness Maps in `SetPieces.tsx` and `dressing/prims.tsx`
- **Choice:** Pass `proceduralMaps={true}` on `SurfaceMaterial` in `SetPieces.tsx` (except on `sign`, `screen`, `painting`, `coin`, `seal` shapes which already manage crisp artwork/bump maps) and in `dressing/prims.tsx` (disabling `proceduralMaps` only when `textTexture` signage is explicitly passed). Route `metal`, `glass`, and `water` in `SetPieces.tsx` through `SurfaceMaterial` instead of raw `<meshStandardMaterial>`.
- **Rationale:** Diffuse albedo patterns (planks, masonry, thatch, weave) and tangent-space normal/roughness maps are complementary — disabling normal maps whenever `map` is present flattens lighting on textured set pieces and furniture.

### 2. Expand `SetPiecePartSpec["material"]` and Upgrade `getProceduralMaterialTex()`
- **Choice:** Add the 12 new kinds (`brick`, `plaster`, `stucco`, `rock`, `bark`, `roof-tile`, `asphalt`, `snow`, `sand`, `foliage`, `ceramic`, `plastic`) to `SetPiecePartSpec["material"]` in `src/script/scriptJson.ts`. In `SetPieces.tsx`, reuse `getRoofTexture` (for `roof-tile`/`thatch`) and `getBuildingWallTexture` (for `brick`/`stucco`/`wood`) so set pieces share the same cached 256×256 architectural textures as `Environments.tsx`.
- **Rationale:** Keeps texture memory low via shared caches and gives `scene-director` full access to realistic building/landscape materials when composing custom set pieces.

### 3. Systematic Migration of Raw `<meshToonMaterial>` Components to `<SurfaceMaterial>`
- **Choice:** Replace raw `<meshToonMaterial gradientMap={toonGradient(3)} ... />` calls in batches by domain:
  1. `ExtraProps3D.tsx` + `Vehicles3D.tsx` + `ElectricFan.tsx` (`metal`, `glass`, `plastic`, `stone`, `wood`, `fabric`, `rock`)
  2. `Drum3D.tsx`, `Shoe3D.tsx`, `Flag3D.tsx`, `Grain3D.tsx`, `InteriorWindows3D.tsx` (`wood`, `metal`, `fabric`, `foliage`, `stone`)
  3. `Animals3D.tsx`, `Crocodile3D.tsx`, `BioProps3D.tsx`, `AnatomyProps3D.tsx` (`fur`, `feather`, `scales`, `stone`, `tissue`, `membrane`)
  4. Remaining `kind="matte"` cleanup in `Environments.tsx`, `Props3D.tsx`, and `Desk3D.tsx`.
- **Rationale:** `SurfaceMaterial` already handles both `"pbr"` and `"toon"` modes identically, so migrating eliminates duplicated toon boilerplate while lighting every prop consistently with scene IBL and key/fill/rim lights.

### 4. Automated Coverage Guardrail (`tests/remotion/pbr-coverage.test.ts`)
- **Choice:** Add a fast Vitest test that scans `remotion/three/**/*.tsx` and asserts zero occurrences of `<meshToonMaterial` outside an explicit allowlist (`materials.tsx`, `Water3D.tsx`, `Crowd3D.tsx`, `Vfx3D.tsx`).
- **Rationale:** Prevents future prop additions from accidentally bypassing PBR textures.

## Risks / Trade-offs

- **[Risk] Organic/animal albedo textures (`getOrganicTexture`) looking too bumpy if combined with strong normal maps** → **Mitigation:** Tune `normalScale` conservatively (`0.35–0.5`) on `fur`, `feather`, `scales`, `tissue` in `MATERIAL_PRESETS` (already `0.35–0.5`).
- **[Risk] Bright or emissive parts (lights, eyes, screens, gauges) accidentally getting normal-mapped** → **Mitigation:** Keep `proceduralMaps={false}` on emissive/flat indicator meshes and `meshBasicMaterial` eyes/glows.
- **[Risk] Stale generated agent copies after updating `.claude/agents/scene-director.md`** → **Mitigation:** Run `npm run sync-agents` and verify `tests/agents/agent-files.test.ts` passes.
