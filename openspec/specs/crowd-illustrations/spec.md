# crowd-illustrations Specification

## Purpose

Defines realistic, shading-mode-aware instanced 3D background crowd rendering with sculpted anatomy, era-accurate layered clothing, varied hair and expressive facial features, knee-and-elbow articulated animation, extended crowd behaviors, handheld props, and focal orientation.

## Requirements

### Requirement: Shading-mode-aware crowd materials
The 3D crowd renderer SHALL adapt its materials to the active channel shading mode so `"pbr"` scenes render physically-based surfaces (soft fabric sheen on clothing, warm matte skin, subtle specular hair, and distinct footwear/leather roughness) while `"toon"` scenes preserve 3-band cel-shaded rendering.

#### Scenario: PBR channel renders physically-based crowd materials
- **WHEN** a 3D scene with `scene3d.crowd` renders under `shadingMode: "pbr"`
- **THEN** crowd clothing, skin, hair, and footwear use physically-based materials with per-instance colors multiplied against neutral white base materials

#### Scenario: Toon channel preserves cel-shaded crowd materials
- **WHEN** a 3D scene with `scene3d.crowd` renders under `shadingMode: "toon"`
- **THEN** crowd meshes render with 3-band cel-shaded toon materials while retaining the upgraded geometry and animation

### Requirement: Sculpted anatomy and era-accurate layered clothing
Each crowd member SHALL be rendered with contoured human proportions and era-appropriate layered clothing rather than plain uniform cylinders, including varied sleeve lengths, outerwear or apron/shawl layers, waist belts, collars or neckwear, trousers or flared/pleated skirts, and rounded grounded footwear.

#### Scenario: Historical era produces period-appropriate silhouettes
- **WHEN** a crowd renders in a scene with `era` set to `"ancient"`, `"medieval"`, `"renaissance"`, or `"early-modern"`
- **THEN** deterministic member wardrobes select period-appropriate tunics, robes, cloaks, aprons, skirts, and muted historical palettes without modern caps or contemporary streetwear

#### Scenario: Modern or vintage era produces contemporary layered outfits
- **WHEN** a crowd renders in a scene with `era` set to `"vintage"`, `"modern"`, or `"futuristic"` (or omitted)
- **THEN** deterministic member wardrobes include varied outerwear (jackets, vests, collars), short and long sleeves exposing forearms where appropriate, and contemporary footwear and color palettes

### Requirement: Varied hair, headwear, and expressive facial features
Each crowd member SHALL display varied deterministic hairstyles and headwear alongside multi-part facial features consisting of eyes with sclera and dark pupils that blink deterministically, angled eyebrows, a sculpted nose, ears, an animated mouth, and optional eyeglasses in modern or vintage eras.

#### Scenario: Deterministic facial blinking and expressions
- **WHEN** a crowd renders across sequential frames
- **THEN** each member blinks on a deterministic staggered schedule derived from its member index and time, and adjusts eyebrow height and mouth shape according to behavior energy

#### Scenario: Diverse hairstyles and era-matched headwear
- **WHEN** a crowd block of multiple members renders
- **THEN** members exhibit distinct hair silhouettes (such as parted, wavy/curly, bob, bangs, ponytail/bun, long back drape, bald/receding, mustaches, and beards) and era-matched headwear (such as headscarves, hoods, wide-brim hats, berets, fedoras, or visored caps)

### Requirement: Articulated two-segment limbs and natural body mechanics
Each crowd member SHALL animate with two-segment legs (upper thigh and lower calf with knee flexion and foot pitch), two-segment arms (upper arm, forearm, and hand), subtle torso-versus-hip yaw twist, breathing motion, and staggered head glances, all computed deterministically from frame time and member index.

#### Scenario: Knee flexion during locomotion and seated stances
- **WHEN** a crowd member performs `march`, `stroll`, `dance`, `panic`, or `sit`
- **THEN** the upper and lower leg segments bend at the knee joint with grounded or lifted shoe alignment rather than pivoting as a single rigid straight rod

#### Scenario: Frame-order determinism
- **WHEN** crowd pose calculations are evaluated at the same frame time and member index in any order
- **THEN** every transform, blink state, and wardrobe trait returns identical values without relying on mutable frame history or `Math.random()`

### Requirement: Extended crowd behaviors, handheld props, and focal lookAt
`CrowdSchema` SHALL remain backwards-compatible with all existing scripts while supporting optional behaviors (`sit`, `stroll`, `panic` in addition to `watch`, `cheer`, `dance`, `protest`, `march`), optional handheld crowd `props` (`"none" | "auto" | "signs" | "flags" | "phones" | "umbrellas" | "torches"`), and an optional world-space `lookAt` (`[x, z]`) focal point.

#### Scenario: Backwards compatibility for existing crowd specs
- **WHEN** an existing `script.json` specifies `scene3d.crowd` using only legacy fields (`pos`, `rows`, `cols`, `spacing`, `colors`, `rotY`, `behavior`, `cheerAtWord`/`cheerAtPct`)
- **THEN** schema validation succeeds with no script edits required and defaults `props` to `"auto"` (non-intrusive) and `lookAt` to natural forward/staggered gaze

#### Scenario: Focal lookAt orients crowd heads toward target
- **WHEN** a crowd spec provides `lookAt: [x, z]`
- **THEN** each crowd member's head yaw turns toward the target world position within natural anatomical neck rotation limits, layered with subtle glance micro-motion

#### Scenario: Era validation blocks anachronistic crowd props
- **WHEN** a script sets `props: "phones"` on a crowd in a pre-modern `era` (`ancient`, `medieval`, `renaissance`, `early-modern`, or `vintage`)
- **THEN** `npm run validate` reports an era-anachronism check failure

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

### Requirement: Point-to-point advancing and retreating crowd formations
`CrowdSchema` SHALL accept an optional `moveTo: [x, z]` (`[-60, 60]` per axis) so 3D crowd blocks physically translate from `pos` to `moveTo` over the scene duration using deterministic smooth acceleration and deceleration while preserving internal formation spacing.

#### Scenario: Marching army formation advances from pos to moveTo
- **WHEN** a crowd block sets `pos: [22, -2]`, `moveTo: [8, -2]`, and `behavior: "march"`
- **THEN** the block starts at `[22, -2]` at frame 0, accelerates smoothly across the battlefield without teleporting, and arrives at `[8, -2]` by the end of the scene

#### Scenario: Crowd without moveTo remains stationary in world space
- **WHEN** a crowd block omits `moveTo`
- **THEN** its world origin stays fixed at `pos`, preserving backwards compatibility with all existing scripts

#### Scenario: Advancing crowd auto-orients along travel heading when rotY is omitted
- **WHEN** a crowd block sets `moveTo` and omits `rotY`
- **THEN** the formation rotates to face the `[moveTo[0] - pos[0], moveTo[1] - pos[1]]` travel direction deterministically
