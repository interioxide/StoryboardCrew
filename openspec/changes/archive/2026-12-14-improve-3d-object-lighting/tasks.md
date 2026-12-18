# Tasks

## 1. Pure Lighting Math, Shadow Frustum & PBR Presets

- [x] 1.1 Refine `PBR_MOOD_OVERRIDES` in `remotion/lib/lighting.ts` for stronger key-to-fill contrast, warm/cool separation, mood-appropriate `envIntensity`, and lighter PBR `grade.opacity` (keeping toon mode untouched), and add `shadowFrustumFor({ isShowcase, isRoom, isAerial, focusPoint })` with texel-snapped centering; verify with unit tests in `tests/remotion/lighting.test.ts` covering all 5 moods, `blendLightMood`, and showcase/room/aerial shadow frustums.
- [x] 1.2 Extend `PbrPreset` and `MATERIAL_PRESETS` in `remotion/lib/materials.ts` with calibrated optional physical fields (`clearcoat`, `clearcoatRoughness`, `sheen`, `sheenRoughness`, `ior`) for glazed/reflective (`ceramic`, `glass`, `water`, `plastic`, `metal`) and textile (`fabric`, `cloth`, `fur`) kinds; verify with unit tests in `tests/remotion/materials.test.ts` confirming physical accents are set only on intended kinds and matte kinds remain non-glossy.

## 2. Procedural Mood PMREM IBL & Adaptive Light Rig

- [x] 2.1 Replace the static `RoomEnvironment` in `MoodEnvironment` (`remotion/three/Environments.tsx`) with a cached, deterministic procedural environment builder (`outdoor`, `indoor`, `space`, `underwater`) driven by the active mood's sky gradient, key tint/direction, and ground bounce; verify with `npm run typecheck` and confirm zero network/asset dependencies and proper texture disposal.
- [x] 2.2 Wire `shadowFrustumFor` and indoor light motivation into `Environment3D` (`remotion/three/Environments.tsx`), switch `<ThreeCanvas>` in `remotion/three/Scene3D.tsx` to `shadows="soft"`, add the subtle PBR showcase rim/kicker light when `isShowcaseShot` is true, and ensure `Scene3D.tsx` reads the PBR-aware `grade` from `moodFor(..., renderStyle.shadingMode)` / `blendLightMood(..., renderStyle.shadingMode)`; verify with `npm run typecheck`.
- [x] 2.3 Audit `remotion/three/Props3D.tsx`, `remotion/three/SetPieces.tsx`, and `remotion/three/dressing/` so grounded tabletops, floors, and solid prop meshes consistently set `receiveShadow`; verify with `npm run typecheck` and grep check confirming key tabletop/floor meshes receive shadows.

## 3. Physical Surface Material Response

- [x] 3.1 Update `SurfaceMaterial` in `remotion/three/materials.tsx` to render `<meshPhysicalMaterial>` in `"pbr"` mode when the material preset defines `clearcoat` or `sheen`, keeping `<meshStandardMaterial>` for matte PBR kinds and `<meshToonMaterial>` unchanged in `"toon"` mode; verify with `npm run typecheck` and unit tests confirming preset-to-material behavior.

## 4. Opt-in Crevice Ambient Occlusion (`render_flags`) & Docs

- [x] 4.1 Add `ambient_occlusion` (default `false`) and `ao_intensity` (default `0.45`, `0..1.5`) to `render_flags` in `src/config/styleBibleTypes.ts`, `remotion/lib/styleBible.ts`, `channels/wizzy-en/style_bible.yaml`, and `channels/kahit-ano-tl/style_bible.yaml`; verify with style-bible schema tests (`npm test`).
- [x] 4.2 Wire `ambientOcclusion` and `aoIntensity` from `remotion/Short.tsx` → `remotion/three/Scene3D.tsx` → `remotion/three/PostFx.tsx`, instantiating a half-resolution Three.js `GTAOPass` after `RenderPass` only when `ambientOcclusion` is enabled (and disposing cleanly on unmount); verify with `npm run typecheck` and a check that `PostFx` remains a no-op when `ambient_occlusion` is `false`.
- [x] 4.3 Document the upgraded PBR lighting pipeline and new `render_flags` (`ambient_occlusion`, `ao_intensity`) in `docs/STYLE_GUIDE.md`, `docs/ARCHITECTURE.md`, and `README.md`; verify links and flag names match `channels/<id>/style_bible.yaml`.

## 5. Verification

- [x] 5.1 Run `npm run typecheck` and `npm test` and confirm all test suites pass with zero errors.
- [x] 5.2 Visually verify the upgraded lighting across day, golden, night, and indoor/showcase scenes by rendering a contact sheet with `npm run check-scenes -- <existing-script.json> --sheet` (if a local video script is available) and confirming crisp grounded shadows, mood-accurate reflections, and legible 2D characters.
