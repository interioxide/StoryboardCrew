# Design

## Context

See `proposal.md` for motivation and scope. Currently:
- `remotion/three/Environments.tsx` hardcodes exact water geometry:
  - `waterLayout === "full"` → `baseY = -0.55` (entire scene is open water)
  - `waterLayout === "ocean-front"` → shoreline at `z = 4.65`, water at `z > 4.65`, `baseY = -0.16`
  - `waterLayout === "river-bank"` → bank at `z = 4.72`, water at `z > 4.72`, `baseY = -0.22`
  - `waterLayout === "horizon"` → shoreline at `z = -8.05`, water at `z < -8.05`, `baseY = -0.12`
  - `ground.road` → road strip spanning `z ∈ [-2.12, 2.12]`
- `src/script/checks.ts` has a single advisory warning (lines 978–988) checking only `["ship", "warship", "boat", "submarine"]` against `ocean-front`/`river-bank`/`horizon`, ignoring `water.layout: "none"`, `fishing-boat`, animals, dressing, characters, and land objects in water.
- `remotion/lib/dressing.ts` handles furniture de-overlapping and tabletop Y snapping (`tabletopSurfaceAt`, `snapToTabletopY`).
- Per `docs/ARCHITECTURE.md`, `src/` may import pure math from `remotion/lib/`, while `remotion/` may only `import type` from `src/`.

## Goals / Non-Goals

**Goals:**
- Establish one pure-TypeScript spatial-domain and world-zone module (`remotion/lib/worldPlacement.ts`) shared by `src/script/checks.ts`, `remotion/three/Environments.tsx`, `remotion/lib/stageCast.ts`, and `remotion/three/Scene3D.tsx`.
- Catch physically impossible placements early at `npm run validate` time with clear, self-correcting error messages for AI agents.
- Ground valid scenes deterministically at render time (waterline Y, ship deck Y, indoor wall plane) without adding runtime overhead or randomness.
- Provide a clean `placement: "free"` escape hatch for intentionally surreal scenes.

**Non-Goals:**
- Full 3D physics simulation or arbitrary mesh-vs-mesh collision detection.
- Moving or teleporting invalid props sideways at render time (invalid horizontal placements must be caught and fixed in `script.json` during validation; only vertical/flush grounding happens automatically at render time).
- Modifying 2D template or `geoMap` scenes.

## Decisions

### 1. Single Source of Truth for World Zones (`remotion/lib/worldPlacement.ts`)
- **Decision:** Export shared geometric constants (`WATER_LAYOUT_METRICS`, `ROOM_WALL_BOUNDS`, `ROAD_Z_BOUNDS`) from `remotion/lib/worldPlacement.ts` and import them in both `remotion/three/Environments.tsx` and `src/script/checks.ts`.
  - `worldZonesFor(scene3d)` returns:
    - `isRoom`, `isUnderwater`, `isSpace`, `isMicro`, `isVehicleInterior`, `isOutdoor`
    - `waterLayout` (`"none" | "horizon" | "ocean-front" | "river-bank" | "full"`)
    - `waterY`: exact surface Y for the active `waterLayout`
    - `isPointInWater(x, z)`: deterministic check using `WATER_LAYOUT_METRICS`
    - `decks`: array of `{ x, z, halfW, halfD, rotY, deckY }` derived from watercraft props (`ship`, `warship`, `boat`, `fishing-boat`) and `island` props (scaled by `prop.scale ?? 1`), plus `deckHeightAt(x, z)`
- **Why over alternatives:** Duplicating shoreline numbers in `checks.ts` already caused drift (`4.5` vs `4.65` vs `4.72`, `-7.8` vs `-8.05`). Exporting one constant table from `remotion/lib/worldPlacement.ts` guarantees validator and renderer always agree.

### 2. Object Domain Taxonomy (`PlacementDomain`)
- **Decision:** Classify every built-in `Prop3dSpec["type"]`, `DressingKind`, `AnimalSpecies`, and optional `catalog.json` `domain` field into a small set of domains:
  - `water-surface`: `ship`, `warship`, `boat`, `fishing-boat` (and watercraft-tagged `.glb` models)
  - `underwater`: `submarine` (also allowed on `water-surface`), `coral`, `kelp`, `fish`, `shark`, `whale`, `octopus`, `jellyfish`, `sea-turtle`, `shipwreck`
  - `airborne`: `airplane`, `helicopter`, `hot-air-balloon`
  - `space`: `planet`, `satellite`, `asteroid`, `space-station`, `ufo`
  - `land-vehicle`: `car`, `motorcycle`, `truck`, `bus`, `tank`, `carriage`
  - `outdoor-land`: `house`, `building`, `factory`, `tower`, `streetlight`, `fence`, `bush`, `flowers`, `tree`
  - `island`: `island` (requires water layout; acts as land deck support)
  - `indoor-floor`: `sofa`, `bed`, `fridge`, `bookshelf`, `nightstand`, `tv`, `rug`, `floor-lamp`, `electric-fan`
  - `wall-mounted`: `poster`, `calendar`, `wall-phone`, `clock`, `window`, `door`, `sticky-note`
  - `land-actor`: characters and land animals
  - `any`: generic props (`desk`, `crate`, `cash-stack`, `coin-stack`, `trophy`, `flag`, etc.) that can live indoors or outdoors on land or on a ship deck.
- **Why over alternatives:** Enumerating explicit domains in one typed map is simple, fast, exhaustive, and easy to extend whenever new props or animals are added.

### 3. Validation Severity Split & `placement: "free"` Escape Hatch
- **Decision:**
  - **Blocking errors (`checkScriptJson`):** Physically impossible placements — watercraft with no water / indoors / on land; land vehicles, outdoor buildings, land animals, or characters standing unsupported in water; underwater-only objects on dry land; space-only objects outside space; airborne vehicles inside a room; wall-mounted dressing with no room enclosure.
  - **Advisory warnings (`sceneWarnings`):** Contextually unusual but physically possible placements — e.g., indoor furniture (`sofa`, `bed`, `fridge`) placed outdoors on land, or tabletop items floating with no surface beneath.
  - **Override:** Add optional `placement?: "logical" | "free"` (default `"logical"`) on `Scene3dSchema`, `Prop3dSchema`, `DressingItemSchema`, and `AnimalSpecSchema` in `src/script/scriptJson.ts`. When `"free"`, habitat checks are skipped for that scene or item.
- **Why over alternatives:** Making impossible placements blocking stops broken renders from slipping through `npm run validate`, while `placement: "free"` preserves creative freedom for surreal/metaphorical visuals.

### 4. Deterministic Render-Time Grounding
- **Decision:** In `remotion/three/Scene3D.tsx` (and `remotion/lib/stageCast.ts` / `Props3D.tsx`):
  - If a watercraft prop has `y === undefined`, snap its base to `zones.waterY` (plus wave bob in `Props3D.tsx`).
  - If a character or `any`-domain prop has `y === undefined` and its `(x, z)` lies inside a ship/boat/island deck (`deckHeightAt(x, z) > 0`), elevate it to `deckY` so sailors stand naturally on deck.
  - In `isRoom` scenes, clamp indoor `WALL_DRESSING` items that sit near the back/side wall plane flush against the wall (`z ≈ backWallZ + 0.04`) so frames never hover awkwardly off-wall.
- **Why over alternatives:** Auto-grounding vertical heights eliminates tedious manual `y` tuning in `script.json` and matches the existing `snapToTabletopY` pattern already used in `Scene3D.tsx`.

### 5. Agent Alignment
- **Decision:** Update `.claude/agents/scene-director.md` with a compact "Real-World Placement Rules" table (shoreline Z-bounds, deck boarding, `placement: "free"` escape hatch) and `.claude/agents/scene-reviewer.md` with a physical-habitat check item, then run `npm run sync-agents`.

## Risks / Trade-offs

- **Existing scripts with loose placements may fail `npm run validate`** → Mitigation: Run `npm test` (including `tests/script/checks.test.ts`) to ensure all test fixtures and realistic scenes pass, and give every error message an exact copy-pasteable fix hint plus the `placement: "free"` escape hatch.
- **Deck bounding boxes are rectangular approximations of curved hulls** → Mitigation: Size each vessel's deck box conservatively to the walkable midship waist (matching `Props3D.tsx` hull geometry) so characters never stand on air beyond the bow or stern.
- **Custom `setPieces` without typed `kind`** → Mitigation: Keep `setPieces` unrestricted by default unless their `id` or `label` clearly matches a watercraft/habitat tag or an explicit `domain` is added later, avoiding false positives on abstract diagrams.
