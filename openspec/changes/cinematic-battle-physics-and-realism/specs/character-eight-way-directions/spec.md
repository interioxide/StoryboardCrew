# character-eight-way-directions Delta Specification

## ADDED Requirements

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
