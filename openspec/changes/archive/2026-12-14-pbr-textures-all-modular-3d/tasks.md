# Tasks

## 1. Composable `setPieces` & Schema Expansion

- [x] 1.1 Expand `SetPiecePartSpec["material"]` in `src/script/scriptJson.ts` to include `brick`, `plaster`, `stucco`, `rock`, `bark`, `roof-tile`, `asphalt`, `snow`, `sand`, `foliage`, `ceramic`, and `plastic`; add schema validation assertions in `tests/script/scene3d.test.ts` (`npx vitest run tests/script/scene3d.test.ts`).
- [x] 1.2 Upgrade `remotion/three/SetPieces.tsx` so all `SetPiecePart` materials (including `metal`, `glass`, `water`) render through `SurfaceMaterial` with stacked procedural diffuse + normal/roughness maps (`proceduralMaps={true}` on textured materials, opting out on `sign`/`screen`/`painting`/`coin`/`seal`), and reuse cached 256×256 architectural textures (`getRoofTexture`, `getBuildingWallTexture`) in `getProceduralMaterialTex()`; verify `npm run typecheck` passes.

## 2. Modular Props, Vehicles, Fixtures & Dressing

- [x] 2.1 Migrate all 44 raw `<meshToonMaterial>` calls in `remotion/three/ExtraProps3D.tsx` and the 2 remaining calls in `remotion/three/Vehicles3D.tsx` to `<SurfaceMaterial>` with physically accurate kinds (`metal`, `glass`, `stone`, `wood`, `fabric`, `plastic`, `rock`); verify `npx vitest run tests/remotion/vehicles.test.ts && npm run typecheck`.
- [x] 2.2 Migrate `remotion/three/dressing/prims.tsx` (preserve procedural normal/roughness maps on non-signage textured dressing) and `remotion/three/dressing/ElectricFan.tsx` (12 raw `<meshToonMaterial>` calls → `<SurfaceMaterial>` `metal`/`plastic`); verify `npx vitest run tests/remotion/dressing.test.ts && npm run typecheck`.
- [x] 2.3 Migrate `Drum3D.tsx`, `Shoe3D.tsx`, `Flag3D.tsx`, `Grain3D.tsx`, and `InteriorWindows3D.tsx` from raw `<meshToonMaterial>` to `<SurfaceMaterial>` with matching kinds (`wood`, `metal`, `fabric`, `foliage`, `stone`); verify `npm run typecheck` passes.

## 3. Living, Biological & Remaining `matte` Cleanup

- [x] 3.1 Migrate `Animals3D.tsx` and `Crocodile3D.tsx` from raw `<meshToonMaterial>` to `<SurfaceMaterial>` (`fur`, `feather`, `scales`, `stone`, `plastic`); verify `npx vitest run tests/remotion/animals.test.ts && npm run typecheck`.
- [x] 3.2 Migrate `BioProps3D.tsx` and `AnatomyProps3D.tsx` from raw `<meshToonMaterial>` to `<SurfaceMaterial>` (`tissue`, `membrane`, `stone`, `metal`); verify `npm run typecheck` passes.
- [x] 3.3 Audit and replace the remaining `kind="matte"` calls in `Environments.tsx`, `Props3D.tsx`, and `Desk3D.tsx` with accurate surface kinds (`foliage`, `bark`, `wood`, `stone`, `metal`, `fabric`, `plaster`, `rock`, `paper`); verify `npm run typecheck` passes.

## 4. Guardrail Test, Docs & Agent Sync

- [x] 4.1 Add `tests/remotion/pbr-coverage.test.ts` verifying zero stray raw `<meshToonMaterial` usages across modular 3D object files in `remotion/three/` (outside the explicit allowlist `materials.tsx`, `Water3D.tsx`, `Crowd3D.tsx`, `Vfx3D.tsx`); verify `npx vitest run tests/remotion/pbr-coverage.test.ts` passes.
- [x] 4.2 Update `.claude/agents/scene-director.md`, `docs/SCRIPT_SYNTAX.md`, and `README.md` (if material kinds are listed) with the expanded `setPieces` material kinds, run `npm run sync-agents`, and verify `npx vitest run tests/agents/` passes.
- [x] 4.3 Run full `npm run typecheck` and `npm test` across the entire repository and verify zero errors and all tests pass.
