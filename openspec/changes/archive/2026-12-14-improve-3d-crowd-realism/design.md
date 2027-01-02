# Design

## Context

`remotion/three/Crowd3D.tsx` renders up to 3 background crowd blocks per scene (`rows ≤ 8`, `cols ≤ 14`, up to 112 figures per block) using Three.js `InstancedMesh` so draw calls stay constant regardless of crowd size. Today all logic (hashing, wardrobe traits, kinematics, geometry, and rendering) lives in `Crowd3D.tsx`, hardcoded to `MeshToonMaterial` and simple primitives (single-capsule unbending legs, plain cylinder torso, sphere head, dot eyes, sphere mouth).

Constraints from `AGENTS.md` and `docs/ARCHITECTURE.md`:
- Must remain 100% free/open-source, offline (zero render-time network calls), CPU-only friendly, and deterministic per frame (no `Math.random()` or stateful frame memory).
- Pure math belongs in `remotion/lib/` (browser- and Node-pure) so unit tests and `src/` can import it directly without React or WebGL.
- `remotion/` may only `import type` from `src/`.

See `proposal.md` for motivation and `specs/crowd-illustrations/spec.md` for behavioral requirements.

## Goals / Non-Goals

**Goals:**
- Elevate 3D background crowds to match the realism of the upgraded PBR 3D diorama world while preserving full `"toon"` mode support.
- Keep rendering CPU-fast via instanced procedural geometries (`LatheGeometry`, contoured capsules/extruded shapes) with ~30–38 instanced draw calls per crowd block (independent of crowd size `n`).
- Extract all deterministic trait selection, era wardrobe rules, facial expression/blink state, focal `lookAt` neck math, and 2-segment leg/arm kinematics into a pure, unit-tested `remotion/lib/crowd3d.ts` module.
- Extend `CrowdSchema` with optional `behavior` presets (`sit`, `stroll`, `panic`), `props`, and `lookAt` while remaining 100% backwards-compatible with existing scripts.

**Non-Goals:**
- Replacing instanced procedural figures with per-person skeletal `.glb` meshes or skinned rigs (too heavy for CPU-only Remotion rendering of 50–100+ background figures).
- Adding procedural canvas texture atlases per crowd member (unnecessary memory/CPU cost when sculpted instanced meshes + PBR material presets achieve crisp readability at background/midground distances).
- Changing hero 2D characters (`Character2D3D.tsx`) or `src/render/plan.ts` timing semantics (`cheerAtWord` → `cheerAtPct` already works generically).

## Decisions

### 1. Pure Math Separation (`remotion/lib/crowd3d.ts` vs. `remotion/three/Crowd3D.tsx`)
- **Decision:** Move all deterministic hashing, trait generation (`crowdMemberTraits`), era palettes/wardrobe logic, facial blink/expression state, focal `lookAt` head yaw clamping, and 2-segment limb/body kinematics (`evaluateCrowdMember`) into `remotion/lib/crowd3d.ts`. Keep `Crowd3D.tsx` focused on shared procedural Three.js geometries, `useRenderStyle()` materials, and writing `InstancedMesh` matrices/colors.
- **Rationale:** Matches the repo's architecture (`actor3d.ts`, `animal3d.ts`, `camera3d.ts`), enables fast Node unit testing under `tests/remotion/crowd3d.test.ts` without WebGL, and lets `src/script/checks.ts` share any crowd prop/era helpers if needed.
- **Alternative considered:** Keeping everything inside `Crowd3D.tsx`. Rejected because it makes kinematics and era/blink rules untestable without a browser/WebGL harness.

### 2. Shading-Mode-Aware Instanced Materials (`pbr` + `toon`)
- **Decision:** Read `useRenderStyle().shadingMode` inside `Crowd3D.tsx` and select a small shared material helper for crowd surface groups:
  - **Cloth / outerwear / skirts / hats:** `MeshPhysicalMaterial` (`roughness: 0.90`, `sheen: 0.42`, `sheenRoughness: 0.78`, `envMapIntensity: 0.48`) in `"pbr"`, `MeshToonMaterial` in `"toon"`.
  - **Skin (head, neck, ears, nose, forearms/hands):** `MeshStandardMaterial` (`roughness: 0.68`, `metalness: 0.0`, `envMapIntensity: 0.55`) in `"pbr"`.
  - **Hair / beard / brows:** `MeshStandardMaterial` (`roughness: 0.52`, `metalness: 0.05`, `envMapIntensity: 0.65`) in `"pbr"` for subtle directional sheen.
  - **Shoes / belts / leather / prop handles:** `MeshStandardMaterial` (`roughness: 0.46`, `metalness: 0.08`, `envMapIntensity: 0.75`) in `"pbr"`.
  - **Eyes (sclera white, dark iris/pupil) & glasses frames/lenses:** Crisp matte/glossy standard materials so eyes stay readable under any lighting mood.
  - **Critical Three.js detail:** Every `InstancedMesh` that calls `setColorAt` MUST keep its material base `color="#FFFFFF"` so `instanceColor` is not darkened by multiplicative tinting.
- **Alternative considered:** Using `<SurfaceMaterial>` directly on every `InstancedMesh`. Rejected because `SurfaceMaterial` attaches procedural bump/roughness maps tuned for large architecture and does not distinguish skin/hair presets, whereas lightweight dedicated material props keep crowd instancing fast and visually clean.

### 3. Sculpted Procedural Instanced Geometry (Zero External Assets)
- **Decision:** Build module-level cached `THREE.BufferGeometry` instances using `LatheGeometry` and contoured shapes (low-to-medium radial segments, 10–14 segments) so total vertex count stays light for CPU rendering:
  - **Torso:** Lathed anatomical profile (narrow waist → fuller chest → sloped shoulders) instead of a straight cylinder.
  - **Outerwear / Layering:** Dedicated instanced overlay meshes for:
    - Open jacket / coat lapels / vest (left & right front panels + collar lapel) or historical tunic/cloak/apron drape.
    - Sleeve variety: deterministic `sleeveStyle` (`"long" | "short" | "rolled"`): short sleeves render the forearm in `skinColor` with a subtle cuff ring at the elbow/mid-arm, immediately breaking up uniform silhouette repetition.
    - Pleated/flared lathed skirt/robe with contoured hem.
    - Rounded tapered shoes (lathed/capsule toe box + heel) instead of raw boxes.
  - **Head & Face:** Lathed oval cranium with tapered jaw/chin, sculpted nose bridge/tip, paired ears on head sides, paired sclera + iris/pupil eye discs (scaled vertically to `0.08` during deterministic blink windows), angled eyebrow bars, and mouth geometry that scales/reshapes for neutral, smile, talking chatter, and open cheer/shout. Optional eyeglasses frames on a subset of vintage/modern members.
  - **Hair & Headwear:** Expanded modular instanced hair parts:
    - Base hair cap (varied height/width/fullness), plus optional curly/afro volume cluster, bangs/fringe brow-piece, ponytail/bun back knot, bob/long back drape, mustache, and contoured beard.
    - Headwear: era-filtered crown + brim + forward visor (so modern baseball caps have a front bill instead of a 360° brim, while historical eras get headscarves, hoods, berets, and wide-brim straw/felt hats).
- **Alternative considered:** Merging geometry per archetype into fewer draw calls. Rejected because modular instanced parts allow combinatorial variety (hundreds of distinct clothing × hair × face × hat × sleeve combinations) from only ~32–38 shared instanced meshes.

### 4. Two-Segment Leg Kinematics & Natural Body Mechanics
- **Decision:** Split each leg into **thigh** (hip → knee) and **calf** (knee → ankle) plus articulated **shoe** (pitched with foot lift/heel-strike):
  - Compute knee position in local body space from `hipPitch` and `kneeBend` (always bending anatomically backward, never hyperextending forward), then transform to world space with hip yaw.
  - **`march` / `stroll`:** Alternating stride with knee lift on swing phase, slight knee flexion on stance phase, opposite arm swing, and subtle vertical hip bob. (`stroll` is slower, more relaxed, with staggered phase and gentle lateral sway; `march` is crisper and more synchronized.)
  - **`dance`:** Rhythmic plié knee bend on beat, hip sway, counter-rotated shoulder twist, and phase-lagged opposing arm groove.
  - **`sit`:** Lowered hip height (`~0.48 * h`), thighs angled forward (`~85°`), calves angled slightly down/back (`~85°` knee bend), grounded feet, seated torso micro-sway, and varied seated hand postures (hands in lap, clapping when cheering, arms crossed, leaning forward).
  - **`panic`:** Fast staggered running-in-place / fleeing stride with higher knee drive, hunched forward torso lean, wide alarmed brows/open mouth, and arms raised defensively or pumping rapidly.
  - **`watch` / `cheer` / `protest`:** Subtle weight-shift onto one leg (asymmetric knee softness), chest breathing expansion, torso-vs-shoulder twist, staggered micro-glances (neighbor chat or focal tracking), and richer arm archetypes (hands on hips, crossed arms, chin-thinking, pointing, clapping, fist-pumping, double-wave, holding a prop).
- **Focal `lookAt`:** When `spec.lookAt` (`[wx, wz]`) is provided, convert each member's world position (accounting for `spec.pos`, `spec.rotY`, and `CROWD_CHARACTER_SCALE`) to compute desired yaw toward `[wx, wz]`, clamp neck turn to `±0.65 rad` relative to body yaw so heads never spin backwards unnaturally, and blend with subtle periodic glance drift.

### 5. Optional Handheld Crowd Props & Era Validation
- **Decision:** Add optional `props` enum to `CrowdSchema`: `"none" | "auto" | "signs" | "flags" | "phones" | "umbrellas" | "torches"`.
  - `"auto"` (default) keeps existing `watch`, `cheer`, `dance`, `march`, `sit`, `stroll`, `panic` clean (no unexpected props) while allowing `protest` crowds to carry a subset (~35%) of era-appropriate protest placards/banners (or `"none"` to suppress them). When `weather` is rain and `props: "auto"`, modern/vintage crowds can optionally stay clean unless `props: "umbrellas"` is explicitly requested, avoiding surprising visual changes in existing videos.
  - Explicit prop values spawn instanced prop parts (pole + placard/flag cloth, glowing phone slab held up recording/filming, canopy + handle umbrella, wooden torch + flame ember) held cleanly in the member's raised right hand using the computed wrist transform.
  - Add an era check in `src/script/checks.ts` rejecting `props: "phones"` in pre-modern eras (`ancient`, `medieval`, `renaissance`, `early-modern`, `vintage`).

## Risks / Trade-offs

- **[CPU render overhead from extra instanced meshes]** → Keep every sculpted geometry low-poly (10–14 radial segments, ~80–160 triangles per part) and strictly instanced so draw calls remain ~32–38 per crowd block regardless of `rows × cols`. Hide unused per-member optional parts (skirt, jacket, ponytail, beard, hat, glasses, prop) with zero-scale matrices (`0, 0, 0`).
- **[Visual regressions on existing videos]** → Preserve `CROWD_CHARACTER_SCALE = 1.24`, `spacing` calibration, `cheerAtWord`/`cheerAtPct` timing, and grounded contact shadows (`y = 0.015`) so existing camera framing and floor grounding stay exact. Keep `"auto"` props conservative so existing non-protest scenes don't suddenly gain unexpected handheld items.
- **[Neck/limb clipping or unnatural twists]** → Clamp head `lookAt` yaw to `±0.65 rad`, enforce forward-only hip pitch / backward-only knee bend, and verify joint continuity (shoulder → elbow → wrist and hip → knee → ankle) with unit tests in `tests/remotion/crowd3d.test.ts`.
- **[Agent role staleness]** → Update `.claude/agents/scene-director.md` and immediately run `npm run sync-agents` so `tests/agents/agent-files.test.ts` stays green.
