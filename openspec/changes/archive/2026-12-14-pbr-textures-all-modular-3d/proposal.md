# Proposal

## Why

While `improve-3d-world-realism` introduced a procedural PBR noise/normal/roughness engine and upgraded landscapes, water, skies, houses, and core props, an audit of `remotion/three/` shows that many modular 3D object systems still bypass PBR textures: `SetPieces.tsx` disables procedural normal/roughness maps whenever a diffuse `matTex` is applied and bypasses `SurfaceMaterial` for metal/glass/water; `SetPiecePartSpec["material"]` does not expose the expanded PBR kinds; `dressing/prims.tsx` disables normal maps when a diffuse map is present; and over 270 meshes across `ExtraProps3D.tsx`, `Animals3D.tsx`, `Crocodile3D.tsx`, `BioProps3D.tsx`, `AnatomyProps3D.tsx`, `Drum3D.tsx`, `Shoe3D.tsx`, `Flag3D.tsx`, `Grain3D.tsx`, `InteriorWindows3D.tsx`, `ElectricFan.tsx`, and `Vehicles3D.tsx` still hardcode raw `<meshToonMaterial>` instead of `SurfaceMaterial`. Unifying every modular 3D object onto `SurfaceMaterial` with accurate PBR kinds and paired normal/roughness maps ensures consistent, realistic, tactile visuals across every scene and every future video.

## What Changes

- **Composable `setPieces` PBR upgrade (`SetPieces.tsx` + `src/script/scriptJson.ts`):**
  - Expand `SetPiecePartSpec["material"]` to include `brick`, `plaster`, `stucco`, `rock`, `bark`, `roof-tile`, `asphalt`, `snow`, `sand`, `foliage`, `ceramic`, and `plastic`.
  - Route all `SetPiecePart` materials (including `metal`, `glass`, `water`) through `SurfaceMaterial` and keep `proceduralMaps={true}` even when a diffuse `matTex` is bound so diffuse patterns and 256×256 tangent-space normal/roughness maps stack together.
  - Upgrade `getProceduralMaterialTex()` to reuse the higher-resolution 256×256 procedural roof/wall textures where applicable.
  - Document the expanded `material` options in `.claude/agents/scene-director.md` and run `npm run sync-agents`.
- **Modular props & vehicles (`ExtraProps3D.tsx`, `Props3D.tsx`, `Desk3D.tsx`, `Vehicles3D.tsx`, `Drum3D.tsx`, `Shoe3D.tsx`, `Flag3D.tsx`, `Grain3D.tsx`, `InteriorWindows3D.tsx`):**
  - Replace all hardcoded `<meshToonMaterial>` calls with `<SurfaceMaterial>` using physically accurate `kind`s (`metal`, `glass`, `wood`, `stone`, `fabric`, `foliage`, `thatch`, `plastic`, `rock`).
  - Replace the remaining `kind="matte"` calls in `Environments.tsx`, `Props3D.tsx`, and `Desk3D.tsx` with accurate surface kinds.
- **Modular dressing (`remotion/three/dressing/`):**
  - Update `prims.tsx` so textured dressing primitives retain procedural normal/roughness relief when a diffuse `map` is bound (opting out only for flat text signage), and migrate `ElectricFan.tsx` from raw `meshToonMaterial` to `SurfaceMaterial` (`metal`/`plastic`).
- **Living & biological modular 3D props (`Animals3D.tsx`, `Crocodile3D.tsx`, `BioProps3D.tsx`, `AnatomyProps3D.tsx`):**
  - Migrate hardcoded `<meshToonMaterial>` calls to `<SurfaceMaterial>` with `fur`, `feather`, `scales`, `stone` (bones/skeletons), `tissue`, and `membrane` kinds so organic PBR normal/roughness/sheen shading applies in PBR mode while preserving `"toon"` fallback.
- **Automated coverage guardrail (`tests/remotion/pbr-coverage.test.ts`):**
  - Add a unit test ensuring modular 3D object components route through `SurfaceMaterial` rather than introducing stray raw `<meshToonMaterial>` calls (allowing only the intentional toon-fallback primitives in `materials.tsx`, `Water3D.tsx`, `Crowd3D.tsx`, and `Vfx3D.tsx`).

## Capabilities

### New Capabilities
- `modular-3d-pbr-coverage`: Unified `SurfaceMaterial` PBR normal/roughness texture coverage across all modular 3D object systems (`setPieces`, `dressing`, `ExtraProps3D`, hero props, vehicles, interior windows, animals, and biological props) plus automated regression enforcement.

### Modified Capabilities
<!-- None — this extends PBR material coverage across modular 3D components without altering existing spec requirements. -->

## Impact

- **Existing videos:** **Yes, existing videos will render differently when re-rendered** — composable `setPieces`, extra props (aircraft, trains, tanks, castles, pyramids, warships), furniture/dressing, flags, drums, shoes, grain, interior window frames, animals, and biological props will display PBR specular/normal/roughness shading in `"pbr"` mode while preserving `"toon"` mode compatibility, geometry silhouettes, and footprints.
- **Schema:** Additive-only expansion of `SetPiecePartSpec["material"]` in `src/script/scriptJson.ts` (100% backward-compatible with all existing `script.json` files).
- **Agent sync & docs:** Updates `.claude/agents/scene-director.md` (followed by `npm run sync-agents`) and `docs/SCRIPT_SYNTAX.md` for the expanded `setPieces` material list.
- **Performance:** All normal/roughness maps are cached once per `SurfaceMaterialKind` in `textures.ts`; zero new per-frame allocations or network calls.
