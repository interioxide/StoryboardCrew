# character-lying-pose Specification

## Purpose

Defines how 2D articulated characters render, elevate onto beds or horizontal surfaces, avoid false furniture push-out, orient by facing direction, articulate relaxed reclined limbs, cast body-length shadows, and transition cleanly when performing the `lying` and `sleeping` actions.

## Requirements

### Requirement: Grounded surface and bed elevation for lying characters
When a character performs `lying` or `sleeping` without an explicit vertical elevation override, the renderer MUST place the character resting on top of any underlying bed or horizontal resting surface across all camera modes, or flush on the ground plane (`y = 0`) when no surface lies underneath.

#### Scenario: Lying on a bed rests on top of the mattress in eye-level cameras
- **WHEN** a character performs `lying` or `sleeping` at the position of a `bed` dressing item with no explicit `y` value and a non-top-down camera (such as medium shot, close-up, or dolly)
- **THEN** the character renders resting visibly on top of the mattress surface rather than sunk inside the bed frame at floor height
- **AND** camera headroom and close-up framing target the elevated head height above the mattress

#### Scenario: Lying on the floor rests cleanly on the ground plane
- **WHEN** a character performs `lying` or `sleeping` on open ground with no underlying bed and no explicit `y` value
- **THEN** the character's reclined body rests flush on the ground plane (`y = 0`) without floating above or clipping beneath the floor

#### Scenario: Explicit vertical elevation overrides automatic surface height
- **WHEN** a character performing `lying` or `sleeping` specifies an explicit `y` elevation (such as atop a custom set-piece table or sarcophagus)
- **THEN** the renderer elevates the lying body relative to the specified `y` height

### Requirement: Resting-furniture obstacle exemption
When a character performs `lying` or `sleeping`, obstacle resolution and script validation MUST allow the character to occupy resting furniture footprints (such as beds, sofas, benches, cots, daybeds, mats, or sarcophagi) without pushing the character off the furniture or reporting a standing-inside-furniture collision warning.

#### Scenario: Lying character stays on the bed during obstacle resolution
- **WHEN** a character performs `lying` or `sleeping` within the footprint of a `bed` dressing item or daybed set piece
- **THEN** obstacle resolution keeps the character at its scripted `(x, z)` position on the bed instead of shoving it onto the floor beside the bed
- **AND** script validation does not emit a `stands inside set piece` warning for that resting surface

#### Scenario: Standing characters remain blocked by beds
- **WHEN** a standing or walking character is placed inside the footprint of a `bed` dressing item
- **THEN** obstacle resolution still pushes the standing character cleanly outside the bed footprint

### Requirement: Centered and facing-aware lying orientation
When a character performs `lying` or `sleeping`, the renderer MUST center the horizontal body around the character's scripted `(x, z)` anchor regardless of body height scaling and MUST orient head and feet consistently with the character's facing direction.

#### Scenario: Lying body stays centered across body heights
- **WHEN** characters with different body height scales (such as child, short, average, or tall proportions) perform `lying` at `(x, z)`
- **THEN** each character's horizontal body midpoint aligns near `(x, z)` without shifting off-center toward the feet or head

#### Scenario: Facing direction controls head-left vs head-right orientation
- **WHEN** a character performs `lying` facing `right` (or `front`) versus facing `left`
- **THEN** the head end and feet end mirror cleanly across the horizontal axis without rendering the face upside down
- **AND** close-up camera framing targets the actual head end matching that orientation

### Requirement: Relaxed reclined posture and body-length shadow
When a character performs `lying`, the renderer MUST articulate a relaxed reclined posture distinct from stiff standing or carried poses and MUST cast an elongated body-length contact shadow aligned beneath the reclined body.

#### Scenario: Living lying character shows relaxed limbs and subtle breathing
- **WHEN** a living character (expression not `dead`) performs `lying`
- **THEN** the arms rest naturally alongside or across the torso, the legs show a subtle relaxed bend rather than rigid standing alignment, and the chest exhibits gentle breathing motion
- **AND** an elongated contact shadow spans beneath the horizontal body on the resting surface

#### Scenario: Dead lying character remains completely still
- **WHEN** a character with expression `dead` performs `lying`
- **THEN** the character maintains a relaxed horizontal resting posture with zero breathing or idle sway motion

### Requirement: Smooth transition into and out of lying
The renderer MUST smoothly interpolate body rotation, elevation, and horizontal offset when a character transitions between an upright action and `lying` (or `sleeping`), and MUST start fully reclined at frame 0 when a scene opens in `lying` or `sleeping`.

#### Scenario: Scene opening in lying starts fully reclined
- **WHEN** a scene begins at frame 0 with a character's initial action set to `lying` or `sleeping`
- **THEN** the character renders fully horizontal and grounded from the first frame with no upright-to-lying snap

#### Scenario: Reaction into or out of lying blends smoothly
- **WHEN** a character transitions between an upright action and `lying` via a reaction beat
- **THEN** the body rotation, elevation, and horizontal centering interpolate continuously across the transition blend window without single-frame pops
