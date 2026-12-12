# Tasks

## 1. Realistic Infrastructure & Horizon-Continuous Roads

- [x] 1.1 Upgrade `getFacadeTexture` in `remotion/three/textures.ts` (recessed window frames, mullions, balcony ledges, ground-floor storefronts) and build reusable `DetailedHouse3D` and `DetailedCityBlock3D` components (pitched eaves, foundation plinths, doorways/awnings, parapet cornices, rooftop HVAC/water-tank/penthouse fixtures), wiring them into `remotion/three/Environments.tsx` and `remotion/three/SetPieces.tsx`; verify with unit checks in `tests/remotion/infrastructure-roads.test.ts` and `npm run typecheck`.
- [x] 1.2 Define `ROAD_HORIZON_SPAN` (`>= 180` units, exceeding fog far-clip) in `remotion/lib/environment3d.ts` and extend all outdoor ground roads, lane markings, shoulders, curbs, `AerialInfrastructure` streets/highways, and elevated roadway decks in `remotion/three/Environments.tsx` and `remotion/three/ExtraProps3D.tsx` past the fog far-clip with flush cross-street intersections (zero cut ends); verify with unit assertions in `tests/remotion/infrastructure-roads.test.ts` (`npx vitest run tests/remotion/infrastructure-roads.test.ts`).

## 2. Dense Era-Aware Aerial Community Fill

- [x] 2.1 Implement pure `aerialCommunityLayout(opts)` in `remotion/lib/aerialLayout.ts` generating multi-ring era-appropriate city blocks, provincial/barangay neighborhoods, or historical/colonial villages with full perimeter coverage out to the fog horizon and a guaranteed clear central stage footprint; verify with unit tests in `tests/remotion/aerial-layout.test.ts` checking zero central-stage overlap, quadrant coverage (no empty ground voids), and era compliance.
- [x] 2.2 Wire `aerialCommunityLayout` into `AerialInfrastructure` in `remotion/three/Environments.tsx` (using `DetailedHouse3D`, `DetailedCityBlock3D`, trees, yards, streetlights, and parked vehicles with `castShadow={false}` on outer rings) and broaden `hasAerialShot` detection in `remotion/three/Scene3D.tsx` to cover all elevated/aerial camera presets; verify visually on a contact sheet (`npm run check-scenes -- <scratch-aerial.json> --sheet`) showing continuous city/community coverage and zero cut roads.

## 3. Realistic Car & Motorcycle Illustrations

- [x] 3.1 Create `remotion/three/Vehicles3D.tsx` with cached sculpted `SedanCar3D` (carved wheel arches, grounded rubber tires + alloy rims at `y = 0`, front grille, recessed headlights/taillights, bumpers, side mirrors, cabin pillars, license plate) and `Motorcycle3D` (two grounded wheels at `y = 0`, angled forks, front fender, headlight, handlebars with mirrors, sculpted fuel tank, finned engine block, contoured seat, exhaust muffler, rear taillight); wire into `remotion/three/dressing/outdoor.tsx`, `remotion/three/Props3D.tsx`, and `remotion/three/ExtraProps3D.tsx`.
- [x] 3.2 Add geometry grounding and proportion unit tests in `tests/remotion/vehicles.test.ts` and render a visual contact sheet (`npm run check-scenes -- <scratch-vehicles.json> --sheet`) inspecting sedan cars and motorcycles from front, three-quarter, and side angles; verify `npx vitest run tests/remotion/vehicles.test.ts tests/remotion/dressing.test.ts` passes.

## 4. Realistic 2D Character Face & Hair Shapes

- [x] 4.1 Add anatomical `FRONT_HEAD_OUTLINE` (rounded cranium, subtle temple/cheekbone taper, jawline, chin) and refine `HEAD_OUTLINES["three-quarter"]` and `HEAD_OUTLINES["side"]` in `remotion/lib/profileShapes.ts` while preserving the head bounding box and `SIDE_FACE` feature anchors, and render the contoured front head with refined ear contours and jaw shading in `remotion/three/Character2D3D.tsx`; verify with anchor-alignment unit tests in `tests/remotion/face-hair.test.ts` and `npx vitest run tests/remotion/face-hair.test.ts tests/remotion/side-views.test.ts`.
- [x] 4.2 Upgrade front hair styles in `remotion/three/CharacterAppearanceLayers.tsx` and side/3Q hair silhouettes in `remotion/lib/profileShapes.ts` and `remotion/three/ProfileParts.tsx` from blocky rectangles to organic Bézier-contoured crowns, natural hairlines, tapered temples/sideburns, and subtle layered strand/sheen accents across all four facing views; verify visually on a multi-view contact sheet (`npm run check-scenes -- <scratch-face-hair.json> --sheet`) testing multiple hair styles with hats, glasses, and beards across front, 3/4, side, and back views.

## 5. Realistic Animal Illustrations

- [x] 5.1 Upgrade `QuadrupedBody`, `BirdBody`, and `AquaticBody` in `remotion/three/Animals3D.tsx` (and supporting proportion presets in `remotion/lib/animal3d.ts`) to sculpted anatomical silhouettes (tapered chests/haunches, articulated necks/heads/muzzles/beaks/wings/fins/tails, grounded paws/hooves/feet at `y = 0`, and species-specific details for horse, cow/carabao, cat, goat/sheep, deer, lion/tiger, elephant, eagle, chicken, pigeon/crow, fish/shark/whale).
- [x] 5.2 Add grounding and species-coverage unit tests in `tests/remotion/animals.test.ts` and render a visual contact sheet (`npm run check-scenes -- <scratch-animals.json> --sheet`) inspecting quadrupeds, birds, and aquatic species; verify `npx vitest run tests/remotion/animals.test.ts` passes.

## 6. Documentation & Final Integration Verification

- [x] 6.1 Update `docs/CHARACTER_BIBLE.md` (contoured face shapes and organic hair shapes) and `docs/STYLE_GUIDE.md` / `README.md` (realistic infrastructure, aerial community fill, continuous roads, sculpted vehicles, and anatomical animals) so docs accurately reflect the upgraded visual layers.
- [x] 6.2 Run `npm run typecheck` and `npm test` across the full repository and confirm all checks pass with zero errors.
