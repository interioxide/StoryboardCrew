# Spec Delta

## ADDED Requirements

### Requirement: Pitched architectural roofs and procedural material textures on houses and buildings
Procedural residential houses (`DetailedHouse3D`, `backdrop: "town"`, and `prop.type: "house"`) and buildings MUST use pitched gable or hip roof geometry with procedural roof-tile, shingle, or thatch textures and weathered architectural wall textures (stucco, brick, wood siding, or stone) instead of flat-colored pyramid cones and untextured boxes.

#### Scenario: Residential house renders textured walls and tiled pitched roof
- **WHEN** an outdoor scene renders a residential house in PBR shading mode
- **THEN** the walls display procedural stucco/brick/siding texture with normal relief, the roof uses gable or hip geometry with procedural tile or shingle texture and ridge trim, and the foundation uses stone texture

#### Scenario: Pre-colonial and arid town buildings match regional materials
- **WHEN** `backdrop: "town"` or `AerialCommunity3D` renders pre-colonial tropical huts or arid adobe houses
- **THEN** tropical huts use woven bamboo/thatch textures and arid houses use weathered adobe plaster textures

### Requirement: Reflective recessed windows on houses and buildings
Exterior windows on procedural houses, town facades, and hero `house`/`building` props MUST render recessed frames with reflective glass panes and mood-reactive interior glow rather than flat unlit rectangles.

#### Scenario: House windows reflect sky by day and glow warmly at night
- **WHEN** a residential house renders under `"day"` or `"golden"` lighting versus `"night"` or `"noir"` lighting
- **THEN** daytime windows show recessed reflective glass over a darkened interior while nighttime windows emit warm interior light behind window muntins

### Requirement: Weathered textured surfaces on outdoor roads
Outdoor road strips and community streets MUST render weathered asphalt or cobblestone procedural textures with normal/roughness variation and subtle lane wear rather than uniform flat-colored planes.

#### Scenario: City road strip shows textured asphalt and curb relief
- **WHEN** an outdoor scene renders `ground.road: true` or urban community roads
- **THEN** the road surface uses procedural weathered asphalt texture with subtle roughness variation and textured concrete curbs
