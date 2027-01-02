# Spec Delta

## Purpose

Ensures battle and war scenes automatically stage realistic multi-character armies rather than sparse 1-on-1 duels by enforcing battle cast density rules in the validator and scene-director guidelines.

## ADDED Requirements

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
