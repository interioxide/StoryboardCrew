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
