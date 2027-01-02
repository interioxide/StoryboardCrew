# Spec Delta

## MODIFIED Requirements

### Requirement: Impossible options are not offered
One-take styles SHALL be offered for every story, in 9:16 and 16:9. When the story needs ground, water or things to change in a way that no ready place can show, the owner SHALL be told before the script is written.

#### Scenario: Indoor story
- **WHEN** the story takes place in rooms and on streets, with people talking
- **THEN** the owner gets the three options, and a one-take goes through those places in one shot

#### Scenario: Landscape video
- **WHEN** the video is 16:9
- **THEN** the owner gets the same three options as for a vertical video, and the video stays 16:9

#### Scenario: Place not ready
- **WHEN** a one-take's story needs a place to be dug up, flooded or cut open, and no such place is ready
- **THEN** the owner is told and asked how to go on before the script is written

#### Scenario: Asked for in the command
- **WHEN** `--camera one-take` is passed, with either screen shape and for any story
- **THEN** the video is created with that choice
