# Proposal

## Why

Even after recent articulation, facial-acting, and clothing passes, close-up and full-body shots still reveal simplified cartoon primitives on key anatomical features and motion transitions: ears and shoes are rounded rectangles (`Flat2DPart`), front noses are a single tilted pill, eyes lack an iris ring and upper-lid crease shadow, brows are uniform-thickness strokes rather than tapered shapes, unstyled lips lack natural cupid's-bow/lower-lip shadow, hair styles still mix flat shapes without hairline cast shadows, the neck and pelvis lack anatomical transitions, and pose transitions blend joints in lockstep linear-angle interpolations rather than continuous, overlapping cartoon-style arcs with follow-through and squash-and-stretch. Elevating both the illustrated anatomy (face, hair, body shape, feet/shoes) and continuous cinematic cartoon animation will bring the 2D characters up to studio-grade animated explainer quality across all views.

## What Changes

- **Realistic 2D face & hair illustration (`Character2D3D.tsx`, `ProfileParts.tsx`, `CharacterAppearanceLayers.tsx`, `profileShapes.ts`):**
  - **Eyes & eyelids:** Add subtle tinted iris rings around pupils, dual specular catchlights, a soft sclera shadow beneath the upper eyelid, an anatomical upper-lid fold crease (`lidCrease`), and curved lower-lid cheek support.
  - **Tapered eyebrows:** Replace uniform-thickness brow ribbons with anatomically tapered brow shapes (fuller inner head tapering cleanly to the outer tail) with dynamic arch/furrow curve deformation and speech-emphasis micro-lift.
  - **Sculpted nose & ears:** Replace the front static nose pill with a sculpted nose bridge + subtle nostril/tip shadow (and refined 3/4 nose contour with nostril dot), and replace pill ears with contoured anatomical ear silhouettes (helix rim, inner concha shadow, earlobe) across `front`, `three-quarter`, and `side` views.
  - **Natural lips & mouth:** Render subtle natural upper-lip cupid's-bow contour and lower-lip chin shadow even when no custom `lipColor` is specified, plus refined inner mouth cavity depth, contoured upper teeth, and curved tongue across all Rhubarb visemes.
  - **Cohesive hair shading:** Add soft forehead/temple hairline cast shadows and layered strand-sheen curves across hair styles (`short`, `slick`, `long`, `bob`, `curly`, `ponytail`, `side-part`, `pompadour`, etc.) in `front`, `three-quarter`, `side`, and `back` views.
- **Anatomical body shape, feet & shoes (`Character2D3D.tsx`, `CharacterAppearanceLayers.tsx`, `profileShapes.ts`):**
  - **Body shape:** Add chin-cast neck shadow, smoother neck-to-trapezius collar join, a contoured pelvis/hip bridge connecting torso cleanly to upper thighs, and build-aware limb fullness (`slim`, `average`, `stocky`, `tall`, `short`, `feminine`, `athletic`).
  - **Sculpted feet & shoes:** Replace rounded rectangle `Flat2DPart` footwear with sculpted anatomical vector silhouettes (`Shape2DPart` / `OutlinePart`) for `shoes` (arched vamp, toe box, heel step, outsole), `sneakers` (foxing sole, toe cap, tongue/laces), `boots`/`combat-boots`/`greaves` (calf shaft, ankle crease, sole tread), `sandals`/`waraji` (contoured foot + arched sole + straps), and `barefoot` (arched instep, heel, and toe contour) across `front`, `three-quarter`, `side`, and `back` views.
- **Continuous cinematic cartoon animation (`actor3d.ts`, `easing.ts`, `Character2D3D.tsx`):**
  - **Overlapping action & follow-through chain:** Cascade spring-damped secondary lag down the kinematic chain (`hips` → `torso` → `shoulders` → `upperArm` → `forearm` → `hand` → `head` → `hair/cloth`) so body parts settle sequentially rather than freezing on the same frame.
  - **Arc-based gesture motion & turn anticipation:** Add curved elbow/wrist transition arcs (avoiding straight-line robotic interpolation between poses) and subtle vertical dip + head-lead anticipation when turning between `front`, `three-quarter`, and `side` views.
  - **Cartoon squash-and-stretch & continuous moving holds:** Add volume-preserving squash-and-stretch impulses on footsteps, landings, turns, and emotional beats (`shocked`, `laughing`, `shrug`, `slam_desk`), plus continuous organic breathing/weight-shift/micro-gesture holds so characters never feel stiff or frozen.

### Impact on Existing Videos

**Yes — existing videos will re-render with higher-detail 2D face/body/shoe illustrations and smoother, more fluid cartoon animation.** All existing `script.json` files remain 100% schema-compatible and require no edits; timing durations, character world positions, and QA bounds remain unchanged.

## Capabilities

### New Capabilities

- `character-face-illustration`: Anatomical 2D facial illustration for eyes/eyelids/irises, tapered expressive eyebrows, sculpted noses and ears, natural lips/mouths, and hairline-shaded hair across all profile views.
- `character-body-and-footwear`: Anatomical neck-to-torso and pelvis-to-thigh body proportions plus sculpted vector footwear and barefoot silhouettes across `front`, `three-quarter`, `side`, and `back` views.
- `character-cinematic-animation`: Continuous overlapping follow-through chains, arc-based gesture transitions, turn anticipation, footstep/beat squash-and-stretch, and fluid cartoon-style moving holds.

### Modified Capabilities

<!-- Existing character-face-and-hair requirements (contoured head outlines and organic hair silhouettes) remain intact and are extended by these new capabilities. -->

## Impact

- **Renderer & animation math:** `remotion/lib/actor3d.ts`, `remotion/lib/easing.ts`, `remotion/lib/profileShapes.ts`, `remotion/three/Character2D3D.tsx`, `remotion/three/CharacterAppearanceLayers.tsx`, `remotion/three/ProfileParts.tsx`, plus new pure helper module(s) for sculpted face/footwear shapes and kinematic follow-through.
- **Tests:** `tests/remotion/face-hair.test.ts`, `tests/remotion/character2d3d.test.ts`, `tests/remotion/story-actions.test.ts`, `tests/remotion/side-views.test.ts`, plus new focused tests for footwear/anatomy shapes and cinematic motion continuity.
- **Docs:** `docs/CHARACTER_BIBLE.md` (document upgraded facial anatomy, sculpted footwear, and cinematic cartoon animation principles).
- **Constraints:** 100% free/OSS, deterministic across parallel CPU render workers, zero `script.json` schema breaking changes.
