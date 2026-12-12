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
