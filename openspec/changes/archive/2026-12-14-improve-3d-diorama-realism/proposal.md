# Proposal

## Why

Current Three.js scenes render most 3D environments, props, furniture, and set pieces with flat 3-band cartoon shading (`meshToonMaterial`), thick uniform black ink outlines (`Inked.tsx`), high ambient light wash, minimal environment reflection (`envIntensity` capped at `0.14–0.25`), and no grounded contact shadows. At the same time, complex everyday and historical objects are assembled from raw box/cylinder primitives because `assets/models/` is empty despite existing `GLTFLoader` and `fetch-models` plumbing. Together, these make 3D objects look flat, pasted-on, and hard to recognize at a glance.

Upgrading the Three.js pipeline to a stylized-PBR "diorama realism" look — while keeping the 2D articulated characters crisp and illustrated so they pop against the 3D world — will make objects immediately readable, solid, and lifelike without sacrificing CPU-only render speed or offline operation.

## What Changes

- **Style-bible rendering controls:** Add 3D shading controls to `render_flags` in `src/config/styleBibleTypes.ts`, `remotion/lib/styleBible.ts`, and `channels/<id>/style_bible.yaml` (`shading_mode`: `"pbr" | "toon"`, `ink_outlines`: `"off" | "subtle" | "toon"`, `contact_shadows`: boolean), defaulting to `"pbr"`, `"subtle"`, and `true`.
- **PBR material & texture system:** Introduce a shared material helper and procedural roughness/bump map generation in `remotion/three/` so environments, furniture (`dressing/`), `SetPieces`, `Props3D`, and `Desk3D` shade with distinct physical surface response (matte plaster/fabric, satin wood, brushed metal, glass, ceramic, foliage) instead of uniform 3-band toon ramps.
- **PBR-calibrated lighting & contact shadows:** Adjust `remotion/lib/lighting.ts` and `remotion/three/Environments.tsx` so PBR mode uses stronger PMREM `RoomEnvironment` image-based lighting, lower flat ambient wash, and better key/rim separation; add lightweight, CPU-friendly radial contact-shadow decals under grounded furniture, props, and characters.
- **Configurable ink outlines & beveled edges:** Make `remotion/three/Inked.tsx` respect the scene's `ink_outlines` setting (thin/faded creases in `"subtle"` mode, disabled in `"off"` mode, original hulls in `"toon"` mode) and add beveled edge geometry to common procedural furniture and box set pieces so edges catch specular highlights.
- **Curated CC0 `.glb` model catalog & pipeline:** Upgrade `src/cli/fetch-models.ts` and `Props3D.tsx` to maintain a local model catalog manifest (`assets/models/catalog.json`) with per-model target height in metres, polygon-count budget enforcement for CPU rendering, and PBR material cleanup; seed an initial starter set of CC0 models (with `assets/LICENSES.csv` entries) and update `.claude/agents/scene-director.md` (plus `npm run sync-agents`) so `scene-director` prefers catalog `.glb` models for complex hero/everyday objects.

### Impact on Existing Videos

**Yes — existing videos will re-render differently** under the new defaults (`shading_mode: "pbr"`, `ink_outlines: "subtle"`, `contact_shadows: true`). Any existing `script.json` remains 100% schema-compatible and requires no edits, and channels or renders that want the previous cel-shaded look can set `shading_mode: "toon"`, `ink_outlines: "toon"`, and `contact_shadows: false` in `channels/<id>/style_bible.yaml`.

## Capabilities

### New Capabilities

- `three-pbr-shading`: Physically-based 3D shading, procedural bump/roughness maps, PBR-calibrated lighting/IBL, configurable ink outlines, grounded contact shadows, and beveled procedural geometry controlled by `channels/<id>/style_bible.yaml`.
- `glb-model-catalog`: Offline CC0/CC-BY `.glb` model catalog, fetch/validation/polygon-budget CLI tooling, real-scale GLB normalization in `Props3D`, and `scene-director` catalog discovery.

### Modified Capabilities

<!-- No existing spec-level capability requirements change. -->

## Impact

- **Configuration & schema:** `src/config/styleBibleTypes.ts`, `remotion/lib/styleBible.ts`, `channels/wizzy-en/style_bible.yaml`, `channels/kahit-ano-tl/style_bible.yaml`.
- **Three.js renderer (`remotion/three/` & `remotion/lib/`):** `Scene3D.tsx`, `Environments.tsx`, `Inked.tsx`, `toon.ts` (plus new `materials.ts` / `ContactShadow.tsx`), `textures.ts`, `SetPieces.tsx`, `Props3D.tsx`, `Desk3D.tsx`, `dressing/prims.tsx`, `dressing/furniture.tsx`, `lighting.ts`, `Short.tsx`.
- **Asset & CLI tooling:** `src/cli/fetch-models.ts`, `assets/models/catalog.json`, `assets/LICENSES.csv`, `src/script/checks.ts` (validate `modelId` against local catalog).
- **Agent instructions & docs:** `.claude/agents/scene-director.md` (synced via `npm run sync-agents`), `docs/STYLE_GUIDE.md`, `docs/ASSET_PIPELINE.md`, `docs/ARCHITECTURE.md`, `README.md`.
- **Constraints:** Remains 100% free/OSS, offline at render time, and CPU-only render-friendly per `AGENTS.md`.
