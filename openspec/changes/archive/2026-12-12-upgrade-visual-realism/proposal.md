# Proposal

## Why

Several core visual layers still read as overly blocky or sparse in rendered videos: houses and buildings are flat textured boxes, aerial/drone shots expose empty ground voids around the main stage, roads end in visible hard cutoffs, cars and motorcycles lack realistic structural details, 2D character faces use a uniform pill rectangle with blocky hair caps, and non-canine/non-porcine/non-crocodilian animals fall back to boxy primitive stacks. Upgrading these seven visual layers together raises overall production realism while keeping the free, offline, CPU-friendly Three.js + bold-ink illustrated style intact.

## What Changes

- **Realistic infrastructure (houses, buildings, commercial blocks):** Upgrade procedural houses, town buildings, and skyline towers in `Environments.tsx`, `SetPieces.tsx`, and `textures.ts` with architectural silhouettes—pitched/overhanging eaves, roof parapets and rooftop mechanicals/water tanks, recessed window frames and awnings, porches/balconies, and ground-floor storefronts.
- **Dense aerial city & community fill:** Expand `AerialInfrastructure` in `Environments.tsx` (and its activation across high-angle, drone, birds-eye, and wide orbit shots in `Scene3D.tsx`) to populate multi-ring era-appropriate city blocks, residential communities, yards, fences, trees, streetlights, and parked vehicles all the way to the fog horizon so aerial views never show empty ground voids.
- **Continuous, never-cut roads:** Extend ground roads, centerlines, shoulders, curbs, and highway decks past the atmospheric fog far-clip (`>= 180` units) and connect cross-streets / T-junctions cleanly so roads never terminate in visible cutoffs inside any camera framing.
- **Realistic car and motorcycle illustrations:** Upgrade sedan/car dressing and props (`dressing/outdoor.tsx`, `Props3D.tsx`, `ExtraProps3D.tsx`) with sculpted wheel arches, alloy rims, side mirrors, recessed headlights/taillights, front grilles, bumper trim, and cabin pillars; upgrade motorcycles with spoked/alloy wheels, angled front forks, sculpted fuel tank, seat, exhaust pipe, fenders, handlebars, mirrors, and headlight.
- **Realistic 2D character face shapes:** Replace the uniform front-view pill head (`Character2D3D.tsx`) with an anatomical contoured head silhouette (cranium, subtle temple/cheekbone taper, jawline, rounded chin, and ear contour) and refine `three-quarter` and `side` head outlines (`profileShapes.ts`) while keeping all facial features, glasses, beards, hats, and hair anchors aligned.
- **Realistic 2D character hair shapes:** Upgrade hair styles (`CharacterAppearanceLayers.tsx`, `profileShapes.ts`, `ProfileParts.tsx`) from blocky rectangles to organic Bézier-contoured crowns, tapered sideburns/temples, layered strand/parting lines, natural hairlines, and subtle highlight bands across front, three-quarter, side, and back views.
- **Realistic animal illustrations:** Upgrade the shared `quadruped`, `bird`, and `aquatic` animal builders (`Animals3D.tsx`, `animal3d.ts`) from boxy primitive stacks to sculpted anatomical silhouettes (tapered chests/haunches, articulated necks/heads/muzzles/beaks/wings/tails/paws/hooves, and species-accurate markings) matching the quality of the existing canine, porcine, and crocodilian rigs.

Existing videos would render differently if rendered again, with noticeably richer buildings, fuller aerial communities, continuous roads, detailed cars/motorcycles, more realistic 2D character faces and hair, and anatomical animals. Scripts need no changes and no new schema fields are required.

## Capabilities

### New Capabilities
- `infrastructure-and-roads`: Realistic architectural details for houses and buildings plus horizon-continuous roads with no visible cut ends.
- `aerial-community-fill`: Dense, era-aware city and community coverage for aerial and high-altitude shots with no empty ground voids.
- `vehicle-illustrations`: Sculpted, realistic 3D car and motorcycle illustrations with proper wheels, trim, lighting fixtures, and proportions.
- `character-face-and-hair`: Contoured, anatomical 2D character face shapes and organic layered hair shapes across front, three-quarter, side, and back views.
- `animal-illustrations`: Sculpted anatomical 3D animal illustrations across quadruped, bird, and aquatic species.

### Modified Capabilities

None.

## Impact

- **Code:** `remotion/three/Environments.tsx`, `remotion/three/Scene3D.tsx`, `remotion/three/SetPieces.tsx`, `remotion/three/textures.ts`, `remotion/three/dressing/outdoor.tsx`, `remotion/three/Props3D.tsx`, `remotion/three/ExtraProps3D.tsx`, `remotion/three/Character2D3D.tsx`, `remotion/three/CharacterAppearanceLayers.tsx`, `remotion/three/ProfileParts.tsx`, `remotion/lib/profileShapes.ts`, `remotion/three/Animals3D.tsx`, `remotion/lib/animal3d.ts`, plus pure layout/geometry helpers in `remotion/lib/`.
- **Tests:** New and updated unit tests in `tests/remotion/` covering road horizon span, aerial community density bounds, vehicle geometry integrity, face/hair outline anchor alignment, and animal rig coverage, plus multi-view visual contact sheets (`npm run check-scenes -- <script.json> --sheet`).
- **Docs:** Update `docs/CHARACTER_BIBLE.md` (face & hair shapes) and `docs/STYLE_GUIDE.md` / `README.md` (infrastructure, aerial communities, vehicles, animals).
- **Performance:** All additions remain 100% free, offline, and CPU-only, using shared cached geometries/textures and `castShadow={false}` on distant aerial rings.
