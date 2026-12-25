# infrastructure-and-roads Specification

## Purpose

Defines realistic architectural detailing for procedural houses and buildings and guarantees that roads extend past atmospheric fog or terminate cleanly at junctions so cut road ends are never visible.

## Requirements

### Requirement: Architectural detailing on houses and buildings
Procedural houses, town buildings, and city blocks MUST render recognizable architectural silhouettes rather than plain flat-sided boxes, including overhanging roofs or parapets, framed windows, entryways or storefronts, and rooftop or facade secondary details.

#### Scenario: Residential house renders realistic exterior elements
- **WHEN** an outdoor scene renders residential houses (such as provincial homes, suburban houses, or colonial town houses)
- **THEN** each house includes a pitched or sloped roof with overhanging eaves, framed windows, a distinct doorway or porch/awning, and foundation or wall trim

#### Scenario: Urban building renders multi-layer commercial and rooftop details
- **WHEN** an outdoor scene renders commercial or civic city buildings
- **THEN** each building includes a distinct ground-floor storefront or entrance band, framed upper-story windows, roof parapet trim, and rooftop fixtures (such as HVAC units, water tanks, or penthouses)

### Requirement: Horizon-continuous roads with no visible cut ends
Outdoor roads, highways, and community streets MUST extend continuously past the camera's fog far-clip distance or connect cleanly into intersections so no abrupt cut road edge appears inside any shot.

#### Scenario: Street-level and wide shots show unbroken roads to the horizon
- **WHEN** an outdoor scene includes a road, highway, or street strip under any camera preset (including wide, pan, orbit, and aerial cameras)
- **THEN** the road surface, lane markings, shoulders, and curbs extend past the fog far-clip (`>= 180` world units total span) so the road fades naturally into atmospheric fog without a visible cut end

#### Scenario: Intersecting community streets join without floating stubs
- **WHEN** an aerial or urban scene renders cross-streets or branch roads
- **THEN** every secondary road connects flush into a main road intersection or extends past the fog far-clip with zero disconnected cut stubs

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
