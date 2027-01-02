# cinematic-camera-physics Specification

## Purpose

Adds physically weighted, deterministic 3D camera dynamics—damped actor tracking with lead room, curved swoop transitions with velocity banking, organic angular handheld breathing, motivated depth-of-field focus pulls, looking-room framing, and signature documentary camera moves—without breaking out-of-order frame determinism.

## Requirements

### Requirement: Deterministic damped actor tracking with lead room
Actor-tracking 3D camera moves (`follow-actor`, `chase-actor`, `side-track`, `over-the-shoulder`, `close-up-push`) SHALL apply deterministic trailing-frame follow inertia and velocity-based lead room in the subject's direction of movement, computed purely from the frame number.

#### Scenario: Moving character receives smooth lead room instead of rigid centering
- **WHEN** a character walks or sprints across the scene during a `follow-actor` or `side-track` shot
- **THEN** the camera aims slightly ahead of the character in the direction of motion and settles smoothly when the character stops, producing identical results regardless of frame render order

#### Scenario: Static character incurs zero artificial drift
- **WHEN** a tracked character stands still during a shot
- **THEN** damped follow inertia and velocity lead converge to the character's exact resting position

### Requirement: Curved Bézier mid-scene swoops with velocity banking
Smooth mid-scene transitions between shots SHALL travel along a curved arc with gentle clearance and subtle lateral roll banking coupled to travel speed, rather than sliding along a flat straight line.

#### Scenario: Wide-to-close-up swoop arcs smoothly and banks into the turn
- **WHEN** a scene smoothly swoops from a wide establishing shot to an off-axis close-up
- **THEN** the camera path bows gently around the midpoint with subtle roll banking that peaks mid-swoop and returns cleanly to zero upon settling

### Requirement: Three-octave angular and translational handheld operator drift
When handheld camera drift is enabled (`handheld > 0` and not in static mode), the 3D camera SHALL apply deterministic multi-frequency operator drift to both camera aim (`lookAt`) and position/roll, scaled calmer on close-ups (`CU`/`ECU`) and livelier on action tracking moves.

#### Scenario: Handheld drift subtly moves both aim and body and stays zero when disabled
- **WHEN** a shot renders with `handheld > 0` versus `handheld: 0`
- **THEN** `handheld > 0` produces subtle deterministic angular aim and position breathing that is gentler on `ECU` than on `chase-actor`, while `handheld: 0` produces zero drift

### Requirement: Motivated depth-of-field rack-focus pulls and cinema moves
The 3D camera system SHALL smoothly interpolate depth-of-field focus distance across mid-scene target transitions, and SHALL support the `rack-focus`, `hero-reveal`, and `dolly-arc-settle` camera moves in the script schema and renderer.

#### Scenario: Rack-focus shifts crisp focus from foreground to background subject
- **WHEN** a scene uses `camera: "rack-focus"` with a primary and secondary character
- **THEN** the camera holds a composed two-layer frame while the depth-of-field focus distance smoothly pulls from the primary subject to the secondary subject across the shot

#### Scenario: Hero-reveal and dolly-arc-settle execute deterministic cinema paths
- **WHEN** a scene uses `camera: "hero-reveal"` or `camera: "dolly-arc-settle"`
- **THEN** `hero-reveal` rises from low framing while pushing in onto the subject's face, and `dolly-arc-settle` glides along a ~20° arc while pushing in and feathering smoothly to a settle

### Requirement: Clamped Rule-of-Thirds looking room on single-character shots
Single-character `MS` and `CU` shots SHALL offset horizontal aim subtly toward the character's facing direction so the character looks into open frame space, clamped within safe portrait and landscape bounds so the subject is never cropped.

#### Scenario: Left- or right-facing character gets safe looking room
- **WHEN** a single character in a `MS` or `CU` shot has `facing: "right"` versus `facing: "left"`
- **THEN** the camera shifts horizontal aim slightly in the facing direction while keeping the character cleanly inside both `9:16` and `16:9` frames

### Requirement: Ballistic projectile camera tracking
The 3D camera system SHALL support a `follow-projectile` camera mode and an optional `followProjectile` projectile id on `Scene3dSchema` and `CameraShotSchema`, allowing the camera to track a moving arrow, bolt, bullet, cannonball, or thrown spear along its parabolic flight path deterministically from the frame number.

#### Scenario: Camera tracks a flying arrow from archer release to target impact
- **WHEN** a shot specifies `camera: "follow-projectile"` and `followProjectile: "<id>"` referencing an active projectile in `scene3d.projectiles`
- **THEN** the camera flies smoothly alongside or slightly behind the projectile's instantaneous trajectory with velocity-aligned look-ahead and subtly settles on the impact point once the projectile lands

#### Scenario: Missing or inactive projectile falls back safely
- **WHEN** `followProjectile` references an id not present in `scene3d.projectiles` or before launch
- **THEN** the camera falls back cleanly to the launch origin or default framing without throwing NaN or runtime errors

### Requirement: Cinematic runner follow-through camera inertia
When an actor-tracking camera (`follow-actor`, `chase-actor`, `side-track`) follows a character sprinting away from a position, the camera SHALL apply velocity-coupled follow-through—subtle speed-responsive framing pull/lead while accelerating and a smooth inertial drift-and-settle after the runner stops or exits—computed purely from the frame number.

#### Scenario: Camera glides with follow-through when a sprinting character stops
- **WHEN** a character sprints across or away from the frame during a `chase-actor` or `follow-actor` shot and comes to a halt
- **THEN** the camera carries gentle forward momentum past the stop frame before feathering smoothly to rest on the character, identically regardless of frame render order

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

### Requirement: Camera subject focus-shift across distant subjects and armies
`Camera3dSchema`, `Scene3dSchema`, and `Shot3dSchema` SHALL support `camera: "focus-shift"` and optional `focusTo` (a character id, faction `"ally" | "enemy"`, or world `[x, y, z]` coordinate) so the 3D camera smoothly transfers focus from the starting subject (`followTarget` or opening centroid) across large distances (`12–60u`) to `focusTo` with distance-scaled altitude clearance, subtle velocity banking, and interpolated DoF `focusDistance`.

#### Scenario: Focus-shift sweeps across a battlefield from ally hero to enemy commander
- **WHEN** a battle scene has `zhao_yun` at `x = -15` and `cao_cao` at `x = +15` and uses `camera: "focus-shift"`, `followTarget: "zhao_yun"`, `focusTo: "cao_cao"`
- **THEN** frame 0 frames `zhao_yun`, mid-shot glides smoothly across the 30u battlefield gap with subtle altitude clearance and lateral roll banking, and the final frames lock cleanly onto `cao_cao` with updated DoF `focusDistance`, identically regardless of frame render order

#### Scenario: Focus-shift tracks a moving destination subject
- **WHEN** `focusTo` names a character who is accelerating from Point A to Point B during the shot
- **THEN** the camera's destination aim tracks the character's live evaluated world position at each frame so the subject never exits frame on arrival
