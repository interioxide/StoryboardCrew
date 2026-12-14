# Proposal

## Why

In PBR mode, 3D objects still read as slightly flat and detached from their surroundings because every mood and enclosure shares one neutral white `RoomEnvironment` IBL, the key shadow map stretches across a fixed `36m × 36m` frustum even for close-up tabletop and showcase shots, flat ambient/fill ratios wash out the core shadow, and a heavy post-tonemap CSS `multiply` overlay dulls specular highlights at night. Upgrading the Three.js lighting, shadow framing, and physical material response will give 3D props, furniture, set pieces, and `.glb` models realistic volume, crisp grounded shadows, and mood-accurate reflections while staying 100% offline, open-source, and CPU-render friendly.

## What Changes

- **Procedural mood- & enclosure-aware PMREM IBL:** Replace the single static `RoomEnvironment` cube map in `remotion/three/Environments.tsx` with a cached, offline procedural environment scene per mood and enclosure type (sky gradient + directional sun/moon hotspot + ground bounce for outdoor worlds; warm ceiling bounce + window light cards for indoor rooms).
- **Dynamic shot-aware shadow frustum & soft shadows:** Switch `ThreeCanvas` to soft shadows (`PCFSoftShadowMap`), tighten the key directional light shadow frustum based on shot and world scale (tight on `prop-ecu` / `macro-prop-orbit` / showcase shots, medium for indoor/character scenes, wide only for aerial shots), tune shadow bias to prevent peter-panning, and ensure tabletop/prop/set-piece meshes consistently receive shadows.
- **Rebalanced PBR light contrast & post-tonemap grade:** Refine PBR key/fill/rim ratios and warm/cool separation in `remotion/lib/lighting.ts`, motivate indoor key light direction relative to room windows, add a subtle hero kicker for close-up object showcases, and lighten the post-tonemap CSS color grade in PBR mode so bright specular highlights and practical glows stay crisp.
- **Physical material light-response accents:** Upgrade `SurfaceMaterial` in `remotion/three/materials.tsx` (and `remotion/lib/materials.ts`) so PBR mode uses `MeshPhysicalMaterial` with calibrated `clearcoat` on glazed/reflective kinds (`ceramic`, `glass`, `water`, polished `plastic`/`metal`) and subtle `sheen` on soft textiles (`fabric`, `cloth`, `fur`), while keeping `MeshStandardMaterial` for matte surfaces and legacy `MeshToonMaterial` untouched in `"toon"` mode.
- **Opt-in crevice ambient occlusion (`render_flags.ambient_occlusion`):** Add an optional, CPU-safe `ambient_occlusion` boolean and `ao_intensity` control to `render_flags` in `src/config/styleBibleTypes.ts`, `remotion/lib/styleBible.ts`, and `channels/<id>/style_bible.yaml` (off by default to protect CPU render speed), wired to Three.js's built-in half-resolution `GTAOPass` in `remotion/three/PostFx.tsx`.

### Impact on Existing Videos

**Yes — existing videos in `"pbr"` mode will render differently** with richer reflections, sharper shadows, deeper form contrast, and clearer specular highlights on 3D objects. Every existing `script.json` remains 100% schema-compatible with zero script edits required, and channels using `"toon"` mode in `channels/<id>/style_bible.yaml` keep their existing cel-shaded look.

## Capabilities

### New Capabilities
- `three-realistic-lighting`: Mood- and enclosure-aware procedural PMREM image-based lighting, dynamic shot-scaled soft shadows, PBR key/fill/rim contrast and showcase kicker lighting, physical material clearcoat/sheen response, and opt-in style-bible-gated screen-space ambient occlusion.

### Modified Capabilities
<!-- No existing main spec requirements are changing. -->

## Impact

- **Three.js lighting & shading (`remotion/lib/` & `remotion/three/`):** `remotion/lib/lighting.ts`, `remotion/lib/materials.ts`, `remotion/three/Environments.tsx`, `remotion/three/Scene3D.tsx`, `remotion/three/materials.tsx`, `remotion/three/PostFx.tsx`, `remotion/three/Props3D.tsx`, `remotion/three/SetPieces.tsx`, `remotion/Short.tsx`.
- **Style bible & config:** `src/config/styleBibleTypes.ts`, `remotion/lib/styleBible.ts`, `channels/wizzy-en/style_bible.yaml`, `channels/kahit-ano-tl/style_bible.yaml`.
- **Tests & docs:** Unit tests in `tests/remotion/` for lighting moods, shadow frustum sizing, and material presets; doc updates in `docs/STYLE_GUIDE.md` and `docs/ARCHITECTURE.md` if new `render_flags` or lighting helpers are added.
- **Constraints:** Follows `AGENTS.md` and `channels/<id>/style_bible.yaml` — free/OSS, zero render-time network calls, deterministic per frame, and CPU-only friendly.
