# Spec Delta

## ADDED Requirements

### Requirement: Realistic running animation when moving away from a position
When a character sprints or runs away from a starting position (`moveMode: "sprint"` or fleeing/retreating actions such as `run_panic` and `charge`), the locomotion solver SHALL apply a forward sprint torso lean proportional to speed, high rear heel-kick push-off, smooth acceleration ramp-in and deceleration settle at waypoint boundaries, and perspective-correct rear/diagonal running poses when moving away from the camera along the Z axis.

#### Scenario: Character sprints away from a starting position with acceleration and dust
- **WHEN** a character's choreography moves rapidly from a start waypoint to a distant waypoint in `sprint` mode
- **THEN** the character leans forward into the run, pumps bent elbows in opposition to legs, kicks the trailing heel high during push-off, and spawns deterministic footstep dust puffs at foot-strike frames

#### Scenario: Character runs deeper into the scene away from camera
- **WHEN** a character sprints primarily in the `-Z` direction (away from the camera)
- **THEN** the renderer transitions cleanly into rear-facing (`back`) or diagonal running kinematics with animated leg lift, heel-kick silhouette, and arm pump rather than sliding stiffly backward
