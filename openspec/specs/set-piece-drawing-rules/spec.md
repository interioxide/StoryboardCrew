# set-piece-drawing-rules Specification

## Purpose

Makes every set piece, hand-built or from the library, read as a solid illustrated object that belongs beside the characters.

## Requirements

### Requirement: Surfaces show their material
Every part with a material SHALL show that material's surface at a real-world scale, tinted by the authored colour. The texture MUST NOT stretch with the part's size.

#### Scenario: Long wooden table
- **WHEN** a part three times longer than wide uses wood
- **THEN** the grain runs along the length and keeps the same spacing as on a short part

### Requirement: Objects are shaded as solids
Set pieces SHALL be darker where they meet the ground and in inner corners, and show a lit and a shaded side from the scene lighting.

#### Scenario: Crate on a floor
- **WHEN** a crate stands on the floor in day lighting
- **THEN** its sides differ in tone and its base is darker than its top

### Requirement: Edges and ink match the illustrated look
Hard edges SHALL be softened and opaque set pieces SHALL carry a light ink edge unless the part turns it off.

#### Scenario: Ink edge turned off
- **WHEN** a part sets its ink outline off
- **THEN** that part has no ink edge

### Requirement: Rules apply to existing scripts
The drawing rules SHALL apply without any script change, and MUST keep every part's authored size, position and colour.

#### Scenario: Old video re-rendered
- **WHEN** a script made before this change is rendered
- **THEN** it validates, its objects keep their size and colours, and they show the new shading and textures

### Requirement: Render time stays within budget
Rendering a set-piece-heavy scene SHALL take no more than 25% longer than before this change on the same computer, using the CPU only.

#### Scenario: Benchmark scene
- **WHEN** the benchmark scene is rendered before and after
- **THEN** the render time rises by 25% or less
