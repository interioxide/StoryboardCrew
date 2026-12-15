# battle-scene-density Specification

## Purpose

Ensures battle and war scenes automatically stage realistic multi-character armies rather than sparse 1-on-1 duels by enforcing battle cast density rules in the validator and scene-director guidelines.

## Requirements

### Requirement: Deterministic battle and war scene detection
The script validator (`src/script/checks.ts`) SHALL detect battle and war scenes from combat cues (combat actions such as `charge`, `sword_swing`, `block_shield`, `cavalry_charge`, `draw_bow`, `loose_arrow`, `aim_weapon`, active `projectiles`, or battlefield `vfx` combined with soldier/mounted roles).

#### Scenario: Combat scene with charging soldiers is identified as a battle scene
- **WHEN** a scene contains soldiers performing `charge` or `sword_swing` with weapons or projectiles
- **THEN** the battle-density check evaluates the scene against battle staging requirements

#### Scenario: Non-combat indoor dialogue scene is unaffected
- **WHEN** a scene depicts peaceful conversation or indoor court dialogue with no combat actions or projectiles
- **THEN** the battle-density check does not emit any warning

### Requirement: Minimum multi-character battle density
When a scene is classified as a battle or war scene, the validator SHALL warn if the scene has fewer than 3 foreground 2D characters (unless it is a `CU` / `ECU` close-up shot) or lacks at least one background `scene3d.crowd` formation representing the wider army.

#### Scenario: Sparse 1-on-1 wide battle triggers density warning
- **WHEN** a `MS` or `WIDE` battle scene has only 2 characters and no `scene3d.crowd`
- **THEN** `validate` emits a `warn scene:` message instructing the scene director to add foreground combatants and background army `crowd` formations

#### Scenario: Well-populated battle scene passes cleanly
- **WHEN** a `MS` or `WIDE` battle scene stages at least 3 foreground 2D combatants plus at least one `scene3d.crowd` formation
- **THEN** `validate` emits zero battle-density warnings

### Requirement: Real-world battlefield standoff distance between opposing armies
`Scene3dSchema` SHALL support an optional `battlefield` configuration (`separation` in `12..60` world units with default `24`, and `axis: "x" | "z"` with default `"x"`), and `CharacterSpecSchema` and `CrowdSchema` SHALL support optional `faction: "ally" | "enemy"` and expanded `±60` outdoor world coordinates so opposing armies stage at realistic standoff distances (`1u ≈ 1m`).

#### Scenario: Opposing factions stage at real-world standoff distance
- **WHEN** a 3D battle scene sets `battlefield: { separation: 30, axis: "x" }` with `"ally"` and `"enemy"` characters and crowds
- **THEN** `"ally"` units offset onto the negative side (`-15u`) and `"enemy"` units offset onto the positive side (`+15u`) deterministically without overlapping spear tips, and ground/fog planes cover the full `±60u` battlefield

#### Scenario: Validator warns when opposing armies stand unrealistically close
- **WHEN** a wide or establishing battle scene stages `"ally"` and `"enemy"` formations with centroids closer than `12u` apart and without melee contact actions
- **THEN** `sceneWarnings` emits a non-blocking battlefield spacing warning suggesting `battlefield.separation >= 12` or wider `x`/`z` coordinates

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
