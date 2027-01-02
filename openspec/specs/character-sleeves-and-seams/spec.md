# character-sleeves-and-seams Specification

## Purpose

Defines tailored shoulder-to-torso sleeve joins, full support for all schema sleeve styles (`full`, `short`, `wide`, `rolled`, `sleeveless`), true skin-tone necklines, and trouser-to-footwear layering.

## Requirements

### Requirement: Seamless shoulder-to-torso sleeve join
Sleeved arms MUST blend smoothly into the upper torso shoulder socket without a circular ink outline cap cutting across the front of the shoulder.

#### Scenario: Sleeved character shows tailored shoulder seam
- **WHEN** a 2D character wears a sleeved upper garment in `front`, `three-quarter`, `side`, or `back` view
- **THEN** the shoulder cap blends into the torso in matching sleeve color without a dark circular border slicing across the shoulder joint

### Requirement: Complete schema sleeve style rendering
`upperClothing.sleeves` MUST visually differentiate all five schema styles: `full` (tapered sleeve to wrist cuff), `short` (upper-arm sleeve with hem above elbow and bare skin forearm), `rolled` (sleeve past elbow with folded cuff band and bare lower forearm), `wide` (flared hanging sleeve for kimono/hanfu/robe/baro), and `sleeveless` (bare skin arm).

#### Scenario: Short, rolled, and wide sleeves render distinct silhouettes
- **WHEN** characters are configured with `sleeves: "short"`, `"rolled"`, or `"wide"`
- **THEN** `"short"` exposes bare skin below the upper-arm sleeve hem, `"rolled"` adds a folded cuff mid-forearm above bare skin, and `"wide"` flares the distal sleeve ribbon

### Requirement: True skin-tone necklines on open-neck garments
Open-neck upper garments (`tunic`, `blouse`, `dress`) MUST render the character's actual `skin` color inside the V-neck or scoop neckline opening rather than a flat secondary fabric color.

#### Scenario: Dress or blouse neckline matches character skin tone
- **WHEN** a character renders with `upperClothing.style` set to `tunic`, `blouse`, or `dress`
- **THEN** the neckline opening renders in the character's resolved `skin` tone matching the neck and face

### Requirement: Trouser-to-footwear hem layering
Leg cuffs MUST layer behind tall footwear (`boots`, `combat-boots`, `greaves`) to read as tucked in, and drape slightly over low footwear (`shoes`, `sneakers`) with a subtle hem shadow.

#### Scenario: Boots tuck trousers in while dress shoes sit under trouser hems
- **WHEN** a trousered character wears `boots` versus `shoes`
- **THEN** `boots` render in front of the narrowed ankle cuff while `shoes` render beneath the trouser hem
