# Spec Delta

## ADDED Requirements

### Requirement: Full-battlefield staging bounds for props, set pieces, dressing, and VFX
`Prop3dSchema`, `SetPieceSchema`, `Vfx3dSchema`, and `DressingItemSchema` SHALL accept XZ coordinates across `[-60, 60]` world units (matching characters, crowds, and projectiles), and `Scene3dSchema` SHALL permit up to `16` props and `14` VFX entries per scene so banners, fortifications, war drums, and smoke/fire plumes can stage on both sides of wide battlefields.

#### Scenario: Enemy banner, palisade, and fire VFX stage at 28u standoff
- **WHEN** a battle scene places a `flag` prop at `x: 28`, a `setPiece` at `pos: [26, 0, -4]`, a `dressing` item at `pos: [24, 0, 2]`, and a `fire` VFX at `pos: [27, 0, -3]`
- **THEN** schema validation succeeds without range errors and all four render at their world positions

#### Scenario: Out-of-bounds coordinates beyond ±60u are rejected
- **WHEN** a prop, set piece, dressing item, or VFX specifies an X or Z coordinate outside `[-60, 60]`
- **THEN** schema validation rejects the script with a range error

### Requirement: Faction standoff shifts advancing crowd destinations
When `applyBattlefieldStandoff` offsets a faction's `crowd[].pos` along the battlefield axis, it SHALL offset that crowd's optional `moveTo` destination by the same delta (clamped to `[-60, 60]`) so advancing or retreating formations preserve their intended travel vector.

#### Scenario: Advancing enemy crowd keeps its travel vector under standoff offset
- **WHEN** an `"enemy"` crowd has `pos: [2, 0]` and `moveTo: [-4, 0]` in a scene with `battlefield: { separation: 24, axis: "x" }` and an `"ally"` cluster at `x: -2`
- **THEN** both `crowd.pos[0]` and `crowd.moveTo[0]` shift positively by the same standoff delta, preserving the `-6u` westward advance
