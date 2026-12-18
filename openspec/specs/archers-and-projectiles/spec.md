# archers-and-projectiles Specification

## Purpose

Provides archer bow-draw and release character choreography plus a deterministic 3D ballistic projectile system for arrows, bolts, bullets, cannonballs, and thrown spears with parabolic arcs, trails, volleys, and impact effects.

## Requirements

### Requirement: Archer draw and release actions
The character action schema and pose solver SHALL support `draw_bow` (pulling bowstring back with arrow nocked) and `loose_arrow` (release recoil and follow-through) as era-appropriate historical actions for both standing and mounted archers.

#### Scenario: Standing archer draws and looses an arrow
- **WHEN** a character with a bow performs `draw_bow` followed by a `loose_arrow` reaction at a target word
- **THEN** the bow arm extends toward the target, the drawing hand pulls back to the cheek/jaw with anticipation, and on release the drawing hand recoils backward cleanly

### Requirement: Deterministic 3D ballistic projectiles and volleys
`Scene3dSchema` SHALL accept an optional `projectiles` array defining single projectiles or multi-projectile volleys (`kind`: `"arrow" | "bolt" | "bullet" | "cannonball" | "spear"`, `id`, `from`, `to`, `arcHeight`, `atPct` / `atWord`, `durationPct`, `count`, `spread`, `trailColor`, `impactVfx`), evaluated purely from the frame number.

#### Scenario: Arrow volley arcs along parabolic trajectories and sticks or bursts on impact
- **WHEN** a scene defines an arrow volley with `count > 1`, `from`, `to`, and `arcHeight > 0`
- **THEN** each arrow launches with a deterministic stagger and spread, pitches tangent to its instantaneous parabolic velocity vector, renders a clean motion trail, and triggers impact VFX or sticks into the ground upon arrival

#### Scenario: Bullet or cannonball travels along high-speed trajectory
- **WHEN** a scene defines a `bullet` or `cannonball` projectile
- **THEN** the projectile renders with species/ordnance-appropriate geometry (sleek brass slug with tracer streak or iron cannonball with dark smoke trail) and evaluates identically regardless of frame render order

### Requirement: Era-accurate projectile validation
`src/script/era.ts` and `src/script/checks.ts` SHALL enforce era compatibility on `scene3d.projectiles` so modern ordnance (`bullet`, `cannonball`) is rejected in ancient scenes while arrows and spears remain valid across historical eras.

#### Scenario: Modern bullet rejected in ancient battle scene
- **WHEN** a scene with `era: "ancient"` includes a projectile of `kind: "bullet"`
- **THEN** `validate` reports an era error blocking the render
