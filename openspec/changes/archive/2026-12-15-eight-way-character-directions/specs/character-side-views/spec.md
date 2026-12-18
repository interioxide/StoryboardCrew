# Spec Delta

## MODIFIED Requirements

### Requirement: Standing sideways shows a three-quarter view
A character standing or talking while facing `front-left` or `front-right`—or facing cardinal `left` or `right` without a side-view locomotion/work action—SHALL be drawn at a front three-quarter angle with both eyes visible.

#### Scenario: Two people talking
- **WHEN** two standing characters face each other
- **THEN** each shows both eyes, with the nose, mouth and far cheek turned toward the other

#### Scenario: Standing at an explicit front-diagonal facing
- **WHEN** a standing character has resolved view `front-left` or `front-right`
- **THEN** the character renders in front three-quarter view with both eyes visible and facial features shifted toward the facing side

### Requirement: Turns pass through the three-quarter view
When a character turns between non-adjacent directions on the 8-way compass, the renderer SHALL step through intermediate three-quarter views (`front-left`/`front-right` or `back-left`/`back-right`) along the shortest angular path, and the same frame SHALL look the same whatever order frames are rendered in.

#### Scenario: Starting to walk
- **WHEN** a character facing front starts walking right
- **THEN** the front three-quarter view (`front-right`) shows for at least one frame before the side view (`right`)

#### Scenario: Turning from side to back
- **WHEN** a character facing `right` turns to `back`
- **THEN** the back three-quarter view (`back-right`) shows for at least one frame before settling on `back`

### Requirement: Front and back views are unchanged
Characters whose resolved camera-relative view is `front` or `back` (including front-facing head-on scenes and `facingMode: "screen"` characters who do not turn) SHALL look the same as before this change, except while turning or when viewed from an oblique 3D camera angle in `facingMode: "world"`.

#### Scenario: A front-facing scene
- **WHEN** a scene has only front-facing characters viewed head-on from `+Z` who do not turn
- **THEN** its frames are identical to before
