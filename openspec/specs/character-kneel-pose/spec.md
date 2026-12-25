# character-kneel-pose Specification

## Purpose

Defines how 2D articulated characters render, ground, orient, and transition into and out of the `kneel` action across front, three-quarter, side, and back views, including footwear and lower-garment clearance.

## Requirements

### Requirement: Grounded one-knee kneel contact
When a character performs the `kneel` action, the renderer MUST lower the character's hips to a grounded kneeling height and place both the kneeling knee and the planted front foot on the ground plane (`y = 0`) without floating or sinking below the floor.

#### Scenario: Side or three-quarter kneel rests on the floor
- **WHEN** a character performs `kneel` facing `right` or `left`
- **THEN** the kneeling back knee rests on the ground plane (`y ≈ 0`) with the back shin extending backward along the floor and the back foot tucked toes-down touching the ground
- **AND** the planted front foot rests flat on the ground plane (`y ≈ 0`) beneath a nearly vertical front shin and forward-angled front thigh

#### Scenario: Body height scaling preserves ground contact
- **WHEN** a character with a non-default body height (such as child, short, or tall proportions) performs `kneel`
- **THEN** the kneeling knee, tucked back foot, and planted front foot remain grounded on the floor (`y = 0`) without clipping underground or floating

### Requirement: Facing-direction mirroring for side and three-quarter kneel
When a character performs `kneel` while facing `left` or `right`, the kneeling leg layout MUST mirror cleanly with the facing direction so the planted leg is always forward and the kneeling leg is always behind.

#### Scenario: Facing right vs facing left mirrors the kneel
- **WHEN** two characters perform `kneel` with opposite horizontal facings (`right` vs `left`)
- **THEN** the character facing `right` plants its forward foot toward `+X` and trails its kneeling shin toward `-X`, and the character facing `left` mirrors that geometry with the planted foot toward `-X` and the kneeling shin toward `+X`
- **AND** neither leg is hidden by far-leg culling during `kneel`

### Requirement: Foreshortened front and back kneel illustration
When a character performs `kneel` while facing `front` or `back`, the renderer MUST draw foreshortened kneeling legs rather than flat sideways-bent limbs so the kneel reads clearly toward or away from the camera.

#### Scenario: Front-facing kneel reads toward the camera
- **WHEN** a character performs `kneel` facing `front`
- **THEN** the hips drop to kneeling height, the planted leg extends forward in depth (`+Z`) with its shin descending vertically to a grounded shoe, and the kneeling leg descends from the hip to a grounded knee near `y = 0` with its trailing foot tucked behind in depth (`-Z`)

#### Scenario: Back-facing kneel preserves dorsal view
- **WHEN** a character performs `kneel` facing `back`
- **THEN** the hips drop to kneeling height with grounded foreshortened legs and back-facing footwear (soles/heels visible) without front-facing shoe details

### Requirement: Smooth kneel transition continuity
The renderer MUST smoothly interpolate hip height, leg geometry, and footwear orientation when a character transitions between an upright action and `kneel`, and MUST start fully knelt when a scene opens in `kneel`.

#### Scenario: Scene opening in kneel starts fully knelt
- **WHEN** a scene begins at frame 0 with a character's initial action set to `kneel`
- **THEN** the character is rendered fully knelt from the first frame with zero standing-to-kneeling snap

#### Scenario: Reaction into or out of kneel interpolates without pops
- **WHEN** a character transitions from `standing` to `kneel` (or `kneel` to `standing`) via a reaction beat
- **THEN** hip height, knee positions, and foot positions move continuously across the blend window with no single-frame jump

### Requirement: Lower-garment floor clearance while kneeling
When a kneeling character wears a skirt, robe, hakama, sarong, or clerical/papal/royal lower garment, the garment hem MUST stay at or above the ground plane (`y >= 0`) instead of plunging beneath the floor.

#### Scenario: Robed or skirted character kneels cleanly
- **WHEN** a character wearing a robe, cassock, skirt, hakama, or sarong performs `kneel`
- **THEN** the lower garment follows the lowered hips and its bottom hem remains above the floor plane (`y >= 0`) while covering the upper legs
