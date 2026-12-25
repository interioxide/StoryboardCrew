# Design

## Context

See `proposal.md` for motivation and `specs/three-pbr-shading/spec.md` and `specs/glb-model-catalog/spec.md` for behavioral requirements.

Today, `remotion/three/` renders almost all 3D world geometry with `meshToonMaterial` + `toonGradient(3)` and wraps meshes in `<Inked>` inverted-hull silhouettes. `remotion/three/Environments.tsx` already builds an offline PMREM `RoomEnvironment` and applies ACES Filmic tone mapping, but `remotion/lib/lighting.ts` clamps `envIntensity` to `0.14–0.25` and keeps `ambientIntensity` high (`0.56–0.78`) to preserve flat toon bands. `remotion/three/Props3D.tsx` already includes a `GLTFLoader` (`GlbModelProp`) and `src/cli/fetch-models.ts` already fetches CC0/CC-BY models, but `assets/models/` is empty and `normalizeGlbScene` blindly scales every `.glb` to `2.4` world units regardless of real-world size.

Key constraints from `AGENTS.md`:
- Free, open-source, CPU-only friendly, and zero network calls at render time.
- `remotion/` may only `import type` from `src/`; `remotion/lib/` math modules imported by `src/` must stay free of React and browser globals.
- All rendering must remain deterministic from the frame number (no `Math.random()` or frame-to-frame mutable state).

## Goals / Non-Goals

**Goals:**
- Upgrade 3D world readability and material realism across environments, furniture, dressing, props, and set pieces in a single, cohesive "stylized-PBR diorama" pass while keeping 2D articulated characters crisp and visually distinct.
- Preserve instant opt-out to the legacy cel-shaded look via `channels/<id>/style_bible.yaml` `render_flags`.
- Make the existing `.glb` prop pipeline practical, real-scale, CPU-safe, and discoverable by `scene-director`.
- Keep CPU render overhead minimal (no heavy post-processing passes like SSAO/SSR).

**Non-Goals:**
- Converting the 2D articulated characters (`Character2D3D.tsx`) into 3D rigged meshes.
- Introducing paid 3D asset APIs, GPU-only shaders, or render-time HDRI/model downloads.
- Rewriting every legacy custom prop file (`Animals3D.tsx`, `Crocodile3D.tsx`, etc.) into `.glb` models in this change; they automatically benefit from PBR material/lighting/outline upgrades first.

## Decisions

### 1. Scene-level `RenderStyleContext` + `<SurfaceMaterial />` helper
- **Decision:** Add a lightweight React context (`remotion/three/RenderStyleContext.tsx`) provided by `Scene3D.tsx` from `style_bible.yaml` `render_flags` (`shadingMode`, `inkOutlines`, `contactShadows`), plus a shared `<SurfaceMaterial />` component (`remotion/three/materials.ts`) with named material presets (`wood`, `stone`, `brick`, `metal`, `glass`, `fabric`, `plaster`, `plastic`, `ceramic`, `foliage`, `paper`, `matte`, `water`).
- **Rationale:** Passing flags through React context avoids threading 3 new props through dozens of nested 3D components (`Environments`, `Props3D`, `SetPieces`, `Desk3D`, `dressing/*`). `<SurfaceMaterial />` switches cleanly between `meshStandardMaterial` (with preset roughness/metalness + optional procedural bump/roughness maps) in `"pbr"` mode and `meshToonMaterial` in `"toon"` mode.
- **Alternative considered:** Global mutable singleton or separate PBR/Toon component trees. Rejected because globals violate React/Remotion isolation and duplicate component trees double maintenance.

### 2. Procedural bump and roughness maps cached in `remotion/three/textures.ts`
- **Decision:** Extend `textures.ts` (which already has a `greyscale()` helper for bump maps) to derive cached `CanvasTexture` bump and roughness maps for core surface types (wood planks, plaster/stucco, stone/brick, fabric weave, brushed metal) using deterministic hashes.
- **Rationale:** Zero external texture files to license or bundle, 100% offline, deterministic, and cached per `(kind, color)` across frames so CPU cost is paid once at scene mount.
- **Alternative considered:** Bundling external 2K PBR texture sets from Poly Haven. Rejected for repo bloat and CPU memory overhead when 256–512px procedural maps are plenty for stylized diorama Shorts.

### 3. PBR lighting calibration in `remotion/lib/lighting.ts`
- **Decision:** Add an optional `shadingMode: "pbr" | "toon" = "toon"` parameter (or `moodFor(lighting, shadingMode)` helper) in `remotion/lib/lighting.ts` that returns higher `envIntensity` (`0.55–0.85` for day/golden, `0.30–0.45` for night/dramatic/noir) and lower flat `ambientIntensity` (`0.22–0.38`) in `"pbr"` mode, while keeping key/fill/rim directional contrast strong.
- **Rationale:** Keeps all lighting math pure and unit-testable in Node (`tests/remotion/lighting.test.ts`) without changing `script.json` or adding runtime HDRI downloads (reuses Three.js's built-in `RoomEnvironment` PMREM).
- **Alternative considered:** Hardcoding multipliers inside `Environments.tsx`. Rejected because `lighting.ts` is the single source of truth for mood blending (`blendLightMood`).

### 4. Configurable `<Inked>` outlines via `RenderStyleContext`
- **Decision:** Update `remotion/three/Inked.tsx` to read `inkOutlines` from `RenderStyleContext`:
  - `"toon"`: existing inverted-hull silhouette + full crease lines.
  - `"subtle"`: omit inverted-hull silhouette; render thin, low-opacity (`0.28`) crease lines only at sharper dihedral angles (`42°`) so edges stay legible without looking like thick black clip-art.
  - `"off"`: render children directly with zero extra hull/crease geometry.
- **Rationale:** Immediately eliminates the heavy black-outline clutter on furniture and architecture in one central place, and actually *reduces* triangle count per frame in `"subtle"` and `"off"` modes (helping CPU render speed).

### 5. Lightweight radial `ContactShadow` decals instead of SSAO
- **Decision:** Add `remotion/three/ContactShadow.tsx` rendering a cached radial-gradient alpha plane (`y + 0.004`, `depthWrite={false}`, `polygonOffset`) sized to an object's footprint under grounded furniture (`dressing/`), `Desk3D`, floor-resting `Props3D`, `SetPieces`, and characters (`Character2D3D`).
- **Rationale:** Screen-space ambient occlusion (`SSAOPass` / `N8AO`) is notoriously slow on software/CPU WebGL in headless Chrome/Remotion. A cached radial decal costs 2 triangles per object, is 100% deterministic, and immediately anchors objects to floors and tabletops.
- **Alternative considered:** Adding `SSAOPass` to `PostFx.tsx`. Rejected due to CPU render time regression and shadow-band artifacts on flat 2D characters.

### 6. Beveled procedural geometry via built-in `RoundedBoxGeometry`
- **Decision:** Use Three.js's built-in `RoundedBoxGeometry` (`three/examples/jsm/geometries/RoundedBoxGeometry.js`) with low segment count (`segments = 2`, small radius `0.02–0.04`) and geometry caching for primary slabs/bodies in `Desk3D.tsx`, `dressing/prims.tsx` (`Box`), and `SetPieces.tsx` (`box` parts in `"pbr"` mode).
- **Rationale:** Zero new npm dependencies; 2-segment chamfers add very few triangles while letting PBR specular highlights catch edges so tables, fridges, cabinets, and counters read unmistakably as 3D forms.

### 7. Local `assets/models/catalog.json` + Node GLB triangle inspection + `RenderPlan` metadata
- **Decision:**
  - Store local model metadata in `assets/models/catalog.json` (schema-validated with Zod in `src/assets/modelCatalog.ts`).
  - Inspect downloaded `.glb` binary JSON chunks directly in Node inside `src/cli/fetch-models.ts` to compute exact triangle count (from primitive accessor counts) and reject candidates above the CPU budget (default `25,000` triangles).
  - Pass `modelCatalog` sizing metadata (`id -> { targetHeightM }`) for models referenced in a script through `RenderPlan` (`src/render/plan.ts` → `remotion/Short.tsx` → `Scene3D.tsx` → `Props3D.tsx`), so `normalizeGlbScene` scales each model to its real-world height in metres (falling back to `2.4` if uncataloged) with zero browser-side JSON fetches.
  - Validate `prop.type === "model"` in `src/script/checks.ts` against `assets/models/<modelId>.glb` and `assets/LICENSES.csv`.
- **Rationale:** Respects the `src/` vs `remotion/` boundary (browser-pure `remotion/`), guarantees offline determinism, enforces `AGENTS.md` licensing rules automatically, and prevents accidental 200k-tri `.glb` files from stalling CPU renders.

## Risks / Trade-offs

- **CPU render time from PBR + beveled geometry** → Keep `RoundedBoxGeometry` at `segments = 2`, cache all procedural textures and geometries by key, disable inverted-hull meshes in `"subtle"`/`"off"` outline modes (which offsets the bevel vertex cost), and enforce the 25k-tri budget on `.glb` models.
- **2D characters clashing with more realistic 3D sets** → Keep `"subtle"` creases and warm stylized-PBR palettes (no photorealistic noisy textures) so the 3D world reads as a handcrafted miniature diorama that complements the 2D illustrated characters.
- **Existing visual regression or channel preference** → Expose `shading_mode`, `ink_outlines`, and `contact_shadows` in `channels/<id>/style_bible.yaml` so any channel can switch back to `"toon"` without code edits.
- **Remote CC0 model availability during `fetch-models`** → Keep `fetch-models` resilient with clear error reporting and support manual CC0 `.glb` import via `npm run add-asset` / catalog sync so the starter catalog never depends on a single upstream API being online.

## Migration Plan

1. Add the new `render_flags` fields with defaults (`shading_mode: "pbr"`, `ink_outlines: "subtle"`, `contact_shadows: true`) in `StyleBibleSchema` and `DEFAULT_STYLE_BIBLE` so existing channel configs parse cleanly without breaking.
2. Update both `channels/wizzy-en/style_bible.yaml` and `channels/kahit-ano-tl/style_bible.yaml` explicitly with the new flags.
3. Rollback for any channel is a 3-line YAML change in `channels/<id>/style_bible.yaml` (`shading_mode: toon`, `ink_outlines: toon`, `contact_shadows: false`).
