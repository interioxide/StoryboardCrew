# toilet-cutaway Specification

## Purpose

Defines the cutaway toilet a scene can show: its stages, its shots, its marks and what validation refuses.

## Requirements

### Requirement: A scene can show a cutaway toilet
A scene with `scene3d.toilet` SHALL show one toilet cut open down its middle, with its tank, bowl, bend, floor and drain, filling the frame.

#### Scenario: No people
- **WHEN** a scene with the block also lists characters
- **THEN** validation fails and says that the view has no people

### Requirement: Water follows named stages
The scene SHALL open in its `from` stage and move to each step's stage from that step's word. The same frame SHALL always look the same.

#### Scenario: Siphon
- **WHEN** a step goes to `siphon`
- **THEN** the bend and down leg are full of water without air, and the bowl's level falls

#### Scenario: Scenes join
- **WHEN** a scene opens in another stage than the scene before ended in
- **THEN** validation fails and names both, unless the scene sets `restart`

### Requirement: Real proportions
The resting water SHALL stand 50 mm above the dip of the bend, give or take 5 mm, and level with the crest.

#### Scenario: At rest
- **WHEN** the toilet is at rest
- **THEN** no water lies past the crest
