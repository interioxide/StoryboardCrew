# Design

## Context

See `proposal.md` for motivation and scope. Currently, procedural watercraft in this repo are split across `remotion/three/Props3D.tsx` (`ship`, `fishing-boat`) and `remotion/three/ExtraProps3D.tsx` (`wooden-skiff`, `warship`), while custom modular vessels in `script.json` rely on `remotion/three/SetPieces.tsx` primitives (`rounded-box`, `prism`).

- `wooden-skiff` is built from three `InkBox` primitives (`ExtraProps3D.tsx`).
- `fishing-boat`, modern `ship`, and `warship` use vertical 2D `THREE.ExtrudeGeometry` slabs (`makeSampanHullGeo`, `makeShipHullGeo`, `makeWarshipHullGeo`), yielding vertical walls and flat solid tops with no hollow cockpit or sheer curvature.
- Historic `ship` (pre-1900 galleon/carrack) uses a side-profile `THREE.ExtrudeGeometry` (`makeGalleonSideHullGeo`), yielding flat rectangular bow and stern walls from front/3/4 angles.
- Walkable deck elevations are registered in `DECK_SPECS` (`remotion/lib/worldPlacement.ts`), consumed every frame by `stageCast.ts` via `deckHeightAt(zones, x, z)`. Currently `DeckSupport` only supports flat horizontal `deckY`, and `worldZonesFor` ignores `setPiece` parts narrower than `1.5u` (excluding canoes and gangplanks).
- Collision bounds live in `PROP_FOOTPRINT` (`remotion/lib/obstacles3d.ts`), and pure-TS geometry builders live in `remotion/lib/geo/` (Node-testable, zero React).

## Goals / Non-Goals

**Goals:**
- Provide a single, deterministic, pure-TS multi-station 3D hull lofter (`remotion/lib/geo/hull.ts`) that produces curved, watertight, outward-wound `THREE.BufferGeometry` with realistic sheer, keel rocker, bilge/tumblehome cross-sections, pointed bows, and either a hollow cockpit or recessed walkable deck.
- Upgrade all 5 procedural watercraft renders (`wooden-skiff`, `fishing-boat`, historic `ship`, modern `ship`, `warship`) into a cohesive `remotion/three/Watercraft3D.tsx` module using lofted hulls and refined nautical fittings.
- Support realistic character onboarding on boats and ships: optional `boarding: "gangplank" | "ladder" | "none"` on `ship`/`warship`, sloped walkable gangplank elevation in `worldPlacement.ts`, and recessed hollow-cockpit floor grounding for small boats so near-side gunwales naturally occlude characters' lower legs.
- Expose `"boat-hull"` with `hullStyle` presets in `SET_PIECE_SHAPES` (`src/script/scriptJson.ts`) and `remotion/three/SetPieces.tsx` so custom `setPieces` can build canoes, *boloto*, *balangay*, junks, and hero ship decks with curved geometry and automatic walkable deck registration.
- Keep triangle counts CPU-only friendly (~600–1,400 tris per hull), strictly cached, and compatible with both PBR (`SurfaceMaterial`) and `Inked` outlines.

**Non-Goals:**
- Adding external `.glb` downloads or paid assets (remains 100% procedural Three.js geometry).
- Real-time fluid dynamics, wake particle simulation, or per-frame vertex deformation of hull meshes.
- Adding new skeletal climbing animation cycles for vertical ladders (existing `climb` / `walk` actions pair with the boarding structures).

## Decisions

### 1. Multi-Station Cross-Section Lofter (`remotion/lib/geo/hull.ts`)
- **Decision:** Implement a parametric longitudinal lofter in `remotion/lib/geo/hull.ts` (mirroring `remotion/lib/geo/organic.ts` and `latheProfiles.ts`) that samples `N_u` longitudinal stations (`u ∈ [0, 1]`, stern at `-L/2` to bow at `+L/2`) and sweeps a parameterized symmetric cross-section `(halfBeam(u, s), y(u, s))` across each station.
- **Profile functions per `HullStyle` (`"skiff" | "dugout" | "sampan" | "galleon" | "junk" | "cargo" | "warship"`):**
  - `beamAt(u)`: Smoothly tapers bow (`u → 1`) to a sharp stem (`beam → 0` or narrow transom for `junk`) and stern (`u → 0`) to either a pointed double-ender (`skiff`, `dugout`, `sampan`) or a rounded/raked transom (`galleon`, `junk`, `cargo`, `warship`).
  - `sheerAt(u)`: Elevation of the gunwale/bulwark top along the hull (classic U-shaped sheer rise at bow & stern for boats; sweeping waist dip + towering sterncastle rise for `galleon`; forward forecastle sheer for `cargo`/`warship`).
  - `keelAt(u)`: Keel rocker curve curving upward at bow and stern so the underside reads as a boat hull rather than a flat slab.
  - `sectionProfile(u, s)`: Cross-section curve from keel (`s = 0`) through V-deadrise / rounded bilge to gunwale (`s = 1`), modulated by bow flare (`flare > 0` near bow for `cargo`/`warship`/`skiff`) or historic tumblehome (`tumblehome > 0` above mid-hull for `galleon`).
- **Hollow Cockpit vs. Recessed Deck Topology:**
  - **Hollow open boats (`skiff`, `dugout`, `sampan`, or `hollow: true`):** Build 4 stitched surface strips with creased edge seams: (a) outer hull skin from keel to outer gunwale, (b) gunwale top cap rim (`wallThickness ≥ max(0.06, beam * 0.08)`), (c) inner hull lining descending from inner gunwale down to `floorY`, and (d) interior floor deck at `floorY`.
  - **Decked ships (`galleon`, `junk`, `cargo`, `warship`, or `hollow: false`):** Build outer hull skin + bulwark rim + recessed walkable deck surface at exact `deckY` (matching `DECK_SPECS`), with stepped forecastle/sterncastle caps for `galleon`.
- **UV & Normal Strategy:** Parameterize `U` by longitudinal station `u` and `V` by normalized girth, with duplicated vertices along the gunwale rim crease so `computeVertexNormals()` produces smooth curved planking on the hull sides and crisp specular highlights along the gunwale cap.
- **Alternatives Considered:**
  - *Enhancing `ExtrudeGeometry`:* Rejected — 2D extrusion cannot taper simultaneously in plan view, elevation sheer, and transverse bilge curvature.
  - *CSG boolean hollowing:* Rejected — expensive on CPU, fragile near thin tips, and creates irregular triangulation that causes `Inked` outline artifacts.

### 2. Dedicated `remotion/three/Watercraft3D.tsx` Renderer
- **Decision:** Consolidate all 5 watercraft props (`wooden-skiff`, `fishing-boat`, historic `ship`, modern `ship`, `warship`) into a new `remotion/three/Watercraft3D.tsx` component imported by `Props3D.tsx`, removing the legacy inline blocks from `Props3D.tsx` and `ExtraProps3D.tsx`.
- **Upgraded Fittings per Vessel:**
  - `wooden-skiff`: Lofted `"skiff"` hollow hull (`len 2.8, h 0.48, beam 1.05`, interior floor at `y = 0.16`), contrasting dark-wood gunwale trim strip following the sheer, 3 transverse floor ribs, 2 crosswise rowing thwarts at `y = 0.30`, brass oarlocks, and sculpted oars (tapered cylindrical loom + flattened paddle blade).
  - `fishing-boat`: Lofted `"sampan"` hollow hull (`len 3.4, h 0.56, beam 1.18`, interior floor at `y = 0.18`) with upturned bow prow, contrasting gunwale trim, arched bamboo canopy with 4 curved hoop ribs + thatch roof shell, tapered mast/yardarm, and stern rudder/tiller.
  - `ship` (historic pre-1900): Lofted `"galleon"` hull (`len 4.5, h 1.95, beam 1.56`, waist deck at `y = 0.94`) with curved beakhead bow, rounded lower stern tuck, tumblehome sides, curved rubbing wales & gunports positioned along `beamAt(u)` (never floating outside a tapered bow!), gilded stern gallery & lantern, billowing sails, masts, and rigging stays.
  - `ship` (modern): Lofted `"cargo"` hull (`len 4.0, h 0.92, beam 1.36`) with raked flared bow, bulbous keel foot, two-tone crimson anti-fouling lower hull + slate upper hull, recessed deck coaming, container stacks, crane, winged bridge, lifeboats, and smokestack.
  - `warship`: Lofted `"warship"` hull (`len 4.9, h 0.72, beam 1.12`) with sharp flared clipper bow, forward sheer rise, naval gray tumblehome sides, stepped deckhouse, radar mast, and tapered forward gun turret.

### 3. Parametric `"boat-hull"` Shape in `SET_PIECE_SHAPES`
- **Decision:** Add `"boat-hull"` to `SET_PIECE_SHAPES` and add optional `hullStyle` (`"skiff" | "dugout" | "sampan" | "galleon" | "junk" | "cargo" | "warship"`, default `"skiff"`) and `hollow` (`boolean`, optional override) to `SetPiecePartSchema` in `src/script/scriptJson.ts`.
- **Coordinate Convention:** In `SetPieces.tsx`, `boat-hull` uses `size: [length, height, beam]` along `[X, Y, Z]`, centered in X/Z with keel bottom at `y = 0` (matching `lathe` and `stairs` grounded conventions) so placing a boat at `pos: [x, waterY, z]` seats the keel cleanly in the water.

### 4. Character Onboarding, Sloped Gangplanks & Hollow-Cockpit Depth
- **Decision:** Add optional `boarding?: "gangplank" | "ladder" | "none"` (default `"none"`) and `boardingSide?: "starboard" | "port"` (default `"starboard"`) to `Prop3dSchema` (`src/script/scriptJson.ts`), rendered on `ship` and `warship` in `Watercraft3D.tsx`:
  - **`boarding: "gangplank"`:** Renders a planked wooden boarding ramp (`length ≈ 2.2`, `width ≈ 0.72`) with raised anti-slip cross-cleats, wooden stanchion posts, and twin curved rope handrails sloping from the waist bulwark entry gap (`deckY`) down to `y = 0` on the chosen side (`+Z` starboard or `-Z` port).
  - **`boarding: "ladder"`:** Renders a twin-rope boarding ladder with wooden rungs draped flush along the curved outer hull surface (sampled via `sampleHullBeam`) from the waist bulwark down to the waterline.
- **Sloped Walkable Deck Support (`remotion/lib/worldPlacement.ts`):**
  - Extend `DeckSupport` with optional `slopeAxis?: "x" | "z"`, `deckYStart?: number`, and `deckYEnd?: number`. In `deckSupportAt(zones, x, z)`, when `slopeAxis` is set, compute `t = clamp01((localCoord + halfSpan) / (2 * halfSpan))` and return `deckYStart + (deckYEnd - deckYStart) * t`. Because `stageCast.ts` already calls `deckHeightAt(zones, x, z)` every frame, characters walking along a gangplank smoothly ascend/descend with zero changes to the `Scene3D` render loop.
  - When a `ship` or `warship` prop sets `boarding: "gangplank"`, `worldZonesFor` automatically emits a sloped `DeckSupport` matching the exact ramp geometry.
  - Lift the `w < 1.5 || d < 1.5` filter in `worldZonesFor` for `setPiece` parts with `shape === "boat-hull"` (registering their interior `hullDeckY`) and for `setPieces` whose name matches `/gangplank|boarding/i` (registering sloped ramp support).
- **Hollow-Cockpit Depth (`DECK_SPECS`):**
  - Lower `DECK_SPECS["wooden-skiff"]` deckY from `0.32` to `0.16` and `DECK_SPECS["fishing-boat"]` from `0.35` to `0.18` (matching the recessed interior cockpit floor well below the `0.48–0.56` gunwale rim) so characters rowing or standing inside a small boat have their lower legs naturally occluded by the near-side hull wall via standard 3D depth testing.

### 5. Caching & Performance
- **Decision:** Cache lofted `BufferGeometry` instances in a module-level `Map<string, THREE.BufferGeometry>` keyed by `style:len:h:beam:hollow` (quantized to 2 decimal places). Keep station counts at `20–24` and cross-section segments at `8–10` per side (~700–1,300 triangles per vessel), ensuring fast CPU rendering and zero per-frame allocations.

## Risks / Trade-offs

- **[Inked outline bleed on hollow hulls]** → If gunwale walls are too thin, the inverted-hull `Inked` outline can poke through into the cockpit. *Mitigation:* Enforce minimum wall thickness `≥ max(0.06, beam * 0.08)` and verify strictly outward face winding in unit tests (`tests/remotion/hull.test.ts`).
- **[Historic galleon gunports/wales detaching from curved hull sides]** → Existing gunports and rubbing wales were straight `InkBox` bars sized for a flat-sided extrusion. *Mitigation:* Export `sampleHullBeam(style, len, beam, x)` from `remotion/lib/geo/hull.ts` so `Watercraft3D.tsx` seats each gunport, cannon muzzle, boarding ladder rung, and curved wale rail directly against the true hull surface.
- **[Gangplank slope steepness on scaled ships]** → A ship scaled to `scale: 3.3` has a much higher waist deck than `scale: 1`. *Mitigation:* Scale the gangplank run proportionally with `prop.scale` so the boarding angle stays gentle (`≤ 26°`) and the ramp always reaches `y = 0` cleanly.
- **[AI roles not adopting `"boat-hull"` or `boarding`]** → If `.claude/agents/art-director.md` and `.claude/agents/scene-director.md` are not updated, future videos will still use `rounded-box`/`prism` for custom boats. *Mitigation:* Update both agent prompts, run `npm run sync-agents`, and verify `tests/agents/agent-files.test.ts` passes.

## Migration Plan

- Purely additive schema changes (`"boat-hull"`, optional `hullStyle`, `hollow`, `boarding`, `boardingSide`); all existing `script.json` files remain 100% valid with zero migrations required.
- Existing videos re-rendered after this change automatically inherit the upgraded 3D watercraft hulls and hollow-cockpit seating depth.
- Rollback is a clean git revert of the new modules and wiring.
