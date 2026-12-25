# continuous-shot Specification

## Purpose

Two scenes in the same place can play as one unbroken camera shot, when the script asks for it.

## Requirements

### Requirement: A scene can continue the previous shot
A scene with `continuesShot: true` SHALL follow the previous scene with no visible cut. Its camera SHALL start where the previous one ended and ease into its own move. There SHALL be no transition effect or cut sound. Scenes without the field SHALL keep their own camera and transition.

#### Scenario: One shot over two scenes
- **WHEN** a scene sets `continuesShot: true` after a scene in the same place
- **THEN** the camera moves from one to the other without a jump in position, aim or zoom
- **AND** no transition or whoosh plays

#### Scenario: Not marked
- **WHEN** a scene in the same place does not set `continuesShot`
- **THEN** it opens with its own camera and the usual transition

#### Scenario: Several in a row
- **WHEN** three scenes in a row are joined
- **THEN** the camera stays unbroken through all three

### Requirement: Impossible joins are rejected
Validation SHALL fail when a `continuesShot` scene is the first scene, sets a transition, isn't a 3D scene following another, or is in a different place.

#### Scenario: Different place
- **WHEN** `continuesShot` joins a street scene to an indoor scene
- **THEN** validation fails and names the scene

#### Scenario: With a transition
- **WHEN** a `continuesShot` scene also sets `transition`
- **THEN** validation fails

### Requirement: Visible pops are flagged
Validation SHALL warn when something would pop in or out at the join: a character in only one of the scenes, a shared character not marked `continues`, changed clothes, or different furniture, props, lighting or lens look.

#### Scenario: A person disappears
- **WHEN** a character is in the first scene but not in the joined one
- **THEN** validation warns and names them

### Requirement: Joined shots follow pacing rules
Shot-length checks SHALL treat joined scenes as one shot.

#### Scenario: Too long
- **WHEN** the shots on both sides of a join add up to more than the longest allowed shot
- **THEN** validation warns
