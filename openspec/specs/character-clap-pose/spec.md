# character-clap-pose Specification

## Purpose

Defines how 2D articulated characters render clapping hands, solve width- and facing-aware clapping arm kinematics, and position the synchronized clap-impact burst across front, three-quarter, side, and back views.

## Requirements

### Requirement: Edge-on clapping hand illustration
When a character performs the `clap` action without a held prop blocking the hand, the renderer MUST draw edge-on clapping palms facing each other rather than wide-spread front-facing open palms.

#### Scenario: Front-facing palms face inward toward each other
- **WHEN** a character performs `clap` facing `front`
- **THEN** the left and right hands render with fingers held together in an edge-on clapping silhouette oriented toward the chest centerline so the two palms visibly meet at impact

#### Scenario: Back-facing hands respect dorsal layering
- **WHEN** a character performs `clap` facing `back`
- **THEN** the clapping hands remain layered behind the back torso silhouette rather than appearing in front of the character's back

### Requirement: Width-aware front clapping contact without hairpin kinks
When a character performs `clap` facing `front` or `back`, the arm kinematics MUST adapt to the character's shoulder width so the hands swing clearly apart at open phase and meet cleanly at chest center at strike without crossing or leaving a wide gap, while avoiding extreme hairpin elbow folds.

#### Scenario: Palms meet cleanly across slim, child, average, and stocky builds
- **WHEN** characters with `child`, `slim`, `average`, `stocky`, or `broad` body proportions perform `clap` facing `front`
- **THEN** at the strike peak both hands meet at chest center without crossing past each other or leaving an awkward gap
- **AND** at the open phase the hands separate clearly apart before snapping back inward

#### Scenario: Elbow bend stays anatomically smooth
- **WHEN** a character performs `clap` in any phase of the cycle
- **THEN** neither elbow bends past a sharp hairpin fold (`|elbowRot| <= 2.2 rad`), preventing pinched rubber-hose limb loops

### Requirement: Direction-aware side and three-quarter clapping
When a character performs `clap` while facing `left` or `right`, both arms MUST extend forward in front of the chest toward the facing direction and clap together there rather than swinging behind the back or crossing in an X across the torso.

#### Scenario: Side and three-quarter clap stays in front of the chest
- **WHEN** a character performs `clap` facing `right`
- **THEN** both hands stay forward of the torso (`+X`) in front of the chest throughout the clap cycle, opening apart and snapping together cleanly at a front-of-chest strike point

#### Scenario: Facing left mirrors facing right
- **WHEN** a character performs `clap` facing `left`
- **THEN** the arm angles and front-of-chest strike point mirror the `right`-facing clap cleanly toward `-X`

### Requirement: Midpoint-anchored and depth-aware clap impact burst
The synchronized radial clap-impact burst MUST be positioned at the midpoint between the two clapping hands and layered appropriately for the character's facing view.

#### Scenario: Impact burst follows hand midpoint in front and side views
- **WHEN** `clapPulse` reaches its impact peak while a character performs `clap` facing `front`, `left`, or `right`
- **THEN** the radial impact burst renders centered at the midpoint of the left and right clapping hands (chest center in front view, forward of the chest in `left` and `right` views)

#### Scenario: Impact burst layers behind torso in back view
- **WHEN** `clapPulse` reaches its impact peak while a character performs `clap` facing `back`
- **THEN** the radial impact burst is layered behind the torso (`z < -0.05`) instead of floating in front of the character's back
