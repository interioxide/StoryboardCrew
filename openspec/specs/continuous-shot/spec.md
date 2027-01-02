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

### Requirement: A shot can pass into another place
A scene with a `passage` SHALL follow the scene before it, in a different place, as one camera move. The camera SHALL keep its speed across the change, and its direction wherever both places can be seen. No frame SHALL show a cut, a fade between the two pictures or a cut sound.

#### Scenario: Through a doorway
- **WHEN** a passage goes through a doorway in the first place
- **THEN** the next place is seen inside that opening, which grows with the camera's approach until it fills the picture

#### Scenario: Past something close
- **WHEN** a passage goes past a wall, post or back
- **THEN** it crosses the picture close to the lens, with the first place ahead of it and the next behind it

#### Scenario: Darkness or cloud
- **WHEN** a passage goes through darkness or cloud
- **THEN** it covers the whole picture before the place changes and clears as the camera moves on

### Requirement: A doorway is a real opening
A doorway passage SHALL name where the opening is in the place before it. Validation SHALL fail when it names none, or when nothing stands there.

#### Scenario: Nothing there
- **WHEN** a doorway is placed in an empty field
- **THEN** validation fails and names the scene

### Requirement: A whole script can be one shot
In a script marked as a one-take, every scene after the first SHALL continue the shot or have a passage, and no shot inside a scene SHALL cut. A one-take with a few cuts SHALL have 1 to the style bible's maximum.

#### Scenario: A cut left in
- **WHEN** a scene of a one-take neither continues the shot nor has a passage
- **THEN** validation fails and names the scene

#### Scenario: Ending
- **WHEN** a one-take ends, in 9:16 or 16:9
- **THEN** it ends on its last picture, and validation rejects an outro

### Requirement: Impossible passages are rejected
Validation SHALL fail when a passage is on the first scene, comes with a transition or `continuesShot`, joins anything but two 3D scenes, or joins two scenes in the same place.

#### Scenario: Same place
- **WHEN** a passage joins two scenes in the same room
- **THEN** validation fails and says to use `continuesShot`
