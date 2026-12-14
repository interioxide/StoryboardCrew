# Spec Delta

## Purpose

Defines offline, deterministic procedural noise synthesis and physically-based surface textures (albedo, tangent-space normal, and roughness maps) so 3D environments, grounds, architecture, and props exhibit realistic surface relief and lighting response on CPU-only renders.

## ADDED Requirements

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
