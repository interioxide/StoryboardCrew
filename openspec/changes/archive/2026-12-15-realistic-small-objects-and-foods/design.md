# Design

## Context

See `proposal.md` for motivation. The 3D renderer (`remotion/three/SetPieces.tsx`) currently builds composable `setPieces` from basic primitives (`box`, `rounded-box`, `cylinder`, `sphere`, `capsule`, `dome`), 9 `LATHE_PRESETS` (`remotion/lib/geo/latheProfiles.ts`), and 4 `ORGANIC_PRESETS` (`remotion/lib/geo/organic.ts`), shaded by `SurfaceMaterial` (`remotion/three/materials.tsx`) using procedural PBR texture bundles in `remotion/three/textures.ts`.

All rendering must stay deterministic (no `Math.random()`), offline (zero render-time network calls), free/OSS, and CPU-only friendly per `AGENTS.md` and `channels/<id>/style_bible.yaml`. Note that `remotion/lib/setPieceGround.ts` already provides tabletop surface-seating math (`computeTabletopSetPieceLifts`) wired into `SetPieces.tsx`.

## Goals / Non-Goals

**Goals:**
- Make foods, utensils, cookware, and small tabletop items immediately recognizable in `MS`, `CU`, and `ECU` (`macro-prop-orbit`) shots with realistic curved silhouettes, distinct sub-parts (handles, rims, lids, labels, stems, liquid), and micro-scale tactile textures.
- Keep `script.json` concise: one `setPiece` part (or compact preset) should produce a complete multi-part utensil, dish, or food item rather than 8–12 hand-positioned raw primitives.
- Guarantee bottom-grounded resting bounds (`y = 0` at base) on all new small-object shapes and automatic tabletop seating for centered primitives.
- Preserve fast CPU-only render times via geometry/texture caching and low-to-medium triangle counts (~150–600 tris per small object).

**Non-Goals:**
- Photorealistic high-poly food scanning, subsurface scattering shaders, or GPU-only fluid/crumb simulations.
- Bundling large paid or unverified 3D asset packs into the repository (CC0 `.glb` upgrades remain opt-in through `assets/models/catalog.json` + `assets/LICENSES.csv`).
- Modifying existing character rig anatomy or non-tabletop architectural props.

## Decisions

### 1. Three-tier small-object architecture: Presets + Compound Builders + Optional GLB Upgrade
- **Decision:** Combine three complementary layers:
  1. **Expanded `LATHE_PRESETS` & `ORGANIC_PRESETS`** in `remotion/lib/geo/latheProfiles.ts` and `remotion/lib/geo/organic.ts` (`plate`, `cup`, `jar`, `pot`, `flask`, `mortar`, `pestle`; `fruit-curved`, `food-mound`, `loaf`, `pastry`) for single-mesh revolved/organic shapes.
  2. **Compound multi-part procedural builders** (`remotion/three/SmallObjects3D.tsx`, dispatched from `SetPieces.tsx` via new `SET_PIECE_SHAPES` entries or a dedicated `smallObject` / named shape set such as `utensil-spoon`, `utensil-fork`, `utensil-knife`, `utensil-ladle`, `utensil-chopsticks`, `food-banana-bunch`, `food-plate-meal`, `cookware-pot`, `tableware-mug`, `bottle-labeled`, `dropper-vial`, `mortar-pestle`, `woven-tray`) that assemble grounded multi-part sub-meshes (handles, rims, liquid, label, lid, stems) from cached geometries.
  3. **Optional semantic `.glb` auto-upgrade** via `remotion/lib/modelMatch.ts` + `assets/models/catalog.json` when a CC0 model is installed locally, with automatic fallback to the procedural builder.
- **Why over pure GLB-only:** Relying only on external `.glb` files breaks offline/out-of-the-box rendering for uncommon regional foods (e.g. *saba* bananas, *palayok* clay pots, *darak* cookies) and prevents dynamic color/fill customization (`color`, `secondaryColor`, `animate.colorShift`).
- **Why over raw primitives in `script.json`:** Having AI agents hand-assemble spoons, forks, curved bananas, and lidded pots from `box`/`cylinder`/`capsule` leads to floating caps, pill-shaped fruit, and bloated `script.json` files.

### 2. Micro-scale procedural PBR textures in `remotion/three/textures.ts` & `remotion/lib/materials.ts`
- **Decision:** Add 8 new `SurfaceMaterialKind` values (`terracotta`, `ceramic-glazed`, `wicker`, `food-grain`, `food-baked`, `food-fruit`, `food-sauce`, `brushed-metal`) generated deterministically from the existing tileable noise primitives (`remotion/lib/noise.ts` — value, fBm, Worley cellular) at `256×256` resolution and cached per kind:
  - `food-grain`: high-frequency Worley cellular rice/grain bump + subtle warm specular speckles.
  - `food-baked`: porous crust cellular normal + toasted edge darkening albedo variation.
  - `food-fruit`: fine organic pores/fibers + natural satin roughness (`0.42–0.58`).
  - `food-sauce`: low-roughness glossy liquid finish (`0.12–0.22`) with subtle micro-ripple normal.
  - `terracotta`: porous unglazed clay grain + subtle wheel-thrown horizontal striations (`roughness ~0.82`).
  - `ceramic-glazed`: smooth low-roughness porcelain glaze (`0.14–0.24`) with subtle kiln speckle.
  - `wicker`: deterministic cross-hatched woven rattan/bamboo normal + crevice AO darkening.
  - `brushed-metal`: directional anisotropic-like horizontal brush streaks for stainless cutlery and cookware (`metalness ~0.85, roughness ~0.26`).
- **Alternative considered:** Bundling PNG textures for each food/utensil material. Rejected because procedural `256×256` generation keeps the repo lightweight, avoids licensing overhead, works with any base `color`, and caches once per render session.

### 3. Bottom-grounded `y = 0` convention + automatic tabletop seating
- **Decision:** Every new compound builder in `SmallObjects3D.tsx` builds its sub-meshes in `y ∈ [0, h]` so `pos: [x, surfaceY, z]` seats cleanly with zero offset math. For existing centered primitives (`lathe`, `cylinder`, `box`, `sphere`), `computeTabletopSetPieceLifts` in `remotion/lib/setPieceGround.ts` remains the safety net in `SetPieces.tsx`, and we also add a `validate` warning in `src/script/checks.ts` when a `setPiece` part is placed below a supporting tabletop without relying on grounded builders.
- **Alternative considered:** Shifting `LATHE_PROFILE_CURVES` from `[-0.5, 0.5]` to `[0, 1]`. Rejected because it would shift existing `lathe` props in legacy scenes that already manually added `+h/2` to `part.pos[1]`.

### 4. Schema & Agent Discovery
- **Decision:** Register all new shapes, `LATHE_PRESETS`, `ORGANIC_PRESETS`, and `SurfaceMaterialKind` values in `src/script/scriptJson.ts` (and `remotion/lib/materials.ts`), document them concisely in `.claude/agents/art-director.md` and `.claude/agents/scene-director.md`, and run `npm run sync-agents` so every agent immediately prefers realistic food/utensil/small-object shapes over pill/box approximations.

## Risks / Trade-offs

- **[CPU render overhead from extra small-object meshes & textures]** → Mitigation: Cache every procedural geometry and `256×256` PBR texture map by quantized key; keep compound small objects under ~400–600 triangles and bypass PBR texture generation in `"toon"` mode.
- **[Visual mismatch between stylized 2D characters and overly realistic 3D props]** → Mitigation: Keep proportions slightly chunky/readable at mobile `9:16` scale, apply the channel's `inkOutline` toggle and `shading_mode` (`pbr` vs `toon`), and harmonize roughness/saturation with `channels/<id>/style_bible.yaml`.
- **[Tabletop lift edge cases (e.g., intentionally recessed items like a bowl inside a sink)]** → Mitigation: Only lift elevated pieces (`pos[1] ∈ [0.15, 1.85]`) positioned over flat supporting tabletop slabs (`SUPPORT_SURFACE_NAME` or wide horizontal slabs), and never lift pieces named as hanging/wall items or floor furniture.
