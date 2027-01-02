# watercraft-illustrations Specification

## Purpose

Defines realistic sculpted 3D boat and ship hull illustrations, multi-station longitudinal taper, sheer curvature, hollow cockpits or recessed decks, period-accurate maritime fittings, and realistic character onboarding structures across all procedural watercraft props.

## Requirements

### Requirement: Sculpted small boat hull anatomy
Procedural `wooden-skiff` and `fishing-boat` props MUST render as true 3D curved boat hulls with pointed or tapered bow and stern profiles, rising sheer lines, rounded or V-chined bilges, a hollow interior cockpit bordered by a raised gunwale rim, and grounded thwarts or decking rather than box stacks or flat-topped vertical extrusions.

#### Scenario: Wooden skiff renders a hollow curved rowboat
- **WHEN** a scene renders a prop with `type: "wooden-skiff"`
- **THEN** the vessel displays a tapered double-ended wooden hull with curved sheer, hollow interior cockpit with floor ribs, raised gunwale trim, crosswise rowing benches (thwarts), oarlocks, and sculpted blade oars

#### Scenario: Fishing boat renders a curved Southeast Asian sampan or banca
- **WHEN** a scene renders a prop with `type: "fishing-boat"`
- **THEN** the vessel displays a curved double-ended hull with upturned prow, hollow interior deck with gunwale rim, arched bamboo canopy with visible frame ribs, mast and yardarm, and stern rudder or tiller

### Requirement: Lofted historic sailing ship hull anatomy
When `type: "ship"` renders in a pre-1900 era (`ancient`, `medieval`, `renaissance`, or `early-modern`), it MUST render a true 3D multi-station lofted hull that tapers to a pointed beakhead bow and narrows cleanly into a rounded lower stern tuck with hull tumblehome, rather than a flat-faced side-profile extrusion.

#### Scenario: Historic galleon or carrack holds a curved silhouette from every viewing angle
- **WHEN** a pre-1900 scene renders a `ship` prop from side, front, or three-quarter camera angles
- **THEN** the hull tapers smoothly into a pointed bow with curved stem and bowsprit, rounds organically along the beam with tumblehome, frames a recessed walkable waist deck bounded by curved bulwarks and rubbing wales, and rises to a sculpted multi-tier sterncastle

### Requirement: Lofted modern cargo ship and naval warship hull anatomy
When `type: "ship"` renders in a modern era (`industrial`, `mid-century`, `modern`, or `futuristic`) or when `type: "warship"` renders, the hull MUST use a lofted 3D form with flared raked bow, curved bilge-to-keel transition, and sheer rise rather than a vertical 2D slab extrusion.

#### Scenario: Modern cargo ship displays realistic marine hull shaping
- **WHEN** a modern-era scene renders a `ship` prop
- **THEN** it displays a flared raked bow above a rounded bulbous keel foot, raised forecastle sheer, recessed cargo deck coaming, multi-tier container stacks, deck crane, and winged bridge with smokestack

#### Scenario: Naval warship displays sleek flared destroyer hull
- **WHEN** a scene renders a `warship` prop
- **THEN** it displays a narrow flared-bow naval hull with sheer rise forward, tumblehome/angled hull sides, recessed deckhouse, radar mast, and forward gun turret

### Requirement: Vessel boarding structures and sloped ramp walkability
`ship` and `warship` props SHALL support optional `boarding` (`"gangplank" | "ladder" | "none"`) and `boardingSide` (`"starboard" | "port"`) fields, rendering period-appropriate boarding geometry and registering sloped walkable deck support so characters can board smoothly from shore, pier, or alongside boats.

#### Scenario: Ship with gangplank renders a walkable boarding ramp
- **WHEN** a `ship` or `warship` prop specifies `boarding: "gangplank"`
- **THEN** the vessel renders a planked wooden boarding ramp with cross-cleats, twin rope handrails, and a matching waist bulwark entry gap, and `deckSupportAt` linearly interpolates elevation along the gangplank so a walking character ascends smoothly from ground/pier level to the ship deck

#### Scenario: Ship with rope ladder renders over-the-side boarding rungs
- **WHEN** a `ship` or `warship` prop specifies `boarding: "ladder"`
- **THEN** the vessel renders a rope-and-wood-rung boarding ladder draped flush against the curved hull side from the waist bulwark down to the waterline

### Requirement: Watercraft deck alignment, cockpit depth, and deterministic caching
Upgraded watercraft hulls MUST preserve ship/warship deck elevations (`DECK_SPECS`), obstacle footprints (`PROP_FOOTPRINT`), wave buoyancy sampling, recessed cockpit grounding for hollow small boats, and deterministic geometry caching with zero per-frame geometry allocation.

#### Scenario: Characters aboard a hollow small boat sit or stand inside the cockpit
- **WHEN** a character is staged inside a `wooden-skiff` or `fishing-boat`
- **THEN** the character's feet rest on the recessed interior cockpit floor below the gunwale rim so the near-side hull wall naturally occludes their lower legs rather than floating on top of the rim

#### Scenario: Characters standing on a ship or warship align with the waist deck
- **WHEN** a character is staged on a `ship` or `warship`
- **THEN** the vessel's walkable waist deck aligns with `DECK_SPECS` for that prop type and characters stand cleanly inside the bulwark railings

#### Scenario: Identical frames render deterministically without per-frame hull rebuilds
- **WHEN** the renderer draws multiple frames of a scene containing watercraft props in any frame order
- **THEN** lofted hull buffers are reused from cache and identical frames produce identical geometry

### Requirement: Permanent fixed roof anatomy on the Joseon turtle ship (Geobukseon)
The procedural `turtle-ship` prop (`remotion/three/Watercraft3D.tsx`, `remotion/lib/vehicleScale.ts`) SHALL model its arched, iron-spiked wooden plank roof as a **permanent, fixed structural cover** enclosed by fore and aft timber bulkheads over the gunners and rowers (never a removable roof and never an open walkable floor). Its `VEHICLE_SCALE_TABLE` entry SHALL declare `roofEnclosed: true` (or zero open walkable central deck) so boarders cannot be staged inside or standing through the sloped carapace.

#### Scenario: Turtle ship renders a solid permanent spiked roof from all viewing angles
- **WHEN** a scene renders `type: "turtle-ship"` from broadside, bow-quarter (`raking-bow`), or elevated (`diagonal-sweep`) cameras
- **THEN** the arched wooden plank roof, fore/aft gable bulkheads, timber ribs, iron boarding spikes, 11 gunports per side, and bow dragon head render continuously with no disappearing panels or hollow gaps

### Requirement: Tapered hull-anchored oar geometry across all oared historical warships
For every oared warship (`turtle-ship`, `panokseon`, `atakebune`), each oar shaft's root position along the hull MUST be computed from `sampleHullBeam(style, L, B, ox, s)` such that the inboard butt penetrates at least `0.35u` inside the hull wall at every longitudinal station `ox` (including tapered bow and stern stations), eliminating detached floating oars.

#### Scenario: Oars near tapered bow and stern stations remain anchored inside the hull
- **WHEN** a `panokseon`, `turtle-ship`, or `atakebune` is viewed from a low 3/4 or close-up angle along the waterline
- **THEN** every oar shaft extends continuously out of the hull wall into the water with zero visible air gap between the oar and the hull
