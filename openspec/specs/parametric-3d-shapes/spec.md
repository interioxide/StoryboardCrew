# parametric-3d-shapes Specification

## Purpose

Provides a cached library of parametric real-world 3D geometry primitives, automatic architectural trim modules, and semantic GLB catalog auto-upgrade with procedural fallback so 3D scenes feature authentic object silhouettes rather than sharp box-and-cylinder assemblies.

## Requirements

### Requirement: Cached parametric beveled and organic geometry kit
The 3D renderer SHALL provide a cached, deterministic geometry builder library supporting chamfered cylinders and cones, beveled stairs and roofs, reusable lathe profile presets (including vessels, columns, bottles, turned legs, plates, cups, jars, cooking pots, lab flasks, mortars, and pestles), and deterministic noise-sculpted organic forms (including cushions, sacks, soft boulders, foliage clumps, curved fruit, food mounds, loaves, and pastries).

#### Scenario: Chamfered cylinder catches specular rim highlights
- **WHEN** a `setPiece` or furniture item uses a cylinder, cone, or stair shape in `"pbr"` mode
- **THEN** the geometry uses a cached chamfered/beveled profile with smooth edge normals that catch key and rim highlights without rebuilding buffers per frame

#### Scenario: Lathe profile preset builds a sculpted silhouette
- **WHEN** a `setPiece` part specifies `shape: "lathe"` with a named profile preset (such as `plate`, `cup`, `jar`, `pot`, `flask`, `mortar`, `pestle`, `bottle`, or `bowl`)
- **THEN** the renderer generates a cached, UV-mapped revolved silhouette with valid outward normals and predictable resting bounds

#### Scenario: Organic sculpted shape uses deterministic noise
- **WHEN** a `setPiece` or prop requests an organic sculpted form (such as `fruit-curved`, `food-mound`, `loaf`, `pastry`, `cushion`, `sack`, or `boulder`) across different frames or render orderings
- **THEN** vertex displacement is derived solely from deterministic seeded noise so identical frames render pixel-identically

### Requirement: Automatic architectural trim for rooms and buildings
When `render_flags.architectural_trim` is enabled in `channels/<id>/style_bible.yaml`, procedural rooms and buildings SHALL automatically include proportional baseboards, crown molding, window mullions, door frames, and roof eaves without requiring manual `setPieces` placement.

#### Scenario: Indoor room automatically gains architectural framing
- **WHEN** a scene renders an indoor room (`enclosure.type: "room"`) with `architectural_trim: true`
- **THEN** the room walls include baseboards, upper trim, and framed window/door borders matching the active palette and era

#### Scenario: Channel disables architectural trim for minimal look
- **WHEN** a channel sets `render_flags.architectural_trim: false`
- **THEN** rooms and buildings omit the extra trim geometry and render with clean flat wall planes

### Requirement: Semantic GLB catalog auto-upgrade with procedural fallback
The 3D prop and dressing renderers SHALL be able to resolve a prop or furniture kind against `assets/models/catalog.json` (by explicit model id or matching semantic tag/kind) and automatically render the normalized CC0 `.glb` model when available, falling back seamlessly to the procedural geometry when no matching `.glb` exists.

#### Scenario: Matching GLB exists in catalog
- **WHEN** a scene places a prop or dressing item whose kind matches a catalog entry mapped for auto-upgrade
- **THEN** the renderer loads and displays the normalized, harmonized `.glb` model scaled to its real-world catalog footprint and height

#### Scenario: No matching GLB exists in catalog
- **WHEN** a scene places a prop or dressing item with no matching entry in `assets/models/catalog.json`
- **THEN** the renderer displays the procedural 3D geometry with zero errors or render stalls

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

### Requirement: Animated hinged double-door portal set-piece shape
`SET_PIECE_SHAPES` and the 3D set-piece renderer SHALL support `shape: "portal-doors"` with optional `openAtPct` (default `0.15`), `openDurationPct` (default `0.45`), and `openAngleDeg` (default `95`) fields, rendering a framed stone/wood doorway with hinged left and right door leaves that swing open smoothly around their outer vertical hinges from the frame number.

#### Scenario: Hinged portal doors swing open during a scene
- **WHEN** a 3D scene includes a `setPiece` with `shape: "portal-doors"` and `openAtPct: 0.2`, `openDurationPct: 0.4`
- **THEN** before `20%` of the scene both leaves remain closed flush inside the frame, between `20%` and `60%` the left and right leaves rotate symmetrically outward around their hinges with eased motion, and after `60%` they hold cleanly open at `openAngleDeg`

#### Scenario: Out-of-order frame determinism for portal doors
- **WHEN** frames of a `portal-doors` scene are rendered in arbitrary order
- **THEN** any given frame produces the exact same hinge rotation angles with no dependence on prior rendered frames
