# Spec Delta

## MODIFIED Requirements

### Requirement: Camera-relative 16-way view selection and smooth 16-sector turns
In 3D scenes with `facingMode: "world"` (default), the renderer SHALL resolve camera-relative character orientation continuously from the horizontal azimuth difference between the character's world heading and the active 3D camera purely from the frame number, smoothly interpolating silhouette width, facial shift, and shoulder/leg anchors across all 360 degrees without snapping at `front`, `side`, or `back` sector boundaries.

#### Scenario: Orbiting camera cycles smoothly through all 16 character views
- **WHEN** a stationary character with `facing: "front"` is filmed by an orbiting 3D camera sweeping 360°
- **THEN** the resolved view transitions sequentially through all 16 directions at every `22.5°` azimuth boundary with deterministic frame-independent output and continuous silhouette parameters with no abrupt jump across `0°`, `90°`, `180°`, or `270°`

#### Scenario: Gentle camera angles near front do not trigger a threshold snap
- **WHEN** a 3D camera slowly orbits from `0°` past `11.25°` relative to a character facing `front`
- **THEN** the character's torso width, face shift, and limb anchors vary continuously rather than switching abruptly at a fixed angle threshold

#### Scenario: Diagonal choreography auto-facing quantizes into 16 directions
- **WHEN** a character walks along a shallow diagonal vector `(dx = 2, dz = 5)` without an explicit `facing` override
- **THEN** the actor evaluator quantizes the travel heading to `front-front-right` (`22.5°`) rather than snapping coarsely to `front` or `front-right`

## ADDED Requirements

### Requirement: Continuous head silhouette morphing across camera orbits
The renderer SHALL morph the character's 2D head silhouette continuously across front, three-quarter, side, and back-three-quarter contours as the camera-relative azimuth changes, rather than jumping abruptly between four static outlines.

#### Scenario: Head contour morphs smoothly from front to side profile
- **WHEN** a 3D camera orbits smoothly from `0°` (`front`) to `90°` (`right`) around a character
- **THEN** the head outline vertices interpolate continuously between the front, three-quarter, and side contours with deterministic frame-independent output

### Requirement: Smooth limb depth ordering and receding-feature fade across turns
As a character turns or is orbited by a 3D camera, near/far arm and leg depth offsets SHALL ramp smoothly with relative azimuth, and receding facial features (far eye and receding ear) SHALL scale smoothly toward zero before hiding at the silhouette edge.

#### Scenario: Far eye and receding ear compress smoothly before hiding
- **WHEN** a character turns from front three-quarter (`45°`) into full side profile (`90°`)
- **THEN** the far eye and receding ear narrow progressively as they approach the head silhouette edge rather than disappearing in a single-frame pop

### Requirement: Camera-elevation vertical face parallax
In 3D scenes with elevated or low-angle cameras (such as crane, drone-orbit, or object-dive shots), the character renderer SHALL apply a subtle, bounded vertical facial-feature parallax offset derived from the camera's elevation angle relative to the character's head.

#### Scenario: High-angle camera shifts facial features subtly downward
- **WHEN** a 3D camera views a character from significantly above head height
- **THEN** the character's eyes, nose, and mouth shift subtly downward within the head silhouette (within safe bounds) while keeping ear and hair alignment intact
