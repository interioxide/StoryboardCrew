# character-locomotion-and-timing Specification

## Purpose

Defines grounded walk and sprint leg/foot kinematics, anticipation and overshoot curves on major action transitions, and eye-lead reaction sequencing for natural 2D character body movement.

## Requirements

### Requirement: Grounded walk and sprint foot-roll and stride bob
Walking and sprinting cycles MUST include swing-phase knee bend, heel-strike to toe-off foot pitch rotation, and a double-frequency vertical torso bob synchronized to stride phase so feet read as planting rather than skating.

#### Scenario: Walking character shows knee bend, foot pitch, and vertical stride bounce
- **WHEN** a 2D character moves in `walk` or `sprint` mode
- **THEN** the trailing and leading shoes pitch through heel-strike and toe-off, knees flex during swing-through, and the body bobs twice per full stride cycle

### Requirement: Action transition anticipation and overshoot
High-energy action transitions (such as `jump`, `slam_desk`, `sword_swing`, `shrug`, `point_viewer`, and `shocked` recoils) MUST include a brief anticipation dip/wind-up and damped settle overshoot rather than a flat monotonic blend.

#### Scenario: High-energy action begins with wind-up and settles with overshoot
- **WHEN** a character transitions from an idle or neutral action into a high-energy gesture or impact action
- **THEN** the pose briefly anticipates opposite to the primary motion before snapping into the peak pose and settling with slight damped overshoot

### Requirement: Eye-lead reaction and turn sequencing
When a character shifts gaze or turns between facing views, eye movement MUST lead the head turn, followed by shoulder and torso rotation over staggered frames.

#### Scenario: Gaze shift or turn leads with eyes before head and torso
- **WHEN** a character reacts to a new gaze target or changes facing direction
- **THEN** pupils shift toward the target first, followed by head rotation and then torso/arm follow-through on staggered frames

### Requirement: Realistic running animation when moving away from a position
When a character sprints or runs away from a starting position (`moveMode: "sprint"` or fleeing/retreating actions such as `run_panic` and `charge`), the locomotion solver SHALL apply a forward sprint torso lean proportional to speed, high rear heel-kick push-off, smooth acceleration ramp-in and deceleration settle at waypoint boundaries, and perspective-correct rear/diagonal running poses when moving away from the camera along the Z axis.

#### Scenario: Character sprints away from a starting position with acceleration and dust
- **WHEN** a character's choreography moves rapidly from a start waypoint to a distant waypoint in `sprint` mode
- **THEN** the character leans forward into the run, pumps bent elbows in opposition to legs, kicks the trailing heel high during push-off, and spawns deterministic footstep dust puffs at foot-strike frames

#### Scenario: Character runs deeper into the scene away from camera
- **WHEN** a character sprints primarily in the `-Z` direction (away from the camera)
- **THEN** the renderer transitions cleanly into rear-facing (`back`) or diagonal running kinematics with animated leg lift, heel-kick silhouette, and arm pump rather than sliding stiffly backward

### Requirement: Physical Point-A-to-Point-B translation with acceleration for all moving 2D actions
Every 2D locomotion action (`walking`, `march`, `sneak`, `running`, `run_panic`, `charge`, `cavalry_charge`, `ride_mount`, `swim_stroke`, `row`, `pulling`, `ride_moto`) MUST physically translate the character's world `(x, z)` position from starting Point A toward Point B along their facing direction (or explicit `moveTo` / `choreography` target) using a deterministic acceleration ramp-in from rest, cruise velocity, and deceleration settle—never staying frozen at `(startX, startZ)` in place.

#### Scenario: Walking, marching, or charging without explicit choreography moves from A to B with acceleration
- **WHEN** a character has `action: "walking"`, `"march"`, `"charge"`, or `"cavalry_charge"` at `(startX, startZ)` with no `choreography` waypoints
- **THEN** the character starts at `(startX, startZ)` with zero initial velocity, accelerates smoothly over the ramp-in window into cruise speed along their facing heading, covers measurable world distance by scene end, and never stays frozen at `(startX, startZ)`

#### Scenario: Explicit moveTo shorthand travels from Point A to Point B with acceleration and deceleration
- **WHEN** a character specifies `moveTo: [endX, endZ]` alongside a moving action
- **THEN** the character starts at `(startX, startZ)`, accelerates smoothly toward `[endX, endZ]`, faces the direction of travel, and decelerates cleanly to rest at `[endX, endZ]` by the end of the move, computed purely from the frame number

#### Scenario: Stride phase and sprint lean couple to instantaneous speed
- **WHEN** a character accelerates from rest into a walk, run, or charge
- **THEN** instantaneous speed rises smoothly from `0` to cruise speed (preventing foot-skating jumps at frame 0) and forward torso lean scales proportionally with speed
