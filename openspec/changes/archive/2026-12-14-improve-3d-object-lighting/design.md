# Design

## Context

See `proposal.md` for motivation and scope. Today, 3D lighting lives across four places:
- `remotion/lib/lighting.ts` — mood presets (`LIGHTING`, `PBR_MOOD_OVERRIDES`), blending (`blendLightMood`), and 2D character rim helper (`rimLight`).
- `remotion/three/Environments.tsx` — `MoodEnvironment` (bakes a single `RoomEnvironment` PMREM texture), `hemisphereLight`, key/fill/rim `directionalLight`s, and a fixed `±18m` key shadow frustum.
- `remotion/three/Scene3D.tsx` — mounts `<ThreeCanvas shadows="percentage">`, passes `postFx` and `renderStyle`, and overlays a full-frame CSS `<div>` using `mood.grade`.
- `remotion/three/materials.tsx` & `remotion/lib/materials.ts` — `SurfaceMaterial` renders `meshStandardMaterial` in PBR mode or `meshToonMaterial` in toon mode.
- `remotion/three/PostFx.tsx` — `EffectComposer` with `RenderPass` → `BokehPass` → `UnrealBloomPass` → `OutputPass`.

Constraints (per `AGENTS.md` and `channels/<id>/style_bible.yaml`):
- 100% free/OSS, offline at render time (no HDRI downloads or external APIs).
- Deterministic per frame (Remotion renders frames out of order).
- `remotion/` may only `import type` from `src/`; pure math helpers in `remotion/lib/` must remain free of React/browser APIs so Node tests can import them directly.
- CPU-only render friendly: default render cost must stay essentially flat; any heavier post pass must be gated behind `render_flags`.

## Goals / Non-Goals

**Goals:**
- Make 3D objects (procedural props, furniture, set pieces, and `.glb` models) look solidly grounded, richly sculpted, and naturally integrated into each mood and enclosure.
- Keep default CPU render time within ~5% of current performance by doing the heavy lifting in one-time cached PMREM generation, tighter shadow frustums, and rebalanced light/material parameters.
- Preserve full backward compatibility for existing `script.json` files and `"toon"` shading mode.

**Non-Goals:**
- Real-time ray tracing, path tracing, or downloading external `.hdr`/`.exr` environment maps.
- Changing 2D articulated character shading (`Character2D3D.tsx`) beyond ensuring they stay legible against the upgraded 3D lighting.
- Adding new `script.json` schema fields for per-object lights (existing `lighting`, `lightingTo`, `enclosure`, and `practicals` fields already carry all needed intent).

## Decisions

### 1. Procedural Mood- and Enclosure-Aware PMREM IBL
- **Decision:** Replace `new RoomEnvironment()` in `MoodEnvironment` with a small, deterministic procedural environment builder (`buildProceduralEnvScene(mood, kind)` where `kind` is `"outdoor" | "indoor" | "space" | "underwater"`), baked once via `THREE.PMREMGenerator` and cached in a module-level `Map<string, THREE.Texture>` keyed by `${moodKey}:${kind}` (or quantized mood bucket during `lightingTo` transitions to avoid per-frame PMREM rebaking).
- **How the procedural light-box is constructed:**
  - *Outdoor:* Back-side sphere with vertical sky-zenith → sky-horizon → ground-bounce gradient, plus an emissive sun/moon disc positioned along `mood.keyPos` and a soft opposite-side fill card.
  - *Indoor (`room` / vehicle interior):* Warm dark floor plane, muted ceiling bounce card, two soft emissive window light cards on the key side, and a low cool fill bounce card opposite.
  - *Space / Underwater:* Deep dome tint with a focused overhead/sunward caustic or starlight hotspot.
- **Why over alternatives:** External `.hdr` files add repo bloat, licensing overhead, and don't adapt to custom `envPalette` or `lightingTo` blends. A procedural PMREM scene is ~60 lines of Three.js, zero bytes of assets, 100% offline, and bakes in <5 ms once per mood.

### 2. Dynamic Shadow Frustum & Soft Shadows
- **Decision:**
  - Extract a pure helper `shadowFrustumFor({ isShowcase, isRoom, isAerial, focusPoint })` in `remotion/lib/lighting.ts` returning `{ halfSize, near, far, bias, normalBias, radius, center }`:
    - Showcase / ECU (`prop-ecu`, `macro-prop-orbit`, `object-dive`, `focusSetPiece`, `focusDressing`): `halfSize = 5`, `normalBias = 0.008`, centered near camera `lookAt` XZ.
    - Indoor room / standard character shot: `halfSize = 9`, `normalBias = 0.012`, centered at `[0, 0, 0]`.
    - Aerial shots (`AERIAL_INFRA_CAMERAS`): `halfSize = 18`, `normalBias = 0.02`, centered at `[0, 0, 0]`.
  - Switch `<ThreeCanvas shadows="soft">` (`THREE.PCFSoftShadowMap`) instead of `"percentage"` (`PCFShadowMap`) so shadows have smooth, natural penumbras without hard pixel stairs.
  - Audit `Props3D.tsx`, `SetPieces.tsx`, and `dressing/` meshes to ensure tabletops, floors, and solid surfaces have `receiveShadow` enabled.
- **Why over alternatives:** Cascaded Shadow Maps (CSM) add multiple shadow render passes per frame and hurt CPU render times. A single `2048×2048` shadow map with a shot-aware frustum gives 4×–13× higher texel density on close-ups and rooms at **zero** extra render cost.

### 3. Rebalanced PBR Light Ratios, Indoor Motivation & Lighter CSS Grade
- **Decision:**
  - Tune `PBR_MOOD_OVERRIDES` in `remotion/lib/lighting.ts` for stronger key-to-fill contrast (slightly lower `ambientIntensity` and `fillIntensity`, stronger `keyIntensity` and `rimIntensity`, higher `envIntensity` now that the PMREM map is mood-tinted rather than white).
  - Add a PBR-specific `gradeOpacity` multiplier (e.g. ~0.35× of toon grade opacity, or explicit PBR grade values in `PBR_MOOD_OVERRIDES`) so `night`/`noir`/`dramatic` rely on 3D lighting + PMREM tint instead of a heavy CSS `multiply` overlay that crushes speculars.
  - When `isShowcaseShot` is true in PBR mode, add a subtle camera-opposite rim/kicker directional light (non-shadow-casting) so hero objects have clean specular edge definition from any orbit angle.
  - When `isRoom` is true, slightly attenuate the hemisphere sky intensity and bias the key light toward the room's window side so interior objects feel naturally lit from inside the space.
- **Why over alternatives:** Purely raising exposure without reducing the CSS `multiply` overlay washes out midtones while keeping highlights dull. Shifting color mood into the actual 3D lights and IBL lets ACES Filmic tone mapping roll off bright speculars naturally.

### 4. Physical Material Accents (`MeshPhysicalMaterial`)
- **Decision:** Extend `PbrPreset` in `remotion/lib/materials.ts` with optional physical fields (`clearcoat`, `clearcoatRoughness`, `sheen`, `sheenRoughness`, `ior`). In `remotion/three/materials.tsx`:
  - Render `<meshPhysicalMaterial>` only when `shadingMode === "pbr"` AND the material kind defines `clearcoat` or `sheen` (`ceramic`, `glass`, `water`, `plastic`, `metal`, `fabric`, `cloth`, `fur`).
  - Keep `<meshStandardMaterial>` for matte kinds (`wood`, `stone`, `brick`, `plaster`, `paper`, `matte`, `foliage`, `thatch`, etc.) to minimize fragment shader cost on large background geometry.
  - Keep `<meshToonMaterial>` completely unchanged when `shadingMode === "toon"`.
- **Why over alternatives:** Using `MeshPhysicalMaterial` everywhere adds unnecessary shader overhead on large matte walls/ground. Selective use on reflective/textile kinds delivers the visual realism where the eye notices it most while keeping CPU software WebGL fast.

### 5. Opt-in Crevice Ambient Occlusion (`GTAOPass`)
- **Decision:** Add `ambient_occlusion: boolean` (default `false`) and `ao_intensity: number` (default `0.45`, range `0..1.5`) to `render_flags` in `src/config/styleBibleTypes.ts`, `remotion/lib/styleBible.ts`, and both channel `style_bible.yaml` files.
- Wire `GTAOPass` (available in bundled `three@0.187.0` at `three/examples/jsm/postprocessing/GTAOPass.js`) inside `remotion/three/PostFx.tsx` right after `RenderPass` (before `BokehPass` and `UnrealBloomPass`), configured at half resolution (`scale = 0.5`) with low sample count (`samples: 8`) so it remains usable on CPU when opted in, and completely uninstantiated when `ambient_occlusion` is `false`.
- **Why over alternatives:** Running AO unconditionally would noticeably slow down headless CPU Chromium renders. Making it an explicit `render_flags` toggle matches `AGENTS.md`'s CPU-only rule ("put heavier visual effects behind `render_flags` in `channels/<id>/style_bible.yaml`").

## Risks / Trade-offs

- **PMREM cache memory if `lightingTo` blends across frames** → Mitigation: Quantize `lightingTo` PMREM cache keys to discrete steps (e.g., 5 steps `0, 0.25, 0.5, 0.75, 1.0`) or blend between the two endpoint moods' `envIntensity` while using the dominant mood's cached PMREM texture, capping memory to a tiny fixed set of textures.
- **Shadow frustum centering on moving targets could cause subtle shadow-edge shimmer during camera pans** → Mitigation: Snap the shadow camera target center to texel-sized grid increments (or keep it anchored to the shot's focus target rather than per-frame handheld drift) so shadows stay rock-steady.
- **Stronger PBR contrast could make dark props or characters slightly harder to read in `night`/`noir`** → Mitigation: Calibrate `night`/`noir` `envIntensity`, `rimIntensity`, and `exposure` in `PBR_MOOD_OVERRIDES` and visually verify with `npm run check-scenes -- <script.json> --sheet` across day, golden, night, and indoor scenes.
- **`GTAOPass` compatibility with headless SwiftShader/CPU WebGL** → Mitigation: Keep `ambient_occlusion: false` by default, only instantiate `GTAOPass` when enabled, and verify `PostFx` disposes it cleanly on unmount.
