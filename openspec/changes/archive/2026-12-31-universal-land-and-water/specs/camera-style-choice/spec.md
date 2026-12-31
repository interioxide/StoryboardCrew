# Spec Delta

## MODIFIED Requirements

### Requirement: Impossible options are not offered
One-take styles SHALL be offered only for vertical videos whose place is ready. If only Separate scenes is left, the question SHALL be skipped and the owner told why in one line.

#### Scenario: Place not ready
- **WHEN** the story needs the inside of a body and no such place is ready
- **THEN** the video uses separate scenes and the owner is told that this place is not built yet

#### Scenario: Asked for in the command
- **WHEN** `--camera one-take` is passed with `--format 16:9`, or while no place is ready
- **THEN** the command fails, says why and creates nothing
