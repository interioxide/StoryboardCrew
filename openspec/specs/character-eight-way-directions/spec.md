# character-eight-way-directions Specification

## Purpose

Provides full 8-way directional facing (`front`, `front-left`, `left`, `back-left`, `back`, `back-right`, `right`, `front-right`) for articulated 2D characters, including procedural back-three-quarter views, diagonal movement, and automatic 3D camera-relative direction switching.

## Requirements

### Requirement: Canonical 8-way character facing in script schema
The script schema SHALL accept all 8 canonical character facing values (`front`, `front-left`, `left`, `back-left`, `back`, `back-right`, `right`, `front-right`) on character definitions, choreography waypoints, and reaction beats.

#### Scenario: Authoring diagonal facing on character, waypoint, and reaction
- **WHEN** a `script.json` specifies `facing: "front-right"` on a character, `facing: "back-left"` on a choreography waypoint, or `facing: "front-left"` on a reaction beat
- **THEN** schema validation succeeds and the actor evaluator preserves those exact 8-way facing values

#### Scenario: Rejecting invalid facing values
- **WHEN** a `script.json` specifies an unrecognized facing string such as `"north"` or `"diagonal"`
- **THEN** schema validation fails with a clear enum error

### Requirement: Procedural back-three-quarter character view
The 2D character renderer SHALL render distinct `back-left` and `back-right` (`back-three-quarter`) silhouettes showing the back-angled cranium, partial trailing cheek/ear, rear hair/hat wrap, turned back torso, and depth-layered limbs without showing front facial features, with `back-left` mirroring `back-right`.

#### Scenario: Character viewed from back-right
- **WHEN** a character resolves to `back-right`
- **THEN** no front eyes or mouth render, the head shows a back-three-quarter cranium with rear hair and trailing ear, the torso narrows to three-quarter width with rear garment details, and the near-side arm and leg layer in front of the far-side limbs

#### Scenario: Back-left mirrors back-right
- **WHEN** the same character resolves to `back-left`
- **THEN** the silhouette, limb depth ordering, and directional offsets mirror `back-right` horizontally while keeping character height, proportions, and ink thickness identical

### Requirement: Explicit diagonal and cardinal view mapping
Each of the 8 resolved view directions SHALL map deterministically to its corresponding visual profile: `front` to front view, `front-left` and `front-right` to front three-quarter views, `left` and `right` to side profiles (with standing cardinal `left`/`right` preserving 3/4 compatibility where applicable), `back-left` and `back-right` to back-three-quarter views, and `back` to back view.

#### Scenario: Explicit front-three-quarter while standing or walking
- **WHEN** a character's resolved view is `front-left` or `front-right`
- **THEN** the character renders in front three-quarter profile with both eyes visible and the nose and mouth shifted toward the facing side

#### Scenario: Explicit back-three-quarter while standing or walking
- **WHEN** a character's resolved view is `back-left` or `back-right`
- **THEN** the character renders in back-three-quarter profile with rear hair and back torso details visible

### Requirement: Automatic 3D camera-relative 8-way view selection
In 3D scenes, when `facingMode` is `"world"` (the default), the renderer SHALL compute each character's visible 1-of-8 view direction from the horizontal angle between the character's world-space facing heading and the vector from the character to the active 3D camera, purely from the current frame number.

#### Scenario: Camera orbiting a stationary character cycles through all 8 views
- **WHEN** a character with `facing: "front"` (world heading `+Z`) and default `facingMode: "world"` is filmed by an orbiting 3D camera moving 360 degrees around the character
- **THEN** the character smoothly transitions through `front`, `front-right`, `right`, `back-right`, `back`, `back-left`, `left`, `front-left`, and back to `front` in order as the relative camera azimuth crosses each 45-degree octant boundary

#### Scenario: Head-on camera preserves authored facing
- **WHEN** the 3D camera sits directly along `+Z` looking toward `-Z` at a character with `facing: "front"`
- **THEN** the camera-relative azimuth is 0 degrees and the character renders in `front` view

#### Scenario: Out-of-order frame rendering stays deterministic
- **WHEN** frames of an orbiting 3D scene are rendered in arbitrary order
- **THEN** any given frame always resolves to the exact same 1-of-8 view direction and turn state

### Requirement: Screen-locked facing override
`CharacterSpecSchema` SHALL support an optional `facingMode` field (`"world"` | `"screen"`, defaulting to `"world"`) so authors can lock a character's 8-way facing to the 2D screen plane regardless of 3D camera angle.

#### Scenario: Screen-locked character ignores camera orbit
- **WHEN** a character sets `facing: "front"` and `facingMode: "screen"` while a 3D camera orbits 90 degrees to the side
- **THEN** the character continues rendering in `front` view facing the billboarded camera

### Requirement: Diagonal choreography and carry-over auto-facing
When a character moves between choreography waypoints or carries movement across a scene cut without an explicit `facing` override, the actor evaluator SHALL quantize the horizontal travel vector `(dx, dz)` into the nearest of the 8 compass directions.

#### Scenario: Walking diagonally forward-right
- **WHEN** a character travels from `(0, 0)` to `(2, 2)` without an explicit waypoint `facing`
- **THEN** the evaluator resolves the character's world facing to `front-right`

#### Scenario: Walking diagonally away-left
- **WHEN** a character travels from `(0, 0)` to `(-2, -2)` without an explicit waypoint `facing`
- **THEN** the evaluator resolves the character's world facing to `back-left`

### Requirement: Smooth 8-octant turn transitions
When a character turns between non-adjacent directions on the 8-way compass, the renderer SHALL step deterministically through intermediate octants along the shortest angular path rather than snapping abruptly across multiple sectors.

#### Scenario: Turning from front to back passes through intermediate octants
- **WHEN** a character switches from `front` to `back` mid-scene
- **THEN** the character passes through intermediate 3/4, side, and back-3/4 views over the turn ease window before settling on `back`

### Requirement: 3D camera and scene integration for 8-way directions
Single-character looking-room framing, partner reach direction, mount orientation, and sprint dust placement SHALL resolve horizontal direction from all 8 facings (treating `front-left`/`left`/`back-left` as left-leaning and `front-right`/`right`/`back-right` as right-leaning, with `front`/`back` neutral).

#### Scenario: Looking room respects diagonal facing
- **WHEN** a single-character `MS` or `CU` shot frames a character whose resolved view is `front-right` or `back-right`
- **THEN** the camera applies right-leaning looking room (`facingSign = +1`), and applies left-leaning looking room (`facingSign = -1`) for `front-left` or `back-left`

### Requirement: Canonical 16-way character facing in script schema
`CharacterFacingSchema` (`src/script/scriptJson.ts`) SHALL accept all 16 canonical 22.5°-step facing values—preserving all 8 existing values (`front`, `front-right`, `right`, `back-right`, `back`, `back-left`, `left`, `front-left`) and adding the 8 intermediate half-octant values (`front-front-right`, `right-front-right`, `right-back-right`, `back-back-right`, `back-back-left`, `left-back-left`, `left-front-left`, `front-front-left`)—on character definitions, choreography waypoints, and reaction beats.

#### Scenario: Authoring 16-way intermediate facing values succeeds
- **WHEN** a `script.json` specifies `facing: "front-front-right"` on a character, `facing: "right-back-right"` on a choreography waypoint, or `facing: "left-front-left"` on a reaction beat
- **THEN** schema validation succeeds and `evaluateActor3d` preserves those exact 16-way facing values

#### Scenario: Existing 8-way facing values remain fully backward-compatible
- **WHEN** an existing `script.json` uses any of the original 8 facing values (`front`, `front-left`, `left`, `back-left`, `back`, `back-right`, `right`, `front-right`)
- **THEN** schema validation succeeds with zero breaking changes

### Requirement: Parametric 16-sector 2D character rendering
`Character2D3D` and `ProfileParts` SHALL render distinct, smoothly graduated silhouettes across all 16 facing sectors (`22.5°` increments) by computing a continuous yaw factor (`0°` front → `22.5°` slight-front → `45°` front-3/4 → `67.5°` steep-front-side → `90°` side profile → `112.5°` steep-back-side → `135°` back-3/4 → `157.5°` slight-back → `180°` full back), scaling torso width, facial feature shift, ear/cheek visibility, and limb depth ordering smoothly with left/right mirror symmetry.

#### Scenario: Slight front-right (22.5°) differs visibly from full front (0°) and front-right (45°)
- **WHEN** a character resolves to `front-front-right` (`22.5°`)
- **THEN** both eyes and mouth remain clearly visible with a subtle rightward facial shift and slight torso taper, visually intermediate between `front` and `front-right`

#### Scenario: Steep front-side (67.5°) and steep back-side (112.5°) bridge three-quarter and true profile
- **WHEN** a character resolves to `right-front-right` (`67.5°`) or `right-back-right` (`112.5°`)
- **THEN** the silhouette narrows closer to side profile with pronounced near/far limb depth layering while preserving accurate front-edge or rear-cranium cues

### Requirement: Camera-relative 16-way view selection and smooth 16-sector turns
In 3D scenes with `facingMode: "world"` (default), `viewWhileTurning` (`remotion/lib/actor3d.ts`) SHALL quantize the camera-relative horizontal azimuth into 16 equal `22.5°` sectors purely from the frame number, and non-adjacent turns SHALL step deterministically through intermediate `22.5°` sectors along the shortest angular path.

#### Scenario: Orbiting camera cycles smoothly through all 16 character views
- **WHEN** a stationary character with `facing: "front"` is filmed by an orbiting 3D camera sweeping 360°
- **THEN** the resolved view transitions sequentially through all 16 directions at every `22.5°` azimuth boundary with deterministic frame-independent output

#### Scenario: Diagonal choreography auto-facing quantizes into 16 directions
- **WHEN** a character walks along a shallow diagonal vector `(dx = 2, dz = 5)` without an explicit `facing` override
- **THEN** the actor evaluator quantizes the travel heading to `front-front-right` (`22.5°`) rather than snapping coarsely to `front` or `front-right`
