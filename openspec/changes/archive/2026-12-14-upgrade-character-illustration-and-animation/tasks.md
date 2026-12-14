# Tasks

## 1. Pure Anatomy & Footwear Shape Builders

- [x] 1.1 Create `remotion/lib/anatomyShapes.ts` with pure `THREE.Shape` / `Pt[]` builders for anatomical front/side ears (helix + concha), front nose bridge + tip shadow, tapered eyebrow contours, upper-eyelid fold creases, pelvis bridge, and sculpted footwear/barefoot silhouettes (`shoes`, `sneakers`, `boots`, `combat-boots`, `greaves`, `sandals`, `waraji`, `barefoot`) across `front`, `side`, and `back` views; add unit tests in `tests/remotion/anatomy-shapes.test.ts` verifying non-degeneracy, symmetry, and bounding boxes.

## 2. Realistic 2D Face & Hair Illustration

- [x] 2.1 Upgrade eyes and eyebrows in `remotion/three/Character2D3D.tsx`: add subtle iris rings around pupils, dual specular catchlights, top-of-sclera shadow under the upper lid, curved upper-eyelid fold creases tracking `blinkAmt` and expressions, and tapered eyebrow shapes from `anatomyShapes.ts` with speech-emphasis micro-lift; verify in `tests/remotion/character2d3d.test.ts`.
- [x] 2.2 Upgrade nose, ears, lips, and hairline shading in `remotion/three/Character2D3D.tsx`, `remotion/three/ProfileParts.tsx`, and `remotion/three/CharacterAppearanceLayers.tsx`: render sculpted front nose bridge + nostril/tip shadow, refined 3/4 nose nostril accent, anatomical contoured ears across `front`/`three-quarter`/`side`, natural upper-lip and lower-lip chin shadow on unstyled mouths, and soft hairline cast shadow + strand-sheen curves across hair styles; verify in `tests/remotion/face-hair.test.ts`.

## 3. Anatomical Body Shape & Sculpted Footwear

- [x] 3.1 Upgrade neck, pelvis, and build-scaled limb proportions in `remotion/three/Character2D3D.tsx` and `remotion/lib/actor3d.ts`: add chin-cast neck shadow, contoured pelvis/hip bridge joining torso cleanly to upper thighs, and build-aware `limbScale` (`slim`, `average`, `stocky`, `feminine`) scaling arm/leg ribbon widths; verify in `tests/remotion/character2d3d.test.ts`.
- [x] 3.2 Extract and upgrade footwear rendering into a reusable sculpted `Footwear2D` component in `remotion/three/Character2D3D.tsx` (using `anatomyShapes.ts`) for standing, walking, seated, and kneeling views (`shoes`, `sneakers`, `boots`, `combat-boots`, `greaves`, `sandals`, `waraji`, `barefoot`) across `front`, `three-quarter`, `side`, and `back`; verify in `tests/remotion/anatomy-shapes.test.ts` and `tests/remotion/character2d3d.test.ts`.

## 4. Continuous Cinematic Cartoon Animation

- [x] 4.1 Add stateless finite-difference overlapping follow-through (`wristLagL`, `wristLagR`, curved elbow-lead transition arc), turn-dip anticipation (`turnDipY` passing through `three-quarter`), and footstep/reaction volume-preserving squash-and-stretch (`stepSquash` with `|scaleX * scaleY - 1| < 0.02`) in `remotion/lib/actor3d.ts`; add unit tests in `tests/remotion/story-actions.test.ts` and `tests/remotion/character2d3d.test.ts` verifying smoothness (`moved < 0.3`), arc curvature, follow-through settle, and volume preservation.
- [x] 4.2 Wire `wristLagL`, `wristLagR`, `turnDipY`, and speech-emphasis brow micro-lift into `remotion/three/Character2D3D.tsx` so hands, elbows, head, and torso flow continuously across gestures, turns, and walking cycles; verify with `tests/remotion/character2d3d.test.ts` and `tests/remotion/story-actions.test.ts`.

## 5. Docs & Full Verification

- [x] 5.1 Update `docs/CHARACTER_BIBLE.md` to document the upgraded facial anatomy (irises, lid creases, tapered brows, sculpted nose/ears, natural lips, hairline shading), sculpted footwear, body proportions, and continuous cartoon animation follow-through/arc/squash-stretch rules.
- [x] 5.2 Run `npm run typecheck` and `npm test` and confirm all checks pass with zero regressions.
