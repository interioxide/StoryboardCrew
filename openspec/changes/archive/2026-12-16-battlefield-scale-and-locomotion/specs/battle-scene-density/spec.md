# Spec Delta

## ADDED Requirements

### Requirement: Real-world battlefield standoff distance between opposing armies
`Scene3dSchema` SHALL support an optional `battlefield` configuration (`separation` in `12..60` world units with default `24`, and `axis: "x" | "z"` with default `"x"`), and `CharacterSpecSchema` and `CrowdSchema` SHALL support optional `faction: "ally" | "enemy"` and expanded `±60` outdoor world coordinates so opposing armies stage at realistic standoff distances (`1u ≈ 1m`).

#### Scenario: Opposing factions stage at real-world standoff distance
- **WHEN** a 3D battle scene sets `battlefield: { separation: 30, axis: "x" }` with `"ally"` and `"enemy"` characters and crowds
- **THEN** `"ally"` units offset onto the negative side (`-15u`) and `"enemy"` units offset onto the positive side (`+15u`) deterministically without overlapping spear tips, and ground/fog planes cover the full `±60u` battlefield

#### Scenario: Validator warns when opposing armies stand unrealistically close
- **WHEN** a wide or establishing battle scene stages `"ally"` and `"enemy"` formations with centroids closer than `12u` apart and without melee contact actions
- **THEN** `sceneWarnings` emits a non-blocking battlefield spacing warning suggesting `battlefield.separation >= 12` or wider `x`/`z` coordinates
