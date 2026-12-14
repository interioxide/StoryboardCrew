# Proposal

## Why

Background crowds in `remotion/three/Crowd3D.tsx` still read as simplistic geometric mannequins compared to the rest of the upgraded 3D world: they are hardcoded to cel-shaded `MeshToonMaterial` even in PBR scenes, built from raw cylinders, boxes, and spheres with straight unbending legs, minimal flat dot-and-sphere faces, basic single-layer clothing, and a narrow set of arm poses. Upgrading the procedural instanced anatomy, era-aware layered clothing, varied hairstyles and facial features, two-segment articulated limbs with natural body mechanics, and optional crowd controls will make background crowds look realistic and alive while staying 100% offline, open-source, deterministic, and CPU-render friendly.

## What Changes

- **Shading-mode-aware crowd materials (`pbr` + `toon`):** Adapt `Crowd3D` to `useRenderStyle().shadingMode` so `"pbr"` mode renders cloth with soft fabric sheen/roughness, warm matte skin, subtle specular hair, and leather/rubber footwear/belts, while `"toon"` mode preserves the existing 3-band cel-shaded look.
- **Sculpted human anatomy & layered era-accurate clothing:** Replace raw cylinder/box primitives with sculpted procedural `LatheGeometry` and contoured instanced meshes (contoured head with jaw/chin, tapered shouldered torso, pleated/flared skirts and coats, rounded shoes, short vs. long sleeves exposing forearms, open jackets/vests/lapels/aprons/shawls/cloaks, collar/necktie/scarf variants, and era-specific silhouettes across `ancient`, `medieval`, `renaissance`, `early-modern`, `vintage`, `modern`, and `futuristic`).
- **Detailed hair, headwear, and facial features:** Expand hairstyles (parted, wavy, curly/afro, bob, bangs/fringe, ponytail/bun, long back drape, bald/receding, mustaches and full beards), era-matched headwear (headscarves, hoods, straw/wide-brim hats, berets, fedoras, baseball caps with forward visors), and realistic faces (sculpted nose, ears, sclera + iris/pupil eyes with deterministic blinking, expressive angled brows, mouth shapes for neutral/smile/talk/cheer, and optional eyeglasses on modern/vintage members).
- **Articulated 2-segment legs & natural movement physics:** Split legs into upper thigh + lower calf with knee flexion, ankle/foot pitch, weight-shifting hips, torso-vs-shoulder twist, breathing chest motion, staggered head glances toward a focal point or neighbor, micro-talk chatter, and richer per-archetype animations across all behaviors.
- **Extended optional `CrowdSchema` controls (100% backwards-compatible):** Add optional behaviors (`sit`, `stroll`, `panic` alongside existing `watch`, `cheer`, `dance`, `protest`, `march`), optional `props` (`"none" | "auto" | "signs" | "flags" | "phones" | "umbrellas" | "torches"`) for behavior- and era-appropriate handheld crowd items, and optional `lookAt` (`[x, z]` world focal point) so crowds naturally orient their heads toward the hero, stage, or event.
- **Pure math module & role/doc updates:** Extract deterministic crowd trait, anatomy, pose, and motion math into `remotion/lib/crowd3d.ts` (browser- and Node-pure, unit-testable), update `.claude/agents/scene-director.md` + `npm run sync-agents`, and update `docs/SCRIPT_SYNTAX.md` and `docs/ARCHITECTURE.md`.

### Impact on Existing Videos

**Yes — existing videos with `scene3d.crowd` will render differently** with realistic sculpted anatomy, layered era-accurate clothing, detailed faces and hair, knee-articulated movements, and PBR materials in `"pbr"` channels (while `"toon"` channels retain cel-shading with the upgraded geometry and animation). Every existing `script.json` remains 100% schema-compatible with zero script edits required.

## Capabilities

### New Capabilities
- `crowd-illustrations`: Realistic, shading-mode-aware instanced 3D crowd rendering with sculpted procedural anatomy, era-accurate layered clothing, varied hair and headwear, expressive blinking faces, two-segment knee-and-elbow limb articulation, natural crowd behaviors (`watch`, `cheer`, `dance`, `protest`, `march`, `sit`, `stroll`, `panic`), optional handheld crowd props, and focal `lookAt` orientation.

### Modified Capabilities
<!-- No existing main spec requirements are changing. -->

## Impact

- **Schema & planning (`src/script/`, `src/render/`):** `src/script/scriptJson.ts` (`CrowdSchema` optional fields: new behaviors, `props`, `lookAt`), `src/script/checks.ts` (era/anachronism checks if modern crowd props like `phones` are used in historical eras).
- **Pure crowd math (`remotion/lib/`):** New `remotion/lib/crowd3d.ts` (deterministic member trait generator, era wardrobe palettes/silhouettes, blinking & facial state, 2-segment leg/arm kinematics, torso/head focal tracking, behavior motion solver).
- **3D renderer (`remotion/three/`):** `remotion/three/Crowd3D.tsx` (sculpted procedural geometries, `useRenderStyle()` PBR/toon materials, instanced layered clothing, hair, face, and handheld prop meshes), `remotion/three/Scene3D.tsx` (pass scene weather/lighting context if needed for auto props).
- **Tests:** Unit tests in `tests/remotion/crowd3d.test.ts` and `tests/script/` covering determinism, knee/elbow kinematics, blink cycles, era wardrobe & prop rules, and schema backwards compatibility.
- **Agents & docs:** `.claude/agents/scene-director.md` (then `npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`.
- **Constraints:** Follows `AGENTS.md` and `channels/<id>/style_bible.yaml` — free/OSS, zero render-time network calls, deterministic per frame, and CPU-only friendly instanced rendering.
