# character-clothing-profiles Specification

## Purpose

Defines profile-accurate 2D clothing, outerwear, belts, and accessories across front, three-quarter, left/right side, and back views so garments stay anatomically consistent as characters turn and walk.

## Requirements

### Requirement: Side and three-quarter upper-clothing lapel and collar accuracy
In side profile, upper garments and collars (`blazer`, `coat`, `uniform-jacket`, `lapel`, `y-wrap`) MUST display only the leading-edge lapel/collar along the chest contour rather than doubling both left and right lapels; in three-quarter view, the far lapel MUST be foreshortened.

#### Scenario: Blazer in side view shows single leading lapel
- **WHEN** a character wearing a `blazer`, `coat`, or `uniform-jacket` renders in `left` or `right` side profile
- **THEN** only the leading chest lapel and collar edge render along the front torso contour without a doubled rear lapel

### Requirement: Back-view upper clothing, outerwear, and accessories
In `back` view, upper garments, outerwear, and accessories MUST render authentic rear details instead of disappearing into a blank torso: draped hood for `hoodie`, center-back seam/vent for `blazer`/`coat`, rear obi bow for `kimono`/`hanfu`, crossed back straps/tie for `apron`, diagonal rear wrap for `sash`/`bandolier`, rear wrap/tail for `scarf`, crossbody strap for `satchel`, shoulder pads for `epaulettes`, and sculpted butterfly sleeves for `filipiniana`.

#### Scenario: Character turning to back view retains garment identity
- **WHEN** a character wearing a `hoodie`, `kimono`, `blazer`, `filipiniana`, `apron`, `scarf`, or `satchel` renders in `back` view
- **THEN** the rear garment features (hood, obi bow, center-back vent, butterfly sleeves, straps, scarf wrap, or epaulettes) render cleanly on the back torso

### Requirement: Profile-aware lower clothing silhouettes and rear details
Lower garments (`skirt`, `hakama`, `robe-skirt`, `sarong`, `shorts`, `breeches`, `trousers`, `bahag`) MUST scale width to match turned torso depth in `three-quarter` and `side` views, flare subtly with walking stride, replace front fly seams with rear seams/pockets in `back` view, and render the rear hanging flap of `bahag` in `side` and `back` views.

#### Scenario: Walking sideways in a skirt or hakama stays proportional
- **WHEN** a character wearing a `skirt`, `hakama`, or `robe-skirt` walks in `left` or `right` side profile
- **THEN** the lower garment narrows to match side torso depth and flares slightly with stride rather than protruding at full front width

#### Scenario: Back view trousers and bahag show rear construction
- **WHEN** a character wearing `trousers`, `shorts`, or `bahag` renders in `back` view
- **THEN** trousers and shorts show rear pockets or center-back seam instead of a front fly, and `bahag` renders its rear hanging flap

### Requirement: Profile-accurate belts and curved accessories
Belts MUST narrow their buckle to an edge-on profile in `side` view and omit the front buckle in `back` view; `necklace`/`pendant`/`rosary`/`medallion` MUST drape as a curved chain around the neck, and `satchel` MUST connect to the shoulder via a crossbody strap.

#### Scenario: Belt buckle and satchel adapt to profile view
- **WHEN** a character wearing a belt and `satchel` renders in `front`, `side`, and `back` views
- **THEN** the belt buckle narrows edge-on in `side` view and is omitted in `back` view, while the `satchel` displays a continuous crossbody strap across front, side, and back
