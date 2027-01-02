# Spec Delta

## MODIFIED Requirements

### Requirement: Deterministic waterline, deck, and wall grounding at render time
The 3D renderer SHALL deterministically ground valid watercraft to the active water layout's surface height, elevate characters and props positioned within a real-scale ship or boat deck footprint (and optional boarding gangplank or ladder) onto the vessel's curved deck height, and snap indoor wall-mounted dressing flush to the room wall plane.

#### Scenario: Watercraft grounds cleanly to the active water surface
- **WHEN** a scene renders a `ship` or `fishing-boat` in `ocean-front`, `river-bank`, `horizon`, or `full` water with default `y`
- **THEN** the vessel renders at the exact waterline elevation of that water layout rather than hovering above or sinking below the water

#### Scenario: Character aboard a ship stands on its deck
- **WHEN** a character's `(x, z)` falls within a real-scale ship's playable curved deck footprint and no explicit `y` is authored
- **THEN** the renderer elevates the character to the ship's deck height so the character stands on the deck rather than inside the hull or water

## ADDED Requirements

### Requirement: Guardrail against square box-built watercraft platforms
Script validation MUST detect `setPieces` intended to represent a boat or ship hull/deck (by name) that are constructed exclusively from rectangular `box` or `rounded-box` primitives without a `"boat-hull"` part, and emit an actionable warning directing the author to use the real-scale `ship`/`wooden-skiff` prop or `"boat-hull"` shape instead.

#### Scenario: Box-built ship deck setPiece triggers a validator warning
- **WHEN** a scene defines a `setPiece` named `trinidad_deck_hull` or `boat_deck` whose structural parts are only `box` or `rounded-box` shapes
- **THEN** `npm run validate` emits a warning recommending replacement with a real-scale `ship` prop or `"boat-hull"` geometry

#### Scenario: Curved boat-hull setPiece or real ship prop passes cleanly
- **WHEN** a scene uses a `ship` / `wooden-skiff` prop or a `setPiece` containing a `"boat-hull"` shape
- **THEN** `npm run validate` emits no box-platform watercraft warning
