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
