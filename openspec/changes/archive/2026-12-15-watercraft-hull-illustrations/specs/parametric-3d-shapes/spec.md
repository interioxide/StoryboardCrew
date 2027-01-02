# Spec Delta

## ADDED Requirements

### Requirement: Parametric lofted boat-hull set-piece shape
`SET_PIECE_SHAPES` and the 3D set-piece renderer SHALL support `shape: "boat-hull"` with optional `hullStyle` (`"skiff" | "dugout" | "sampan" | "galleon" | "junk" | "cargo" | "warship"`) and `hollow` fields so modular `setPieces` can construct realistic curved watercraft hulls, canoes, junks, and ship decks with walkable interior floors.

#### Scenario: Set piece uses boat-hull with a named preset
- **WHEN** a `setPiece` part specifies `shape: "boat-hull"`, `size: [length, height, beam]`, and an optional `hullStyle` (defaulting to `"skiff"`)
- **THEN** the renderer generates a cached, UV-mapped, multi-station lofted 3D hull matching the requested dimensions and style preset with outward normals, curved sheer, and a hollow interior or recessed deck

#### Scenario: Boat-hull and gangplank set pieces register walkable deck support
- **WHEN** a scene includes a `setPiece` containing a `"boat-hull"` part (even with beam `< 1.5` units) or a sloped gangplank `setPiece`
- **THEN** `worldZonesFor` registers its recessed interior cockpit floor or sloped ramp surface in `zones.decks` so onboard and boarding characters are grounded without triggering standing-on-water errors

#### Scenario: Boat-hull geometry preserves deterministic bounds and zero NaN vertices
- **WHEN** `boat-hull` geometry is built for any supported `hullStyle` and valid positive dimensions
- **THEN** all vertex positions and normals are finite, grounded with keel bottom at `y = 0`, and bounded within the requested `[length, height, beam]` envelope
