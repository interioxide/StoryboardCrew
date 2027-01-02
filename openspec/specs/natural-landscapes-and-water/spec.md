# natural-landscapes-and-water Specification

## Purpose

Defines realistic 3D natural landscapes (mountains, hills, valley mist), atmospheric skies and mood-lit clouds, and physically-based oceans and rivers with organic shorelines and embankments.

## Requirements

### Requirement: Noise-displaced mountains and hills with slope and elevation shading
Outdoor mountain and hill backdrops MUST render sculpted noise-displaced terrain geometry rather than stacked smooth cones or plain hemispheres, with vertex shading driven by elevation and surface slope.

#### Scenario: Alpine mountains render craggy ridges and slope-aware snowlines
- **WHEN** an outdoor scene renders `backdrop: "mountains"` with alpine/pine or default flora
- **THEN** the mountain range uses ridged heightfield geometry with stratified rock shading on steep slopes, vegetated lower foothills, and snow caps biased toward flatter upper slopes

#### Scenario: Temperate and tropical hills render rolling vegetated ridges
- **WHEN** an outdoor scene renders `backdrop: "mountains"` with `"temperate"` or `"tropical"` flora
- **THEN** the range renders multi-layered rolling noise-displaced ridges with forested tonal variation and progressive atmospheric haze between depth layers

#### Scenario: Valley mist separates mountain depth bands
- **WHEN** an outdoor scene renders `backdrop: "mountains"`
- **THEN** soft translucent atmospheric mist bands sit between the foreground foothills and distant mountain peaks to reinforce depth

### Requirement: Mood-lit sculpted clouds and layered sky
Outdoor skies MUST render multi-puff clouds shaded by the active lighting mood (warm sunlit tops and cool shadowed undersides) and include high-altitude sky variation rather than flat unlit sphere triplets.

#### Scenario: Clouds react to day, golden, and night lighting moods
- **WHEN** an outdoor scene renders clouds under `"day"`, `"golden"`, or `"night"` lighting
- **THEN** each cloud cluster renders a flat-bottomed, multi-puff silhouette whose top and underside colors respond to the mood's key and fill lighting without hard cartoon outlines in PBR mode

#### Scenario: Sky dome includes atmospheric horizon glow and high-altitude cirrus
- **WHEN** an outdoor non-space, non-underwater scene renders its sky dome
- **THEN** the sky displays a smooth zenith-to-horizon atmospheric gradient with subtle high-altitude cirrus cloud texture

### Requirement: Reflective PBR water with organic shoreline foam
In PBR shading mode, `Water3D` MUST render reflective physical/standard water with dual scrolling procedural normal maps, shallow-to-deep color transition, and organic non-rectangular shoreline foam.

#### Scenario: Ocean surface reflects sky and glitters with animated ripples
- **WHEN** a scene with `water.layout` set to `"full"`, `"ocean-front"`, or `"horizon"` renders in PBR shading mode
- **THEN** the water surface uses low-roughness PBR/physical shading with scrolling dual-layer normal maps and retains deterministic buoyancy matching `waterWaveAt`

#### Scenario: Shoreline foam renders organic scalloped surf bands
- **WHEN** `Water3D` renders along a shoreline (`foamZ` defined)
- **THEN** shoreline foam uses a procedural cellular/lacy alpha texture with animated lapping depth rather than a solid uniform rectangle

### Requirement: Distinct river flow and natural embankments
Scenes with `water.layout: "river-bank"` MUST visually distinguish river water and banks from open ocean shorelines.

#### Scenario: River-bank renders directional current and natural bank edge
- **WHEN** an outdoor scene uses `water.layout: "river-bank"`
- **THEN** the water scrolls directionally along the river axis with calmer ripple amplitude and the bank edge renders a sloped natural embankment with scattered river stones and reeds rather than a single flat rectangular curb
