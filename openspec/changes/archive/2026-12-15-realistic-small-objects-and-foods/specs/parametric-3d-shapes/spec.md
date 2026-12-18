# Spec Delta

## MODIFIED Requirements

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
