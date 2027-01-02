# character-cinematic-animation Specification

## Purpose

Defines continuous, cinematic cartoon-style 2D character animation including cascading overlapping follow-through, arc-based gesture transitions, turn anticipation, footstep/beat squash-and-stretch, and fluid moving holds.

## Requirements

### Requirement: Cascading overlapping action and follow-through chain
Body motion MUST propagate sequentially down the kinematic chain (`hips` → `torso` → `shoulders` → `arms` → `forearms/hands` → `head` → `hair/cloth`) with deterministic damped lag so limbs and head settle naturally after torso movement rather than stopping rigidly on the same frame.

#### Scenario: Action stop or recoil settles sequentially from torso to extremities
- **WHEN** a character completes a fast gesture, step, or reaction beat
- **THEN** forearm/hand angles and head tilt lag slightly behind torso rotation and settle smoothly with damped follow-through

### Requirement: Arc-based gesture transitions and turn anticipation
Arm and hand transitions between poses MUST follow curved kinematic arcs (elbow lead with wrist drag) rather than straight linear angle interpolation, and profile turns (`front` ↔ `three-quarter` ↔ `side`) MUST include a subtle vertical dip and head-lead anticipation.

#### Scenario: Raising or swinging an arm follows a smooth curved arc
- **WHEN** a character transitions between distinct arm poses (e.g., `standing` to `presenting`, `point_viewer`, or `shrug`)
- **THEN** the elbow leads the wrist along a smooth arc with natural wrist drag, and profile turns dip subtly through `three-quarter`

### Requirement: Cartoon squash-and-stretch and continuous moving holds
Footsteps during `walk`/`sprint`, landings, and high-energy emotional pops MUST trigger subtle volume-preserving squash-and-stretch (`scaleX * scaleY ≈ 1`), and idle/speaking holds MUST sustain continuous organic weight-shift and micro-motion with zero robotic popping or dead freezes.

#### Scenario: Footstep contact and emotional pop trigger volume-preserving squash-and-stretch
- **WHEN** a character lands a stride footstep or triggers a high-energy reaction (`shocked`, `shrug`, `slam_desk`, `laughing`)
- **THEN** the rig applies a brief, smooth volume-preserving squash-and-stretch pulse (`|scaleX * scaleY - 1| < 0.02`) without abrupt frame-to-frame discontinuities
