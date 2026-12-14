# Tasks

## 1. Schema, Style Bible Flags & Render Context

- [x] 1.1 Add optional `render_flags` (`world_uv_scale`, `camera_relative_rim`, `glb_harmonize`, `architectural_trim`, `surface_wear`) to `src/config/styleBibleTypes.ts`, `remotion/lib/styleBible.ts`, `channels/wizzy-en/style_bible.yaml`, and `channels/kahit-ano-tl/style_bible.yaml`, and verify existing channel configs parse cleanly via `npm test -- tests/config/`.
- [x] 1.2 Extend `Scene3dSchema` and `SetPiecePartSchema` in `src/script/scriptJson.ts` with additive optional fields (`lighting` moods `overcast`, `candlelit`, `storm`, `clinical`, `sunset`; `keyAzimuth`, `keyElevation`; `finish`: `clean | worn | aged | wet`; `lathePreset`), add unit tests in `tests/script/` covering new fields and backward compatibility, and verify with `npm test -- tests/script/`.
- [x] 1.3 Propagate the new `render_flags` and scene context (`era`, `weatherKind`, `enclosureType`) through `RenderStyleContext` in `remotion/three/RenderStyleContext.tsx` and `remotion/three/Scene3D.tsx`, and verify compilation with `npm run typecheck`.

## 2. Unified Procedural PBR Textures, World-Space UVs & GLB Harmonization

- [x] 2.1 Implement `resolveSurfaceFinish` and finish-modulated PBR parameters in `remotion/lib/materials.ts`, add unit tests in `tests/remotion/materials.test.ts` verifying rain→`wet`, historic era→`aged`/`worn`, and explicit part overrides, and verify tests pass.
- [x] 2.2 Implement cached single-pass `getSurfacePbrSet(kind, finish)` in `remotion/three/textures.ts` generating synchronized neutral-centered albedo-variation, normal, roughness, and AO `DataTexture` maps per `(kind, finish)`, and wire `SurfaceMaterial` (`remotion/three/materials.tsx`) to consume them in `"pbr"` mode while preserving `"toon"` fallback and custom `map`s; verify with unit tests in `tests/remotion/`.
- [x] 2.3 Create `remotion/lib/geo/uv.ts` with `scaleBoxUvs` for world-space UV normalization, apply it to cached beveled boxes and `SetPieces` extrusions when `world_uv_scale` is enabled, and verify UV density invariance across differently sized boxes with unit tests in `tests/remotion/`.
- [x] 2.4 Add the material harmonizer to `normalizeGlbScene` in `remotion/three/Props3D.tsx` gated by `render_flags.glb_harmonize` (clamping extreme roughness/metalness and attaching subtle micro-roughness when missing), and verify with unit tests covering glass vs. matte/metal GLB materials.
- [x] 2.5 Update `docs/STYLE_GUIDE.md` and `docs/SCRIPT_SYNTAX.md` to document the new surface `finish` field and material `render_flags`, and confirm links and flag names match `src/config/styleBibleTypes.ts`.

## 3. Motivated Lighting, Expanded Moods & Zero-Cost Grounding

- [x] 3.1 Add `overcast`, `candlelit`, `storm`, `clinical`, and `sunset` presets (and PBR overrides), `cameraRelativeRimPos`, and spherical `keyDirectionFromAngles` to `remotion/lib/lighting.ts`, add unit tests in `tests/remotion/lighting.test.ts` verifying all 10 moods, smooth `blendLightMood`, and camera-relative rim math, and verify tests pass.
- [x] 3.2 Wire camera-relative rim lighting, `keyAzimuth`/`keyElevation` overrides (including PMREM key-card alignment), and mood-specific PMREM rigs in `remotion/three/Environments.tsx` and `remotion/three/Scene3D.tsx`; verify with `npm run typecheck`.
- [x] 3.3 Implement `remotion/lib/geo/vertexAo.ts` (`applyVerticalVertexAo`) and support `aoVertexColors` in `SurfaceMaterial` without discarding base `color`, apply it to procedural room walls/enclosures, and add `shape?: "round" | "rect"` with a cached rounded-rect SDF texture to `remotion/three/ContactShadow.tsx` and `remotion/three/textures.ts`; verify with unit tests in `tests/remotion/`.
- [x] 3.4 Extract a deterministic, reusable `LightShafts3D` component in `remotion/three/` (generalized from `UnderwaterGodRays3D`) and mount it automatically for sunlit indoor windows (`InteriorWindows3D`) and night/candlelit practicals scaled by `practical_glow`; verify determinism and `practical_glow: 0` opt-out in unit tests.

## 4. Parametric Real-World Geometry Kit, Architectural Trim & GLB Auto-Upgrade

- [x] 4.1 Create `remotion/lib/geo/chamfer.ts` (cached chamfered cylinders, chamfered cones, beveled stairs, beveled roofs) and `remotion/lib/geo/latheProfiles.ts` (named real-world lathe presets: `vase`, `amphora`, `bottle`, `chalice`, `column`, `turned-leg`, `lamp-shade`, `bowl`, `barrel`), re-export `getBeveledBoxGeometry` from `remotion/lib/bevelGeo.ts`, and verify non-empty valid normals/UVs and cache hits with unit tests in `tests/remotion/`.
- [x] 4.2 Create `remotion/lib/geo/organic.ts` (`getOrganicMeshGeometry` using deterministic seeded `tileFbm2D` displacement for `cushion`, `sack`, `boulder`, `foliage-clump`) and `remotion/lib/geo/trim.ts` (proportional room baseboard, crown molding, and casing layout helper), wire them into `remotion/three/SetPieces.tsx`, `remotion/three/dressing/prims.tsx`, and `remotion/three/Environments.tsx` (trim gated by `architectural_trim`), and verify determinism and flag gating in unit tests.
- [x] 4.3 Add pure `resolveCatalogModelForKind` in `remotion/lib/modelMatch.ts` and integrate optional semantic GLB catalog auto-upgrade with procedural fallback into `remotion/three/Props3D.tsx` and `remotion/three/dressing/index.tsx`; add unit tests verifying catalog hit vs. clean procedural fallback.
- [x] 4.4 Update `.claude/agents/scene-director.md` with the new lighting moods, `keyAzimuth`/`keyElevation`, `finish`, and `lathePreset` options, run `npm run sync-agents`, and update `README.md` and `docs/ARCHITECTURE.md` with the new `remotion/lib/geo/` modules; verify agent sync tests pass via `npm test -- tests/agents/`.

## 5. Integration & Final Verification

- [x] 5.1 Run `npm run typecheck` and `npm test` and confirm all unit, schema, PBR-coverage, and agent-sync tests pass with zero errors.
- [x] 5.2 Run `npm run -s openspec -- validate modular-3d-realistic-illustration --strict` (or confirm status is complete) and verify all change artifacts pass validation cleanly.
