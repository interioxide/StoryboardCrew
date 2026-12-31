# procedural-pbr-textures Specification

## Purpose

Defines offline, deterministic procedural noise synthesis and physically-based surface textures (albedo, tangent-space normal, and roughness maps) so 3D environments, grounds, architecture, and props exhibit realistic surface relief and lighting response on CPU-only renders.

## Requirements

### Requirement: Deterministic tileable procedural noise synthesis
The renderer SHALL provide deterministic, seedable 2D procedural noise functions (value noise, multi-octave fBm, ridged multifractal, and Worley cellular noise) that wrap seamlessly across tile boundaries without relying on non-deterministic randomness.

#### Scenario: Identical coordinates produce identical samples across renders
- **WHEN** any procedural noise function is evaluated at the same coordinates, period, and seed across separate frames or processes
- **THEN** it returns the exact same numeric value in its documented range

#### Scenario: Seamless tile wrapping at texture edges
- **WHEN** a periodic noise function is sampled at `x = 0` and `x = period` (or `y = 0` and `y = period`)
- **THEN** the sampled values match so generated textures tile without visible seams

### Requirement: Paired normal and roughness maps for PBR surface kinds
In PBR shading mode, 3D surfaces assigned a textured material kind (`wood`, `stone`, `brick`, `metal`, `fabric`, `cloth`, `plaster`, `thatch`, `foliage`, `rock`, `bark`, `roof-tile`, `stucco`, `asphalt`, `snow`, `sand`) MUST automatically receive cached procedural normal and roughness maps unless explicitly disabled.

#### Scenario: Textured surface renders with tangent-space normal and roughness relief
- **WHEN** a 3D mesh renders in PBR shading mode with a textured surface kind and no custom map override
- **THEN** the material binds a cached tangent-space normal map and roughness map derived deterministically from that surface kind

#### Scenario: Legacy toon mode remains supported
- **WHEN** a scene renders in `"toon"` shading mode
- **THEN** diffuse surfaces continue to render with toon shading without requiring PBR normal maps

### Requirement: Anti-tiling macro variation on large ground planes
Large outdoor ground surfaces (`grass`, `dirt`, `sand`, `cobble`, `asphalt`, `seabed`) MUST include low-frequency tonal or surface variation so wide and aerial camera shots do not display obvious repeating tile grids.

#### Scenario: Wide or aerial shot shows natural ground variation
- **WHEN** an outdoor ground plane renders with a natural or paved ground kind
- **THEN** the ground material applies paired normal/roughness relief and low-frequency tonal variation across the plane

### Requirement: Synchronized procedural PBR texture bundles
In `"pbr"` shading mode, procedural 3D surface kinds SHALL generate a cached, deterministic set of paired albedo-variation, tangent-space normal, roughness, and ambient-occlusion textures from the same surface heightfield so no procedural surface renders as a flat solid color slab.

#### Scenario: Procedural wood or stone surface renders with coupled tonal and relief detail
- **WHEN** a 3D set piece or prop uses a textured surface kind (such as `wood`, `stone`, `brick`, `rock`, `bark`, `fabric`, `stucco`, `roof-tile`, `sand`, or `asphalt`) with no custom diffuse map in `"pbr"` mode
- **THEN** the renderer applies a deterministic albedo-variation map whose darkened crevices and tonal shifts align with the surface's normal and roughness maps

#### Scenario: Legacy toon mode preserves cel shading
- **WHEN** a channel's `style_bible.yaml` sets `render_flags.shading_mode` to `"toon"`
- **THEN** procedural PBR normal, roughness, and AO texture bundles are bypassed and surfaces render with the existing cel-shaded fallback

### Requirement: World-space UV scaling on procedural geometry
When `render_flags.world_uv_scale` is enabled in `channels/<id>/style_bible.yaml`, procedural 3D boxes, extrusions, and composable `setPieces` SHALL scale their texture UVs proportionally to their physical dimensions in meters so material patterns maintain consistent real-world density across differently sized objects.

#### Scenario: Elongated beam and small crate share consistent grain density
- **WHEN** a 4m × 0.2m wooden beam and a 0.5m × 0.5m wooden crate render with `world_uv_scale` enabled
- **THEN** wood grain and plank spacing appear at the same physical scale per meter on both objects without horizontal or vertical stretching

### Requirement: Dynamic era- and weather-driven surface finishes
The renderer SHALL support surface finishes (`clean`, `worn`, `aged`, `wet`) that modulate roughness contrast, specular reflection, and crevice darkening, resolving automatically from scene `weather` and `era` when not explicitly overridden on a part.

#### Scenario: Rainy scene produces wet reflective surfaces
- **WHEN** a 3D scene has rain weather active and an outdoor surface does not explicitly override its finish
- **THEN** the surface automatically resolves to the `wet` finish with lowered roughness and darkened porous albedo

#### Scenario: Historic era defaults to weathered finish
- **WHEN** a 3D scene specifies an `ancient` or `medieval` era with dry weather and no per-part finish override
- **THEN** natural and architectural surfaces (`wood`, `stone`, `brick`, `metal`, `stucco`) automatically resolve to `aged` or `worn` finish modulated by the channel's `render_flags.surface_wear` setting

#### Scenario: Explicit per-part finish overrides scene context
- **WHEN** a `setPiece` part explicitly sets `finish: "clean"` inside an `ancient` rainy scene
- **THEN** that part renders with the `clean` finish rather than the inherited scene finish

### Requirement: GLB material harmonization
When `render_flags.glb_harmonize` is enabled, imported CC0 `.glb` models SHALL have their material roughness, metalness, and environment reflection response normalized into the stylized-PBR range so external models visually match procedural sets.

#### Scenario: Imported GLB with extreme roughness is harmonized
- **WHEN** a `.glb` prop loads with a non-glass material whose roughness is below the stylized minimum or lacks a roughness map
- **THEN** the loader clamps roughness into a physically plausible stylized range and preserves deterministic rendering with zero network calls

### Requirement: Culinary and small-object PBR surface kinds
In `"pbr"` shading mode, the renderer SHALL provide deterministic, cached procedural PBR texture bundles (albedo variation, tangent-space normal, and roughness maps) for culinary and small-object material kinds (`terracotta`, `ceramic-glazed`, `wicker`, `food-grain`, `food-baked`, `food-fruit`, `food-sauce`, and `brushed-metal`) tuned for close-up (`CU`/`ECU`) readability without render-time network calls.

#### Scenario: Food and cookware materials display micro-scale tactile relief
- **WHEN** a small object or food `setPiece` uses a culinary PBR material kind (such as `food-grain`, `food-baked`, `food-fruit`, `food-sauce`, `terracotta`, `ceramic-glazed`, `wicker`, or `brushed-metal`) in `"pbr"` mode
- **THEN** the material binds cached procedural albedo-variation, normal, and roughness maps whose surface grain, weave, porous clay, or glossy glaze is visibly distinct at close-up camera distance

#### Scenario: Glossy glazes and sauces catch tight specular highlights
- **WHEN** a vessel or food part uses `ceramic-glazed` or `food-sauce` in `"pbr"` mode
- **THEN** the material uses low roughness with clear specular response while matte foods (`food-grain`, `food-baked`, `terracotta`) maintain higher diffuse roughness

#### Scenario: Legacy toon mode degrades cleanly for new surface kinds
- **WHEN** a channel sets `render_flags.shading_mode` to `"toon"` and a scene uses any new culinary or small-object material kind
- **THEN** the material falls back cleanly to cel-shaded toon rendering using the part's base color without errors

### Requirement: Surface channels follow one pattern
With the cinematic finish, a surface's colour, relief, shine, metal and crevice shade SHALL all come from the same pattern, so that worn, wet, rusty and dirty areas change together.

#### Scenario: Rusty steel
- **WHEN** worn steel is shown up close
- **THEN** its rust is rough, brown and not metallic, while the bare metal beside it is smooth and reflective

#### Scenario: Rain on stone
- **WHEN** rain wets a stone surface
- **THEN** its hollows look darker and wetter than its raised parts

### Requirement: Objects have their true surface
With the cinematic finish, every kind of 3D object a script can place SHALL use the surface of what it is made of, not one guessed from its shine alone.

#### Scenario: Vehicle interior
- **WHEN** a car interior is shown
- **THEN** its seats, dashboard and metal trim can be told apart as fabric or leather, plastic and metal

#### Scenario: Object without a named surface
- **WHEN** an object kind still relies on a guessed surface
- **THEN** a test fails and names it

### Requirement: Detail holds up at every distance
Under the finish, surface detail SHALL stay sharp in close-ups and SHALL fade with distance without shimmer or a visible repeat.

#### Scenario: Slow push to a close-up
- **WHEN** the camera moves from a wide shot to a close-up of a wall
- **THEN** detail grows steadily, without shimmer, stretching or a repeated tile
