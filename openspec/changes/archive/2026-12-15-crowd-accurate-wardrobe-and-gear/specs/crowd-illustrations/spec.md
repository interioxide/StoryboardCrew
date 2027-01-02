# crowd-illustrations Specification Delta

## ADDED Requirements

### Requirement: Schema-driven crowd wardrobe and battle gear configuration
`CrowdSchema` SHALL accept an optional `wardrobe` object specifying `clothing`, `headwear`, `cape`, `capeColor`, `footwear`, `gear`, `shield`, `shieldColor`, `accessories`, and `trimColor` so scenes can dress distinct factions, professions, and historical eras accurately while remaining backwards-compatible when `wardrobe` is omitted.

#### Scenario: Explicit faction wardrobe dresses an army crowd
- **WHEN** a crowd spec sets `wardrobe` with `clothing: "armor-lamellar"`, `headwear: "helmet-chinese"`, `cape: "commander-only"`, `footwear: "greaves"`, `gear: "spear"`, `shield: "round"`, and `accessories: ["pauldrons", "belt-plaque", "sash"]`
- **THEN** schema validation succeeds and the renderer attaches matching sculpted Chinese armor, helmets, greaves, spears, round shields, and accessories to the rigged crowd humans

#### Scenario: Omitted wardrobe falls back to deterministic era defaults
- **WHEN** an existing `script.json` specifies `scene3d.crowd` without a `wardrobe` field
- **THEN** schema validation succeeds and deterministic era- and behavior-appropriate clothing, headwear, footwear, and handheld gear are resolved automatically

### Requirement: Bone-attached sculpted 3D headwear, capes, footwear, gear, shields, and accessories
Rigged 3D crowd humans SHALL attach sculpted low-poly geometries directly to corresponding humanoid skeleton bones (`Head`, `Spine`, `Spine2`, `Hips`, `Left/RightShoulder`, `RightHand`, `LeftForeArm`, `Left/RightLeg`, `Left/RightFoot`) so all worn clothing layers, capes, headwear, footwear, weapons, shields, and accessories follow skeletal animation deterministically.

#### Scenario: Headwear and capes animate with skeletal locomotion
- **WHEN** a rigged 3D crowd member executes `Walk`, `Run`, `Jump`, or `Idle` animation clips
- **THEN** bone-attached helmets or hats follow the `Head` bone, tapered capes follow `Spine2` with deterministic wind/stride sway, footwear follows the foot/leg bones, and weapons and shields swing with `RightHand` and `LeftForeArm`

#### Scenario: Footwear and lower-body clothing reflect wardrobe style
- **WHEN** a crowd member is resolved with `footwear` set to `"boots"`, `"greaves"`, `"sandals"`, or `"shoes"` and `clothing` set to armored or robed variants
- **THEN** the renderer paints bone-weighted vertex color zones for sleeves, tunic, trousers, and shoes and attaches matching sculpted footwear and armor or robe layers

### Requirement: Era-anachronism checks for crowd wardrobe and gear
`npm run validate` SHALL check `crowd[].wardrobe` against `scene3d.era` and reject anachronistic modern or firearm gear in earlier historical eras.

#### Scenario: Modern rifle or helmet rejected in ancient or medieval scene
- **WHEN** a scene with `era: "ancient"` or `era: "medieval"` sets `crowd[].wardrobe.gear` to `"rifle"` or `"phone"`, or `headwear` to `"helmet-modern"`
- **THEN** `npm run validate` reports an era-anachronism error

#### Scenario: Period-appropriate weapons and armor pass validation
- **WHEN** a scene with `era: "ancient"` sets `crowd[].wardrobe.gear` to `"spear"`, `"halberd"`, `"sword"`, or `"bow"` and `headwear` to `"helmet-chinese"` or `"helmet-roman"`
- **THEN** era validation passes with zero errors
