# Design

## Context

The 2D character pipeline (`remotion/three/Character2D3D.tsx`, `ProfileParts.tsx`, `CharacterAppearanceLayers.tsx`, `remotion/lib/actor3d.ts`, `profileShapes.ts`, `easing.ts`) renders articulated 2D characters inside stylized-PBR 3D environments across `front`, `three-quarter`, `left`/`right` side, and `back` views. See `proposal.md` for motivation. All upgrades must remain pure TypeScript/Three.js, deterministic across parallel CPU render workers, and 100% compatible with existing `script.json` files.

## Goals / Non-Goals

**Goals:**
- Elevate facial anatomy (eyes/irises/eyelid folds, tapered brows, sculpted nose & ears, natural lip/chin shading, hairline cast shadows) via reusable pure-vector `THREE.Shape` builders.
- Elevate full-body anatomy (chin-cast neck shadow, pelvis/hip bridge, build-scaled limb fullness) and replace pill footwear with sculpted vector `Footwear2D` silhouettes across all 4 views.
- Upgrade `actor3d.ts` with deterministic cascading follow-through (`forearmLag`, `wristDrag`, `headFollow`), curved elbow-lead gesture arcs, turn-dip anticipation, and footstep/reaction volume-preserving squash-and-stretch.

**Non-Goals:**
- Changing `script.json` schema, `config/rig.json`, or `channels/<id>/style_bible.yaml`.
- Introducing stateful frame-by-frame physics simulations (Remotion renders frames in arbitrary parallel order across CPU workers, so all follow-through and lag MUST be pure closed-form functions of `frame`/`tSec` or finite backward-time sampling `t - dt`).
- Adding external bitmap textures or network assets.

## Decisions

1. **Pure geometry builders in `remotion/lib/anatomyShapes.ts`**
   - Centralize sculpted `THREE.Shape` / `Pt[]` builders for anatomical ears (front/side), front/3/4 noses, tapered eyebrows, upper-eyelid crease arcs, pelvis bridge, and all footwear/barefoot silhouettes (`shoes`, `sneakers`, `boots`, `combat-boots`, `greaves`, `sandals`, `waraji`, `barefoot`) in a browser-pure module `remotion/lib/anatomyShapes.ts`.
   - Keeping geometry math in `remotion/lib/` lets Vitest verify bounding boxes, non-degeneracy, and symmetry directly in Node without WebGL, while `Character2D3D.tsx` and `ProfileParts.tsx` memoize `THREE.ShapeGeometry` once per style.

2. **Stateless finite-difference follow-through in `actor3d.ts`**
   - Because Remotion renders frames in parallel, stateful spring integrators cannot be used. Instead, compute torso/arm angular velocities via tiny deterministic backward samples (`tSec - 0.05`, `tSec - 0.1`) or analytic derivatives of `actionBlend` / `stridePhase` to drive:
     - `elbowDragL` / `elbowDragR` (forearm trails upper-arm angular velocity by ~2 frames, creating natural curved gesture arcs and settle).
     - `wristDragL` / `wristDragR` (hand tilts into/out of motion direction).
     - `turnDipY` (subtle downward dip `-0.025` as `|turn|` passes through `three-quarter` during turns).
     - `stepSquash` (brief volume-preserving `scaleY` dip `0.975` / `scaleX = 1 / scaleY` on each footstep contact `|sin(stridePhase)| ≈ 1`).
   - Alternative considered: pre-computing a full-scene simulation pass in `plan.ts`; rejected because `evaluateActorPose` is already evaluated per-frame in `Character2D3D` and tested directly in unit tests.

3. **Build-scaled limb fullness**
   - Derive a `limbScale` multiplier (`0.86` for `slim`, `1.0` for `average`, `1.16` for `stocky`, `0.92` for `feminine`) from `bodyProportions` / `torsoVariant` and multiply arm/leg `RibbonWidth` tuples so body shape and limbs stay visually proportional.

4. **Subtle facial shading layered strictly within existing Z-order**
   - Keep sclera at `z = 0.018`, iris/pupil at `+0.004`, upper-lid sclera shadow at `+0.007`, upper eyelid skin + lid crease at `+0.010..0.013`, lashes at `+0.018`, eyewear at `0.034`, and hairline cast shadow on the head at `z = 0.014` (behind hair at `0.024`). This preserves zero Z-fighting across all lighting moods and camera angles.

## Risks / Trade-offs

- **[Risk] Extra `ShapeGeometry` meshes per character could slow CPU-only renders** → Memoize all static anatomy/footwear geometries at module/component level (`useMemo` keyed on style only, never on `frame`), keeping draw-call overhead tiny and zero per-frame allocations.
- **[Risk] Follow-through lag exceeding smoothness threshold in `story-actions.test.ts` (`moved(prev, pose) < 0.3`)** → Clamp angular drag offsets (`±0.14 rad` elbow, `±0.18 rad` wrist) and ease them smoothly with `actionBlend` derivatives so frame-to-frame deltas stay well below `0.3`.
- **[Risk] Chin-cast neck shadow or lip shadow clashing with beards/facial hair** → Keep lip/chin shadow at `z = 0.013` (behind facial hair at `z = 0.016`) so full beards naturally cover it without artifacts.
