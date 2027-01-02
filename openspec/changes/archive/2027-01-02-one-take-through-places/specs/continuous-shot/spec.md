# Spec Delta

## ADDED Requirements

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
