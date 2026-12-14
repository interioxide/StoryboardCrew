# continuous-movement Specification

## Purpose

A character's position and travel can run through several scenes, so a walk or chase looks like one movement.

## Requirements

### Requirement: Position carries within the same place
Two neighbouring 3D scenes are in the same place when their ground, water, enclosure and backdrop match. There, a character with `continues: true` SHALL start where the previous scene left them on screen, facing the same way, unless the scene sets their position.

#### Scenario: Standing still
- **WHEN** a character ends a scene standing at the right, facing left, and the next scene in the same place continues them without a position
- **THEN** they start at that spot, facing left

#### Scenario: Moved by another rule
- **WHEN** a character was moved aside for furniture or pulled in for a hug at the end of the previous scene
- **THEN** they start from the spot where they were drawn

#### Scenario: The scene sets a position
- **WHEN** a continuing character sets `x`, `z` or a starting waypoint
- **THEN** they start there instead

### Requirement: Travel does not stop at the cut
A continuing character still walking, running, hopping or swimming when a scene ends SHALL keep moving through the cut at the same pace, with their stride unbroken. This SHALL include the frames where a transition shows both scenes.

#### Scenario: Walking across a cut
- **WHEN** a character walks right until the end of a scene and continues to walk right in the next one, in the same place
- **THEN** their position and leg swing follow on from one frame to the next with no pause or jump

#### Scenario: During a dissolve
- **WHEN** the scenes are joined by a quick dissolve
- **THEN** the character is at the same spot in both pictures

#### Scenario: Frames drawn out of order
- **WHEN** the same frame is rendered in a different order
- **THEN** it looks the same

### Requirement: The next scene decides where travel goes
A travelling character SHALL head for the waypoints the next scene sets. A position with no waypoints SHALL place them there, standing. With neither, they SHALL keep going the same way and stop before the edge of the stage. With neither and a new action, they SHALL slow to a stop.

#### Scenario: No directions given
- **WHEN** a running character continues into a scene that sets no position, waypoints or action for them
- **THEN** they keep running the same way at the same speed

#### Scenario: A new destination
- **WHEN** the next scene gives a walking character a waypoint
- **THEN** they walk there from the carried spot, easing from the carried speed without overshooting

#### Scenario: A new action
- **WHEN** the next scene only sets `action: "hug"`
- **THEN** the character slows to a stop within about half a second

### Requirement: Travel enters a new place from the matching side
When the next scene is in a different place, a travelling character SHALL start inside the frame on the side they're coming from, and move the same way at the same pace. A character who wasn't travelling SHALL be placed by the new scene.

#### Scenario: Street to market
- **WHEN** a character leaves a street scene walking right and continues into a market scene
- **THEN** they are visible at the left of the first frame, already walking right

#### Scenario: Walking toward the camera
- **WHEN** a character is walking toward the camera at the cut
- **THEN** they start further from the camera in the new place and keep coming closer

#### Scenario: A chase
- **WHEN** two travelling characters continue into a new place
- **THEN** they keep the same order and distance

### Requirement: Broken movement is flagged
Validation SHALL warn when a continuing character would jump to another spot in the same place, turn back against their travel direction at the cut, or reach the edge of the stage.

#### Scenario: A jump
- **WHEN** a continuing character's own position is far from where the previous scene left them in the same place
- **THEN** validation warns and gives the carried position

#### Scenario: A reversed direction
- **WHEN** a character runs right out of one scene and the next scene's first waypoint sends them left
- **THEN** validation warns that the direction flips

### Requirement: Time jumps break movement
Position and travel SHALL NOT carry into a scene opening with a transition that marks a jump in time.

#### Scenario: Years pass
- **WHEN** a scene opens with `time_sweep` and has a continuing character
- **THEN** the scene places that character itself
