# Dance Action

## Purpose

Characters can dance on screen with smooth, believable movement. Dancing must never look like the frantic shaking of `shake_panic` or the bouncing of `hop` movement.

## Requirements

### Requirement: Dance is a valid character action
The script schema SHALL accept `dance` as a character action.

#### Scenario: Script uses the dance action
- **WHEN** a character in `script.json` has `"action": "dance"`
- **THEN** the action passes schema validation

### Requirement: Dance movement is smooth
The renderer SHALL keep dance movement small and free of jitter. Measured at 30 fps, torso tilt SHALL stay under 0.15 rad, and SHALL change by less than 0.03 rad between frames. Leg rotation SHALL change by less than 0.05 rad between frames.

#### Scenario: A character dances for three seconds
- **WHEN** a standing character with the `dance` action is evaluated over 90 frames
- **THEN** torso tilt and the frame-to-frame torso and leg changes stay within the limits

#### Scenario: A terrified character dances while walking
- **WHEN** a character has the `dance` action, a `terrified` expression and `walk` choreography
- **THEN** arm rotation changes by less than 0.09 rad between frames
- **AND** the character does not flip to a flat side profile

### Requirement: Dance visibly moves the whole body
The renderer SHALL move a dancer's hips and legs as well as the arms. Over three seconds, leg rotation SHALL range over more than 0.12 rad and hip shift SHALL exceed 0.08 units.

#### Scenario: Legs and hips take part
- **WHEN** a standing character with the `dance` action is evaluated over 90 frames
- **THEN** leg rotation and hip shift both exceed the minimums

### Requirement: Dancers do not move in lockstep
The renderer SHALL vary dance timing between characters.

#### Scenario: Two dancers share a scene
- **WHEN** two characters with different ids dance at the same moment
- **THEN** their hip shifts differ
