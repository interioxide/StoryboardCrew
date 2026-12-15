# world-placement-logic Specification

## Purpose

Ensures 3D props, dressing, animals, set pieces, and characters are placed in physically logical real-world spatial zones (such as ships in water, vehicles on land, sailors on decks, and wall frames on walls) through shared validation rules, deterministic grounding, and an explicit surreal override.

## Requirements

### Requirement: Watercraft placement requires a water zone
The validator SHALL reject any scene that places a watercraft object (`ship`, `warship`, `boat`, `fishing-boat`, or a watercraft-tagged catalog model) in a scene with no water layout, inside an indoor room enclosure, or on the land side of a shoreline, and SHALL include an actionable fix hint naming the valid water layout and coordinate range.

#### Scenario: Ship placed in a scene with no water fails validation
- **WHEN** a 3D scene includes a `ship` or `fishing-boat` prop while `water.layout` is omitted or `"none"`
- **THEN** script validation fails with a blocking error instructing the author to add a water layout and place the vessel in the water zone

#### Scenario: Ship placed on land in a horizon or ocean-front scene fails validation
- **WHEN** a 3D scene has `water.layout: "horizon"` and places a `ship` at `z = 0` (land side of the shoreline)
- **THEN** script validation fails with a blocking error specifying the shoreline boundary for `horizon` water

#### Scenario: Ship placed inside the water zone passes validation
- **WHEN** a 3D scene has `water.layout: "horizon"` and places a `ship` behind the shoreline, or has `water.layout: "full"`
- **THEN** script validation accepts the watercraft placement

### Requirement: Land objects and characters cannot sit unsupported in water
The validator SHALL reject land vehicles, outdoor land structures, land animals, and characters placed inside a scene's water zone unless they sit within the deck footprint of a supporting watercraft or island.

#### Scenario: Car placed in open sea or beyond shoreline fails validation
- **WHEN** a 3D scene places a `car`, `motorcycle`, or `house` inside the water zone of `ocean-front`, `river-bank`, `horizon`, or `full` water
- **THEN** script validation fails with a blocking error stating that the land object is inside the water zone

#### Scenario: Character standing on open water without a vessel fails validation
- **WHEN** a 3D scene has `water.layout: "full"` and places a character at `(0, 0)` with no ship, boat, or island covering that position
- **THEN** script validation fails with a blocking error explaining that the character needs a supporting ship, boat, or island

#### Scenario: Sailor positioned on a ship deck over open water passes validation
- **WHEN** a 3D scene has `water.layout: "full"` and places a character within the deck footprint of a `ship` or `boat`
- **THEN** script validation accepts the character's placement

### Requirement: Habitat matching for underwater, space, airborne, and wall-mounted objects
The validator SHALL reject underwater-only objects outside underwater/seabed worlds, space-only objects outside space worlds, airborne vehicles inside indoor rooms, and wall-mounted dressing items placed in open outdoor scenes without a room enclosure.

#### Scenario: Underwater animal in a dry room or street fails validation
- **WHEN** a 3D scene places a `shark`, `whale`, or `octopus` in a standard outdoor land scene or indoor room
- **THEN** script validation fails with a blocking error requiring an underwater or seabed world

#### Scenario: Wall-mounted dressing in an open outdoor scene fails validation
- **WHEN** a 3D scene with no room enclosure places a `poster`, `calendar`, or `clock` floating in open space
- **THEN** script validation fails with a blocking error explaining that wall-mounted items require a room enclosure

### Requirement: Explicit surreal placement override
The script schema SHALL allow an optional `placement: "free"` override on a 3D scene or individual placed item so intentionally surreal or metaphorical scenes bypass real-world habitat errors.

#### Scenario: Surreal ship in a desert passes validation with explicit override
- **WHEN** a 3D scene with `ground.kind: "sand"` and no water places a `ship` with `placement: "free"` (or sets `placement: "free"` on the scene)
- **THEN** script validation allows the placement without blocking habitat errors

### Requirement: Deterministic waterline, deck, and wall grounding at render time
The 3D renderer SHALL deterministically ground valid watercraft to the active water layout's surface height, elevate characters and props positioned within a real-scale ship or boat deck footprint (and optional boarding gangplank or ladder) onto the vessel's curved deck height, and snap indoor wall-mounted dressing flush to the room wall plane.

#### Scenario: Watercraft grounds cleanly to the active water surface
- **WHEN** a scene renders a `ship` or `fishing-boat` in `ocean-front`, `river-bank`, `horizon`, or `full` water with default `y`
- **THEN** the vessel renders at the exact waterline elevation of that water layout rather than hovering above or sinking below the water

#### Scenario: Character aboard a ship stands on its deck
- **WHEN** a character's `(x, z)` falls within a real-scale ship's playable curved deck footprint and no explicit `y` is authored
- **THEN** the renderer elevates the character to the ship's deck height so the character stands on the deck rather than inside the hull or water

### Requirement: Guardrail against square box-built watercraft platforms
Script validation MUST detect `setPieces` intended to represent a boat or ship hull/deck (by name) that are constructed exclusively from rectangular `box` or `rounded-box` primitives without a `"boat-hull"` part, and emit an actionable warning directing the author to use the real-scale `ship`/`wooden-skiff` prop or `"boat-hull"` shape instead.

#### Scenario: Box-built ship deck setPiece triggers a validator warning
- **WHEN** a scene defines a `setPiece` named `trinidad_deck_hull` or `boat_deck` whose structural parts are only `box` or `rounded-box` shapes
- **THEN** `npm run validate` emits a warning recommending replacement with a real-scale `ship` prop or `"boat-hull"` geometry

#### Scenario: Curved boat-hull setPiece or real ship prop passes cleanly
- **WHEN** a scene uses a `ship` / `wooden-skiff` prop or a `setPiece` containing a `"boat-hull"` shape
- **THEN** `npm run validate` emits no box-platform watercraft warning
