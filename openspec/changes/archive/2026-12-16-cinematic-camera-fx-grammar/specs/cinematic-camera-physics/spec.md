# Spec Delta

## ADDED Requirements

### Requirement: Accordion whip-push and whip-pull 3D camera moves
The 3D camera system and `script.json` schema SHALL support `whip-push-in` and `whip-pull-out` camera moves that rapidly transition framing distance inside a single 3D scene using an overshoot or smooth cubic ease (`easeOutBack` / `easeInOutCubic`), computed purely from the frame number, and SHALL automatically schedule a subtle `swish` sound cue when used.

#### Scenario: Intra-scene whip push-in onto a character or prop
- **WHEN** a 3D scene or mid-scene shot specifies `camera: "whip-push-in"`
- **THEN** the camera accelerates cleanly from wider framing to tighter subject framing with brief settle overshoot while respecting indoor wall bounds and safe portrait/landscape margins, and the render plan schedules a subtle `swish` SFX cue at the move onset

#### Scenario: Continuous whip pull-out reveal
- **WHEN** a 3D scene or mid-scene shot specifies `camera: "whip-pull-out"`
- **THEN** the camera pulls smoothly from tight subject framing back to an establishing wide framing within the shot duration, computed deterministically from the frame number

### Requirement: 3D portal push-through camera move
The 3D camera system and `script.json` schema SHALL support `camera: "portal-push-through"` to drive the lens physically through a doorway or `portal-doors` set piece along the forward axis from exterior/entry framing through the threshold without abrupt clipping or backwards jumps.

#### Scenario: Camera pushes through opening portal doors
- **WHEN** a scene uses `camera: "portal-push-through"` with a `portal-doors` set piece
- **THEN** the camera advances monotonically through the doorway plane along a smooth curve synchronized with the door opening window, remaining frame-deterministic in any render order
