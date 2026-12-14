# parametric-3d-shapes Specification

## Purpose

Provides a cached library of parametric real-world 3D geometry primitives, automatic architectural trim modules, and semantic GLB catalog auto-upgrade with procedural fallback so 3D scenes feature authentic object silhouettes rather than sharp box-and-cylinder assemblies.

## Requirements

### Requirement: Cached parametric beveled and organic geometry kit
The 3D renderer SHALL provide a cached, deterministic geometry builder library supporting chamfered cylinders and cones, beveled stairs and roofs, reusable lathe profile presets (such as vessels, columns, bottles, and turned legs), and deterministic noise-sculpted organic forms (such as cushions, sacks, and soft boulders).

#### Scenario: Chamfered cylinder catches specular rim highlights
- **WHEN** a `setPiece` or furniture item uses a cylinder, cone, or stair shape in `"pbr"` mode
- **THEN** the geometry uses a cached chamfered/beveled profile with smooth edge normals that catch key and rim highlights without rebuilding buffers per frame

#### Scenario: Lathe profile preset builds a sculpted silhouette
- **WHEN** a `setPiece` part specifies `shape: "lathe"` with a named profile preset (or custom profile points)
- **THEN** the renderer generates a cached, UV-mapped revolved silhouette with grounded origin and valid outward normals

#### Scenario: Organic sculpted shape uses deterministic noise
- **WHEN** a `setPiece` or prop requests an organic sculpted form across different frames or render orderings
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
