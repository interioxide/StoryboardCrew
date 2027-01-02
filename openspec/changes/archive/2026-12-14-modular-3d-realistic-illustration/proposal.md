# Proposal

## Why

The current Three.js PBR pipeline gives 3D scenes baseline physically-based shading, mood-aware PMREM IBL, and procedural normal/roughness maps, yet 3D objects still read as flat-colored primitives with stretched UVs, sharp un-beveled edges on non-box geometry, fixed world-space rim lighting that flattens on reverse angles, and inconsistent materials on imported `.glb` props. Upgrading textures, lighting, and real-world object geometry as a modular, context-driven system will elevate every scene to cohesive, tactile 3D illustration across all future videos—while remaining 100% free, offline, deterministic, and CPU-render friendly.

## What Changes

- **Unified procedural PBR textures, world-space UVs & dynamic surface finishes:**
  - Generate synchronized `{ map, normalMap, roughnessMap, aoMap }` texture bundles from the existing deterministic procedural heightfields so procedural surfaces gain subtle illustrated tonal variation and darkened crevices instead of flat solid hex slabs.
  - Scale procedural UVs by physical world dimensions in meters across boxes, extrusions, and `setPieces` so brick, wood grain, stone, and fabric weave stay at consistent real-world density regardless of object proportions.
  - Add a dynamic surface `finish` modifier (`clean`, `worn`, `aged`, `wet`) automatically derived from scene context (`weather.kind === "rain"` → `wet`; `era` → `aged`/`worn`/`clean`) and overridable per `setPiece` part.
  - Add a material harmonizer in `normalizeGlbScene` so imported CC0 `.glb` models match the stylized-PBR roughness/saturation range and blend seamlessly with procedural sets.
- **Motivated lighting, expanded moods & zero-cost grounding:**
  - Make rim lighting camera-relative (with opt-out via `render_flags`) so 3D silhouettes stay crisply separated from any camera orbit or reverse angle, and support optional per-scene key light direction overrides (`keyAzimuth`, `keyElevation`).
  - Expand `Scene3dSpec["lighting"]` moods with `overcast`, `candlelit`, `storm`, `clinical`, and `sunset` presets (with matching PMREM IBL and smooth `blendLightMood` support).
  - Add zero-runtime-cost baked vertex-color ambient occlusion to procedural room corners/walls/overhangs, add shape-matched (`rect` and `round`) contact shadows in `ContactShadow`, and generalize `UnderwaterGodRays3D` into a reusable volumetric light-shaft module for indoor window sunbeams and outdoor practical cones.
- **Modular real-world geometry kit & GLB auto-upgrade:**
  - Introduce a cached parametric geometry library (`remotion/lib/geo/`) providing chamfered cylinders/cones, beveled stairs/roofs/extrusions, reusable lathe/loft profile presets (vessels, columns, turned legs, bottles, arches), deterministic noise-sculpted organic forms (cushions, sacks, boulders, foliage), and automatic architectural room trim (baseboards, window mullions, door frames, roof eaves).
  - Allow `Props3D` and `dressing` to automatically upgrade matching prop/furniture kinds to lightweight CC0 `.glb` models registered in `assets/models/catalog.json`, falling back cleanly to the procedural geometry when no matching `.glb` is present.
- **Channel look-dev controls & agent/doc sync:**
  - Expose optional `render_flags` in `channels/<id>/style_bible.yaml` (`world_uv_scale`, `camera_relative_rim`, `glb_harmonize`, `architectural_trim`, `surface_wear`) so each channel can tune realism without code changes.
  - Update `.claude/agents/scene-director.md` (and run `npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, `docs/STYLE_GUIDE.md`, and `docs/ARCHITECTURE.md`.

### Impact on Existing Videos

**Yes — existing videos in `"pbr"` mode will render differently** when re-rendered: procedural 3D surfaces will show richer tonal variation and world-scaled texture density, camera-relative rim lighting and baked room/prop grounding will add depth, rainy/historic scenes will automatically gain subtle wet or weathered finishes, and non-box primitives will catch edge highlights on chamfered profiles. Every existing `script.json` remains 100% schema-compatible with zero edits required, and channels using `"toon"` mode in `channels/<id>/style_bible.yaml` keep their cel-shaded look.

## Capabilities

### New Capabilities
- `procedural-pbr-textures`: Synchronized procedural PBR texture bundles (albedo variation, normal, roughness, AO), world-space UV scaling, dynamic era/weather/part surface finishes (`clean`, `worn`, `aged`, `wet`), and GLB material harmonization.
- `cinematic-3d-lighting`: Camera-relative rim lighting, optional per-scene key direction overrides, expanded lighting moods (`overcast`, `candlelit`, `storm`, `clinical`, `sunset`), baked vertex-color AO, shape-matched (`rect`/`round`) contact shadows, and reusable volumetric light shafts.
- `parametric-3d-shapes`: Cached parametric real-world geometry builders (chamfered cylinders/cones, beveled extrusions/stairs/roofs, lathe/loft profiles, noise-sculpted organic forms, architectural trim) and automatic semantic GLB catalog upgrade with procedural fallback.

### Modified Capabilities
<!-- No existing main spec requirements are changing. -->

## Impact

- **Textures & materials:** `remotion/three/textures.ts`, `remotion/lib/materials.ts`, `remotion/three/materials.tsx`, `remotion/three/RenderStyleContext.tsx`, `remotion/three/Props3D.tsx`, `remotion/three/SetPieces.tsx`.
- **Lighting & grounding:** `remotion/lib/lighting.ts`, `remotion/three/Environments.tsx`, `remotion/three/ContactShadow.tsx`, `remotion/three/Scene3D.tsx`, `remotion/three/InteriorWindows3D.tsx`.
- **Geometry & shapes:** New `remotion/lib/geo/` modules, `remotion/lib/bevelGeo.ts`, `remotion/three/SetPieces.tsx`, `remotion/three/dressing/prims.tsx`, `remotion/three/dressing/furniture.tsx`, `remotion/three/Props3D.tsx`, `src/assets/modelCatalog.ts`.
- **Schema & config:** Additive optional fields in `src/script/scriptJson.ts`, `src/config/styleBibleTypes.ts`, `remotion/lib/styleBible.ts`, `channels/wizzy-en/style_bible.yaml`, `channels/kahit-ano-tl/style_bible.yaml`.
- **Docs, agents & tests:** `.claude/agents/scene-director.md` (`npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, `docs/STYLE_GUIDE.md`, `docs/ARCHITECTURE.md`, and unit tests in `tests/remotion/` and `tests/script/`.
- **Constraints:** Follows `AGENTS.md` and `channels/<id>/style_bible.yaml` — free/OSS, deterministic per frame, zero render-time network calls, and CPU-only friendly.
