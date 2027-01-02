# aerial-community-fill Specification

## Purpose

Defines dense, era-aware city and community ground coverage during aerial, drone, high-angle, and wide elevated shots so frames never expose empty bare-ground voids around the main stage.

## Requirements

### Requirement: Dense city and community coverage in aerial shots
When an outdoor non-wilderness scene uses an aerial, drone, high-angle, birds-eye, or elevated wide camera, the environment MUST populate surrounding blocks of era-appropriate buildings, streets, greenery, and community props across foreground, midground, and background rings out to the fog horizon.

#### Scenario: Modern urban aerial shot reads as a continuous city
- **WHEN** a modern urban scene renders with an aerial, drone, high-angle, or birds-eye camera
- **THEN** multi-ring city blocks, intersecting streets, sidewalks, streetlights, trees, and parked vehicles surround the focal stage across the visible ground plane without large bare empty voids

#### Scenario: Provincial or historical community aerial shot reads as a lived-in neighborhood
- **WHEN** a provincial, colonial, or village scene renders with an aerial or high-angle camera
- **THEN** clustered era-appropriate houses, community footpaths or roads, yards, fences, and trees fill the surrounding visible ground without spawning anachronistic modern towers

#### Scenario: Focal stage clearance is preserved
- **WHEN** aerial community infrastructure is generated around a scene
- **THEN** surrounding blocks and props stay outside the central actor and set-piece footprint so no background building clips into foreground characters or hero props

### Requirement: CPU-friendly aerial density
Aerial community rings MUST reuse shared geometries and materials and disable shadow casting on distant background rings so CPU-only render performance stays fast.

#### Scenario: Distant aerial rings omit shadow casting
- **WHEN** aerial infrastructure renders outer background blocks beyond the focal stage
- **THEN** distant block meshes share cached geometries/textures and disable `castShadow` to avoid per-frame shadow-map stalls
