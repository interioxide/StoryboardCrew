# Spec Delta

## Purpose

Provides synchronized procedural PBR texture sets, world-space UV scaling, dynamic context-driven surface finishes, and GLB material harmonization so procedural and imported 3D objects share a cohesive, tactile illustrated surface language across all videos.

## ADDED Requirements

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
