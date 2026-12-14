# seated-motion Specification

## Purpose

Characters sit down and stand up as a visible movement instead of changing pose in a single frame.

## Requirements

### Requirement: Sitting down is a movement
When a character changes from a standing to a chair-seated action within a scene, the renderer SHALL lower them into the seat over 0.4 to 0.7 seconds, with the legs bending as they go.

#### Scenario: Sitting mid-scene
- **WHEN** a standing character has a reaction to `sit_idle`
- **THEN** knees and hips move a little on each frame until seated
- **AND** no body part jumps more than 0.12 units in one frame

### Requirement: Standing up is a movement
When a character changes from a chair-seated to a standing action within a scene, the renderer SHALL raise them over 0.4 to 0.7 seconds.

#### Scenario: Standing up mid-scene
- **WHEN** a seated character has a reaction to `standing`
- **THEN** the movement plays in reverse within the same limits

### Requirement: Seated scenes start seated
A character whose scene starts with a seated action SHALL be fully seated on the first frame.

#### Scenario: Scene opens on a desk worker
- **WHEN** a character's starting action is `sit_type`
- **THEN** the first frame shows them seated, as before this change
