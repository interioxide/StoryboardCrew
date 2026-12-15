# Tasks

## 1. Schema & Parametric Geometry Presets

- [x] 1.1 Extend `LATHE_PRESETS`, `ORGANIC_PRESETS`, `SET_PIECE_SHAPES`, and `SurfaceMaterialKind` in `src/script/scriptJson.ts` and `remotion/lib/materials.ts` with culinary/tabletop presets (`plate`, `cup`, `jar`, `pot`, `flask`, `mortar`, `pestle`; `fruit-curved`, `food-mound`, `loaf`, `pastry`), compound small-object shapes (`utensil-spoon`, `utensil-fork`, `utensil-knife`, `utensil-ladle`, `utensil-chopsticks`, `food-banana-bunch`, `food-plate-meal`, `cookware-pot`, `tableware-mug`, `bottle-labeled`, `dropper-vial`, `mortar-pestle`, `woven-tray`), and culinary PBR surface kinds (`terracotta`, `ceramic-glazed`, `wicker`, `food-grain`, `food-baked`, `food-fruit`, `food-sauce`, `brushed-metal`); verify schema parsing passes in `tests/script/scene3d.test.ts`
- [x] 1.2 Implement the new lathe profiles in `remotion/lib/geo/latheProfiles.ts` and deterministic organic food builders in `remotion/lib/geo/organic.ts`; add unit tests verifying non-empty valid geometry, outward normals, caching, and determinism across calls (`npx vitest run tests/remotion/pbr-textures.test.ts tests/remotion/materials.test.ts`)

## 2. Culinary & Small-Object Procedural PBR Textures

- [x] 2.1 Add material presets (`roughness`, `metalness`, clearcoat/specular tuning, finish modulation) for `terracotta`, `ceramic-glazed`, `wicker`, `food-grain`, `food-baked`, `food-fruit`, `food-sauce`, and `brushed-metal` in `remotion/lib/materials.ts`, and verify preset bounds and toon fallback in `tests/remotion/materials.test.ts`
- [x] 2.2 Implement cached, deterministic `256×256` procedural albedo-variation, tangent-space normal, and roughness maps for all 8 new surface kinds in `remotion/three/textures.ts` using `remotion/lib/noise.ts`; add unit tests in `tests/remotion/textures.test.ts` confirming non-flat maps, seamless caching, and determinism

## 3. Compound Multi-Part Food, Utensil & Small-Object Builders

- [x] 3.1 Create `remotion/three/SmallObjects3D.tsx` with bottom-grounded (`y = 0`) multi-part procedural builders for foods (`food-banana-bunch`, `food-plate-meal`), utensils (`utensil-spoon`, `utensil-fork`, `utensil-knife`, `utensil-ladle`, `utensil-chopsticks`), and tableware/labware (`cookware-pot`, `tableware-mug`, `bottle-labeled`, `dropper-vial`, `mortar-pestle`, `woven-tray`), supporting `color`, `secondaryColor`, `material`, `finish`, and `inkOutline`; verify grounded `y = 0` bounds and deterministic geometry in a new `tests/remotion/small-objects.test.ts`
- [x] 3.2 Wire `SmallObjects3D` dispatch and semantic CC0 `.glb` auto-upgrade fallback (`remotion/lib/modelMatch.ts`) into `remotion/three/SetPieces.tsx`, and verify tabletop seating (`remotion/lib/setPieceGround.ts`) keeps both centered primitives and bottom-grounded small objects flush on supporting surfaces in `tests/remotion/setpiece-ground.test.ts`
- [x] 3.3 Add `validate` warnings in `src/script/checks.ts` when small tabletop vessels are placed below a supporting tabletop slab without grounded builders, and verify with unit tests in `tests/script/checks.test.ts`

## 4. Agent Instructions & Documentation

- [x] 4.1 Update `.claude/agents/art-director.md` and `.claude/agents/scene-director.md` with the new food, utensil, tableware, lathe/organic presets, and culinary PBR surface kinds, then run `npm run sync-agents` and verify `tests/agents/agent-files.test.ts` passes
- [x] 4.2 Update `docs/ARCHITECTURE.md`, `docs/SCRIPT_SYNTAX.md`, and `README.md` to document the new small-object/food shapes, presets, and culinary PBR materials, and verify `tests/agents/architecture-doc.test.ts` passes

## 5. Final Verification

- [x] 5.1 Run `npm run typecheck` and `npm test` and confirm zero errors or test failures
