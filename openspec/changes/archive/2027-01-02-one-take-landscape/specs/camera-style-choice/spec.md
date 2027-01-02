# Spec Delta

## MODIFIED Requirements

### Requirement: The owner chooses the camera style
For a new video, `/make-video` SHALL ask how the camera should move, after the story structure is known, offering One-take, One-take with a few cuts and Separate scenes in plain words. It SHALL NOT make a one-take video unless the owner picked one.

#### Scenario: All styles possible
- **WHEN** the story's place is ready, in a 9:16 or a 16:9 video
- **THEN** the owner sees the three options and picks one

#### Scenario: Choice given in the command
- **WHEN** the owner passes `--camera`
- **THEN** the question is not asked

#### Scenario: Resumed video
- **WHEN** a video is resumed
- **THEN** its recorded choice is used and the question is not asked again

### Requirement: Impossible options are not offered
One-take styles SHALL be offered only for a video whose place is ready, or together with the change that makes them possible. When a one-take cannot be made as things stand, the question SHALL still be asked, SHALL give the reason, and SHALL recommend Separate scenes.

#### Scenario: Place not ready
- **WHEN** the story needs the inside of a body and no such place is ready
- **THEN** the owner is told that this place is not built yet and chooses between separate scenes, a version of the story that fits a ready place (when there is one), and stopping so the place can be built

#### Scenario: Landscape video
- **WHEN** the video is 16:9 and a ready place fits the story
- **THEN** the owner gets the same three options as for a vertical video, and the video stays 16:9

#### Scenario: Asked for in the command
- **WHEN** `--camera one-take` is passed while no place is ready
- **THEN** the command fails, says why and creates nothing
