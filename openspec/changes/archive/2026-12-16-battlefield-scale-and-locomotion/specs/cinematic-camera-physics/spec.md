# Spec Delta

## ADDED Requirements

### Requirement: Camera subject focus-shift across distant subjects and armies
`Camera3dSchema`, `Scene3dSchema`, and `Shot3dSchema` SHALL support `camera: "focus-shift"` and optional `focusTo` (a character id, faction `"ally" | "enemy"`, or world `[x, y, z]` coordinate) so the 3D camera smoothly transfers focus from the starting subject (`followTarget` or opening centroid) across large distances (`12–60u`) to `focusTo` with distance-scaled altitude clearance, subtle velocity banking, and interpolated DoF `focusDistance`.

#### Scenario: Focus-shift sweeps across a battlefield from ally hero to enemy commander
- **WHEN** a battle scene has `zhao_yun` at `x = -15` and `cao_cao` at `x = +15` and uses `camera: "focus-shift"`, `followTarget: "zhao_yun"`, `focusTo: "cao_cao"`
- **THEN** frame 0 frames `zhao_yun`, mid-shot glides smoothly across the 30u battlefield gap with subtle altitude clearance and lateral roll banking, and the final frames lock cleanly onto `cao_cao` with updated DoF `focusDistance`, identically regardless of frame render order

#### Scenario: Focus-shift tracks a moving destination subject
- **WHEN** `focusTo` names a character who is accelerating from Point A to Point B during the shot
- **THEN** the camera's destination aim tracks the character's live evaluated world position at each frame so the subject never exits frame on arrival
