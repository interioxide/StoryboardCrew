# Proposal

## Why

2D articulated characters in 3D scenes still read as geometric cut-outs during close-ups and orbiting camera moves: eyes and open mouths rely on flat rounded rectangles, front noses use a straight stick + bar, torso folds are rectangular planes, hands stack thick-stroked pills, bare feet render as a side-profile blob with a dark toe block, and 16-way camera orbits pop visibly whenever a turn crosses `front`, `side`, or `back` sector boundaries. Upgrading these seven illustration and turn-interpolation layers raises visual polish across every video while staying 100% procedural, free/OSS, and CPU-only.

## What Changes

- **Phase 1 — Continuous 16-way smooth 3D camera animation & rig morphing:**
  - Replace the sector-gated linear lerp in `viewWhileTurning` (`remotion/lib/actor3d.ts`) and its `11.25°` boolean `hasCameraAngle` cliff with continuous `relYaw` trigonometric interpolation across all `360°`.
  - Resample `FRONT_HEAD_OUTLINE` and `HEAD_OUTLINES` (`three-quarter`, `side`, `back-three-quarter`) to vertex-matched `N`-point closed contours so the skull silhouette morphs smoothly across `relYaw` with zero frame snaps.
  - Ramp arm/leg `z` depth smoothly with `sin(relYaw)` and softly taper receding ears and far eyes toward `scaleX → 0` at the head silhouette edge before hiding.
  - Feed camera elevation pitch from `Scene3D` / `camera3d` into a subtle vertical face/chin parallax shift during crane, `drone-orbit`, and `object-dive` moves.
- **Phase 2 — Face, Nose, and Mouth illustration polish:**
  - Upgrade eyes to sculpted per-`eyeShape` (`round`, `almond`, `hooded`, `wide`) `THREE.Shape` sclera contours with tapered curved upper-lash arcs, curved blink lines, and a lower-iris highlight crescent.
  - Add mood-driven facial cel-shading (curved cheek/temple core shadow opposite `rimX` and under-chin cast shadow on the neck).
  - Replace the front nose stick + bar with a clean sculpted bridge shadow wedge, tip arc, and subtle nostril hints (plus optional `noseShape`: `straight | button | aquiline | broad` in `CharacterAppearanceSchema.facialFeatures`), and drive `ThreeQuarterNose` protrusion/offset continuously from `relYaw`.
  - Upgrade open speaking/shouting mouths (`CurvedMouth2D`) from `Flat2DPart` rounded rectangles to contoured organic upper-arch/lower-jaw shapes with fitted teeth and tongue, taper closed smile/frown stroke ends with a subtle lower-lip shadow crescent, and foreshorten 3/4 mouths continuously with `relYaw`.
- **Phase 3 — Body, Hands, and Barefoot illustration polish:**
  - Replace rectangular `planeGeometry` torso creases and `SideTorsoPart` flank shadow bars with tapered curved `THREE.Shape` folds (armpit folds reactive to arm lift) and a clipped side-torso core shadow.
  - Apply subtle far-limb depth darkening (~8–12%) in 3/4 and side views and upgrade `sampleRibbonHalfWidth` (`remotion/lib/hoseLimb.ts`) to smooth anatomical calf/forearm taper curves.
  - Redesign `cartoonHandTexture` with a sculpted Bézier palm, tapered fingers, thin (`4–5px`) open interior finger creases (relying on the existing outer silhouette halo for bold outline), subtle baked palm/knuckle cel-shading, and a dedicated `"three-quarter"` hand facing.
  - Upgrade `barefoot` in `anatomyShapes.ts` and `Footwear2D` to view-specific silhouettes (foreshortened 5-toe front bare foot, refined side bare foot with big-toe rise + staggered toe peeks + arch shadow replacing the dark `INK` toe block, and dedicated back heel/Achilles view) with a seamless bare-ankle skin bridge.

## Capabilities

### New Capabilities

_(None — all requirements extend existing durable character capabilities.)_

### Modified Capabilities

- `character-eight-way-directions`: Require continuous `360°` `relYaw` interpolation without `front`/`side`/`back` boundary pops, vertex-matched head silhouette morphing across camera orbits, smooth receding-feature scale-out and limb `z` transitions, and camera-pitch vertical face parallax.
- `character-face-illustration`: Require sculpted per-`eyeShape` contours with curved blinks and iris highlights, facial core-shadow cel-shading, sculpted front nose + continuous yaw-driven 3/4 nose projection (with optional `noseShape`), and contoured organic open viseme mouths with tapered closed strokes and 3/4 foreshortening.
- `character-body-and-footwear`: Require curved `THREE.Shape` torso folds and clipped side core shadows, far-limb depth darkening, smooth organic limb ribbon taper, view-specific barefoot silhouettes (front 5-toe, refined side with arch shadow, back heel/Achilles), and a seamless bare-ankle join.
- `hand-and-cloth-motion`: Require sculpted Bézier palms, tapered fingers, thin interior crease strokes distinct from the bold outer silhouette halo, subtle baked cel-shading, and `"three-quarter"` hand facing support.

## Impact

- **Existing videos:** Existing `script.json` files remain 100% schema-compatible and valid without edits, and **will render differently (improved)** when re-rendered: smoother 16-way camera orbits and upgraded face, nose, mouth, torso, hand, and barefoot visuals.
- **Affected code:**
  - Pure math (`remotion/lib/`, Node- and browser-safe): `actor3d.ts`, `profileShapes.ts`, `anatomyShapes.ts`, `hoseLimb.ts`, `footwear.ts`, `camera3d.ts`.
  - Three.js rendering (`remotion/three/`): `Character2D3D.tsx`, `ProfileParts.tsx`, `CharacterAppearanceLayers.tsx`, `Scene3D.tsx`.
  - Schema & docs: `src/script/scriptJson.ts` (optional `noseShape`), `docs/ARCHITECTURE.md`, `docs/CHARACTER_BIBLE.md`, `.claude/agents/scene-director.md` / `.claude/agents/art-director.md` (followed by `npm run sync-agents`).
  - Tests: `tests/remotion/` unit tests covering continuous 16-way math, vertex-matched head morphing, anatomical shapes, ribbon taper, and barefoot/hand layout.
- **Performance & constraints:** Zero paid APIs, zero network calls, zero extra render passes. Hand textures remain cached `CanvasTexture`s; head morphing operates on ~48 `Pt` vertices per frame.
