# Spec Delta

## ADDED Requirements

### Requirement: Point-to-point advancing and retreating crowd formations
`CrowdSchema` SHALL accept an optional `moveTo: [x, z]` (`[-60, 60]` per axis) so 3D crowd blocks physically translate from `pos` to `moveTo` over the scene duration using deterministic smooth acceleration and deceleration while preserving internal formation spacing.

#### Scenario: Marching army formation advances from pos to moveTo
- **WHEN** a crowd block sets `pos: [22, -2]`, `moveTo: [8, -2]`, and `behavior: "march"`
- **THEN** the block starts at `[22, -2]` at frame 0, accelerates smoothly across the battlefield without teleporting, and arrives at `[8, -2]` by the end of the scene

#### Scenario: Crowd without moveTo remains stationary in world space
- **WHEN** a crowd block omits `moveTo`
- **THEN** its world origin stays fixed at `pos`, preserving backwards compatibility with all existing scripts

#### Scenario: Advancing crowd auto-orients along travel heading when rotY is omitted
- **WHEN** a crowd block sets `moveTo` and omits `rotY`
- **THEN** the formation rotates to face the `[moveTo[0] - pos[0], moveTo[1] - pos[1]]` travel direction deterministically
