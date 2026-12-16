# battle-scene-density Delta Specification

## ADDED Requirements

### Requirement: Both opposing and allied armies MUST appear in non-close-up battle scenes
When a 3D scene is classified as a battle or war scene (`isBattleScene` or `scene3d.battlefield` is set) and its primary `shot` is NOT `"CU"` or `"ECU"`, `checkScriptJson` (`src/script/checks.ts`) SHALL hard-fail validation unless BOTH `"ally"` and `"enemy"` factions are visibly represented with:
- At least one named foreground 2D combatant (`characters[]`) per active side (or at least 2 total named combatants across opposing factions when one side is represented on distant vessels), AND
- At least one `scene3d.crowd` formation for `"ally"` AND at least one `scene3d.crowd` formation for `"enemy"` (so both protagonist and antagonist armies/crews are visible in battle, never an empty enemy ship or solo duel).

#### Scenario: Naval battle scene with only allied crew fails validation
- **WHEN** a `WIDE` naval battle scene stages Korean `"ally"` characters and an `"ally"` crowd on a `panokseon` facing empty enemy `atakebune` ships with zero `"enemy"` characters or `"enemy"` crowd formations
- **THEN** `npm run validate` fails with a blocking error instructing the author to stage opposing `"enemy"` combatants and an `"enemy"` `crowd` formation on the enemy vessels or battle line

#### Scenario: Battle scene with both allied and opposing crews passes validation
- **WHEN** a `WIDE` or `MS` battle scene stages `"ally"` foreground combatants + `"ally"` `crowd` AND `"enemy"` foreground combatants + `"enemy"` `crowd`
- **THEN** `npm run validate` passes the opposing-army density check without error

#### Scenario: Close-up dramatic reaction beat inside a battle is exempt
- **WHEN** a battle scene uses `shot: "CU"` or `shot: "ECU"` focusing on a single wounded commander or tight weapon action
- **THEN** the opposing-army hard-fail check does not block the close-up scene

### Requirement: Active battle scenes MUST include combat VFX and ballistic projectiles
When a non-`CU`/`ECU` 3D scene is classified as a battle scene with `scene3d.battlefield` set, `checkScriptJson` SHALL hard-fail validation if the scene has zero `scene3d.vfx` combat effects (such as `fire`, `smoke`, `explosion`, `muzzle-flash`, `sparks`, `dust-cloud`, `ember-haze`, `splash`) OR zero `scene3d.projectiles` (unless melee-only close-quarters combat actions such as `sword_swing` or `charge` are active on opposing characters within `6u`).

#### Scenario: Ranged naval battle with zero projectiles fails validation
- **WHEN** a `WIDE` battlefield scene stages opposing ships at standoff distance with zero `scene3d.projectiles` and no close melee contact
- **THEN** `npm run validate` fails with a blocking error requiring ballistic `projectiles` and combat `vfx`
