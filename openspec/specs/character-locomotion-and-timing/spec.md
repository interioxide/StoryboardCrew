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
