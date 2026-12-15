# Spec Delta

## ADDED Requirements

### Requirement: Animated hinged double-door portal set-piece shape
`SET_PIECE_SHAPES` and the 3D set-piece renderer SHALL support `shape: "portal-doors"` with optional `openAtPct` (default `0.15`), `openDurationPct` (default `0.45`), and `openAngleDeg` (default `95`) fields, rendering a framed stone/wood doorway with hinged left and right door leaves that swing open smoothly around their outer vertical hinges from the frame number.

#### Scenario: Hinged portal doors swing open during a scene
- **WHEN** a 3D scene includes a `setPiece` with `shape: "portal-doors"` and `openAtPct: 0.2`, `openDurationPct: 0.4`
- **THEN** before `20%` of the scene both leaves remain closed flush inside the frame, between `20%` and `60%` the left and right leaves rotate symmetrically outward around their hinges with eased motion, and after `60%` they hold cleanly open at `openAngleDeg`

#### Scenario: Out-of-order frame determinism for portal doors
- **WHEN** frames of a `portal-doors` scene are rendered in arbitrary order
- **THEN** any given frame produces the exact same hinge rotation angles with no dependence on prior rendered frames
