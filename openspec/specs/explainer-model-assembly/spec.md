# explainer-model-assembly Specification

## Purpose

Lets a video describe a machine, structure or landform as connected parts, which the system positions, moves and shows without topic-specific code.

## Requirements

### Requirement: Models are described as data
A video SHALL be able to define named models in one model file beside its script. A model SHALL list parts by kind, with sizes that reference fact-sheet values, and the connections between them. Scenes SHALL refer to a model by name.

#### Scenario: Same model in three scenes
- **WHEN** three scenes name the same model
- **THEN** all three show the same parts and sizes, and each scene sets only its own motion, cuts and labels

#### Scenario: Unknown model name
- **WHEN** a scene names a model the file does not define
- **THEN** validation fails and lists the defined names

#### Scenario: Typed size
- **WHEN** a part size is a typed measurement instead of a sheet reference
- **THEN** validation fails and names the part and size

### Requirement: Connections decide position
Parts SHALL be placed by connecting named points on them. Only one part per model SHALL need a fixed position. Changing a size SHALL move every connected part to match.

#### Scenario: Longer shaft
- **WHEN** the sheet's shaft length changes
- **THEN** the part on its far end moves with it and stays attached

#### Scenario: Part left unconnected
- **WHEN** a part has no connection to the rest of the model and is not declared separate
- **THEN** validation fails and names the part

### Requirement: Motion spreads through connections
A model SHALL be driven by one or more named drives. Every connected part's motion SHALL be computed from those drives and the connections, and SHALL depend only on the frame and the scene's settings.

#### Scenario: Driven shaft
- **WHEN** a drive turns a shaft connected to a second shaft
- **THEN** the second shaft turns by the amount the connection's rule gives, at every frame

#### Scenario: Frames rendered out of order
- **WHEN** the same frame is rendered alone and in sequence
- **THEN** every part has the same pose

### Requirement: Conflicting connections are rejected
Validation SHALL fail when two paths through a model would give one part different positions or motion, when a moving part has no drive, or when solid parts pass through each other during the motion shown.

#### Scenario: Locked loop
- **WHEN** two connection paths would turn one shaft at different speeds
- **THEN** validation fails and names both paths and the shaft

#### Scenario: Collision
- **WHEN** two solid parts overlap at some point of the shown motion and are not declared as touching
- **THEN** validation fails and names both parts and the moment

### Requirement: Shared views work on every model
Section cuts, see-through shells, exploded views, labels, dimensions, arrows, flow, heat colours and spotlights SHALL work on any model, under the same rules as the engine.

#### Scenario: Exploded view of a new model
- **WHEN** a scene explodes a model nobody has shown before
- **THEN** parts separate in the order their connections allow, without passing through each other, and return exactly

#### Scenario: Cut misses every part
- **WHEN** a cut plane lies outside all the parts it names
- **THEN** validation fails and gives the usable range

### Requirement: Engine scripts keep working
Scripts that use the `four-stroke-engine` machine SHALL validate and render as before.

#### Scenario: Existing engine video
- **WHEN** the engine proof videos' scenes are rendered before and after this change
- **THEN** their frames match the recorded ones
