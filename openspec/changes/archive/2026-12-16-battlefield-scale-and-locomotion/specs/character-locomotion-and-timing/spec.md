# Spec Delta

## ADDED Requirements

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
