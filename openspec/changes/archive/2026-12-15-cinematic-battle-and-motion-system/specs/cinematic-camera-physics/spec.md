# Spec Delta

## ADDED Requirements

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
