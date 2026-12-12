# Design

## Context

See `proposal.md` for motivation and scope, and `specs/*/spec.md` for behavioral contracts.

Current visual architecture across the seven target areas:
- **Infrastructure & roads (`remotion/three/Environments.tsx`, `SetPieces.tsx`, `textures.ts`):** Houses and city blocks are primarily single `InkBox` primitives wrapped in a flat `getFacadeTexture` grid. Ground roads span `96` units (`±48`), and `AerialInfrastructure` road segments span even less, exposing hard cut ends in high-angle, drone, pan, and orbit cameras.
- **Aerial community fill (`remotion/three/Environments.tsx`, `Scene3D.tsx`):** `AerialInfrastructure` renders sparse strips around the stage only when `hasAerialShot` is true, leaving bare ground voids in wide elevated shots.
- **Vehicles (`remotion/three/dressing/outdoor.tsx`, `Props3D.tsx`, `ExtraProps3D.tsx`):** Sedans use a single extruded side profile (`sedanBodyGeoCache`) with minimal exterior detail; motorcycles lack a dedicated sculpted 3D anatomical prop/dressing model matching `ride_moto` posture.
- **2D character face & hair (`remotion/three/Character2D3D.tsx`, `CharacterAppearanceLayers.tsx`, `ProfileParts.tsx`, `remotion/lib/profileShapes.ts`):** Front heads render as a uniform rounded rectangle (`Flat2DPart w={0.82} h={0.88} r={0.36}`), and several hair styles stack blocky rounded rectangles over the head instead of organic contoured silhouettes.
- **Animals (`remotion/three/Animals3D.tsx`, `remotion/lib/animal3d.ts`):** Canine (`dog`/`wolf`), porcine (`pig`), and crocodilian (`Crocodile3D.tsx`) rigs already use sculpted multi-segment anatomical builders, while other `quadruped`, `bird`, and `aquatic` species still fall back to boxy primitive stacks.
- **Constraints (`AGENTS.md`):** 100% free & open-source, offline, CPU-only friendly; `remotion/lib/` must stay React-free and browser-pure; `remotion/` may only `import type` from `src/`.

## Goals / Non-Goals

**Goals:**
- Upgrade all 7 visual layers in cohesive, independently testable modules so every upgrade can be verified visually via `npm run check-scenes -- <script.json> --sheet` and unit-tested in `tests/remotion/`.
- Preserve full backward compatibility with all existing `script.json` files (zero schema breaking changes).
- Maintain fast CPU-only render performance via module-level cached `BufferGeometry`/`CanvasTexture` instances and `castShadow={false}` on distant background rings.

**Non-Goals:**
- Introducing external paid 3D assets, photogrammetry, or GPU-only shaders/post-processing.
- Breaking existing facial feature, glasses, beard, hat, or obstacle-collision anchor coordinates.
- Rewriting `Crocodile3D.tsx` or existing canine/porcine rigs that already meet anatomical quality.

## Decisions

### 1. Modular architectural building builders & horizon-continuous roads
- **Decision:** Add reusable procedural building components (`DetailedHouse3D`, `DetailedCityBlock3D`) shared by `Environments.tsx` (`AerialInfrastructure`, `skyline` backdrop) and `SetPieces.tsx`:
  - **Houses:** pitched gable/hip roofs with overhanging eaves and fascia trim, recessed window frames with sills/shutters, front door + awning/porch step, and foundation plinth.
  - **City blocks / commercial buildings:** distinct ground-floor storefront band with awning and entry doors, upgraded `getFacadeTexture` in `textures.ts` with recessed window depth/mullions/balcony ledges, top parapet cornice, and varied rooftop fixtures (HVAC boxes, cylindrical water tanks, elevator penthouses) selected deterministically by block index.
  - **Roads:** Add a pure road-span constant (`ROAD_HORIZON_SPAN = 200`, exceeding the aerial fog far-clip of `66`–`90` by >2×) in `remotion/lib/environment3d.ts` (or a new `remotion/lib/roadLayout.ts`) and apply it consistently to `groundSpec.road`, `AerialInfrastructure` highways/avenues, and elevated highway decks so every road fades seamlessly into fog with zero cut ends; connect all secondary cross-streets flush into T-junctions or 4-way intersections with crosswalk markings.
- **Rationale:** Sharing cached building sub-parts and `getFacadeTexture` upgrades lifts both hero set pieces and aerial city blocks at once without duplicating geometry.
- **Alternative considered:** Importing `.glb` buildings per scene. Rejected because procedural era-aware blocks adapt automatically to channel palettes, lighting moods, and lit night windows with zero asset-licensing bloat.

### 2. Multi-ring era-aware aerial community fill (`aerialCommunityLayout`)
- **Decision:** Extract a pure, deterministic layout generator `aerialCommunityLayout(opts)` in `remotion/lib/aerialLayout.ts` (testable without React/WebGL) that partitions the outdoor ground plane (`-72..+72` X, `-72..+36` Z) into a clear central stage footprint plus inner, middle, and outer community rings:
  - **Modern urban:** orthogonal city blocks separated by continuous intersecting avenues and cross-streets, lined with `DetailedCityBlock3D`, sidewalks, streetlights, street trees, and parked cars.
  - **Provincial / barangay / suburban:** clustered `DetailedHouse3D` lots with yard fences, trees, covered courts, and intersecting barangay roads.
  - **Colonial / historical village:** era-matched `bahay na bato` / stucco town houses or nipa huts along continuous packed-earth lanes and foliage—never spawning modern high-rises.
  - Activate `aerialInfrastructure` in `Scene3D.tsx` for all elevated/wide aerial camera presets (`drone-*`, `birds-eye`, `high-angle`, `fly-over`, `crane-up`, `top-down`, `aerial-dive`, `orbit-*` when elevated), while disabling `castShadow` on outer rings for CPU speed.
- **Rationale:** A pure layout function lets unit tests prove zero central-stage overlap, full perimeter coverage (no empty ground quadrants), and era compliance before rendering.

### 3. Sculpted car and motorcycle builders (`Vehicles3D.tsx`)
- **Decision:** Create a dedicated `remotion/three/Vehicles3D.tsx` module (re-exported / used by `dressing/outdoor.tsx`, `Props3D.tsx`, and `ExtraProps3D.tsx`) with two cached sculpted builders grounded at `y = 0`:
  - **`SedanCar3D`:** Upgraded beveled body with carved wheel-arch cutouts, 4 grounded rubber tires with multi-spoke alloy rims and hubcaps (`bottom = 0`), front radiator grille + recessed headlights + amber turn signals, rear taillight bar + license plate, front/rear bumpers, A/B/C cabin pillars, side mirrors, and door handle/beltline trim.
  - **`Motorcycle3D`:** Two grounded rubber tires with spoked/alloy rims (`bottom = 0`), angled front telescopic forks + front mudguard + round/sleek headlight, handlebars with grips & side mirrors, sculpted teardrop/sport fuel tank over a detailed finned engine block, contoured step-seat, rear swingarm + chrome exhaust muffler + rear fender/taillight.
- **Rationale:** Centralizing vehicle geometry in one cached module ensures parked street dressing, hero props, and moving expressway traffic all get the exact same realistic upgrade.

### 4. Anatomical 2D face shapes and organic layered hair (`profileShapes.ts`, `Character2D3D.tsx`, `CharacterAppearanceLayers.tsx`)
- **Decision:**
  - **Front head silhouette:** Add `FRONT_HEAD_OUTLINE` (a smooth cubic/Catmull-Rom anatomical oval in `remotion/lib/profileShapes.ts` with slightly broader cranium, subtle temple/cheekbone contour, natural tapered jawline, and rounded chin — keeping the exact same bounding box `x ∈ [-0.41, 0.41], y ∈ [-0.02, 0.86]` and eye/mouth/ear anchor coordinates as the old `0.82 × 0.88` pill!) and render it in `Character2D3D.tsx` via `OutlinePart` (same bold-ink pipeline as `ProfileHead`), plus refined ear inner-contour arcs and subtle jaw/chin shading.
  - **Three-quarter & side head silhouettes:** Refine `HEAD_OUTLINES["three-quarter"]` and `HEAD_OUTLINES["side"]` in `remotion/lib/profileShapes.ts` for cleaner forehead-to-brow transition, natural nose bridge, defined upper/lower lip curve, and chin-to-jawline taper while preserving existing eye, mouth, ear, and hat anchor coordinates (`SIDE_FACE`).
  - **Organic hair shapes:** Upgrade the front hair presets in `CharacterAppearanceLayers.tsx` (`short`, `parted`, `curly`, `wavy`, `spiky`, `bob`, `long`, `ponytail`, `bun`, `afro`, `bald-sides`, `braid`, etc.) and matching side profiles in `profileShapes.ts` (`sideHair`) from blocky `Flat2DPart` rectangles to smooth `Shape` / `outline()` silhouettes that hug the contoured cranium, taper cleanly into temples/sideburns, include natural hairline curves (parting notches, soft fringe locks), and add a subtle low-opacity highlight sheen band + strand contour lines.
- **Rationale:** Preserving the exact head bounding box and `SIDE_FACE` anchors guarantees zero regressions on expressions, lip-sync, glasses, facial hair, hats, and face FX across all 940+ existing tests.

### 5. Sculpted anatomical animal builders (`Animals3D.tsx`)
- **Decision:** Upgrade the three shared procedural builders in `remotion/three/Animals3D.tsx` (`QuadrupedBody`, `BirdBody`, `AquaticBody`) to match the sculpted anatomical standard of the existing canine/porcine/crocodilian rigs:
  - **Quadrupeds:** Replace single box torsos with multi-segment tapered chest + waist + rounded haunches, sculpted sloping neck, species-profiled head/snout/muzzle, anatomically positioned ears/horns/mane/trunk (for horse, cow/carabao, cat, goat/sheep, deer, lion/tiger, elephant), tapered upper/lower articulated legs with distinct paws or hooves grounded at `y = 0`, and segmented curved tails.
  - **Birds:** Sculpted teardrop breast/torso, smooth neck + head + species-accurate hooked/pointed/flat beak, layered multi-feather articulated wings (primary + secondary feathers), fanned tail feathers, and slender toes/talons.
  - **Aquatic:** Tapered hydrodynamic spindle body (lathed/extruded profile), contoured head/snout/gills, swept dorsal and pectoral fins, and forked/fluked caudal tail with smooth sinusoidal undulation.
- **Rationale:** Upgrading the 3 archetype builders with species-specific detail switches lifts every animal species in `ANIMAL_SPECIES` consistently while keeping geometry count low and CPU-fast.

## Risks / Trade-offs

- **[Risk] Higher polygon/draw-call count in aerial city scenes slowing CPU renders** → Share cached `BufferGeometry` and `CanvasTexture` instances at module level, disable `castShadow` on outer aerial rings, and benchmark a 10-second aerial scene render to verify render time stays fast.
- **[Risk] Contoured face/hair silhouettes misaligning with existing hats, glasses, or beards** → Keep the front head bounding box (`w = 0.82, h = 0.88`) and `SIDE_FACE` anchor points invariant, and add explicit anchor-bounds unit tests in `tests/remotion/face-hair.test.ts` plus multi-view contact-sheet checks with hats, glasses, and beards.
- **[Risk] Scope size across 7 visual areas** → Structure `tasks.md` into 5 independent, verifiable groups (1: Infrastructure & Roads, 2: Aerial Community Fill, 3: Cars & Motorcycles, 4: 2D Character Face & Hair, 5: Animals, plus Group 6: Integration & Full Checks) so each group lands with its own unit tests and visual verification before moving to the next.
