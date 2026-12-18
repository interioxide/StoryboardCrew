# cavalry-and-mounted-combat Specification

## Purpose

Enables first-class mounted cavalry units in 3D scenes where articulated 2D characters ride synchronized 3D horses with realistic saddle seating, gallop physics coupling, mounted combat actions, and cavalry formations.

## Requirements

### Requirement: Mounted 2D characters on synchronized 3D horses
The script schema and 3D renderer SHALL allow a `CharacterSpec` to specify an optional `mount` (`species: "horse"`, optional `color`, `tack`, `bardingColor`, and `behavior`) that renders a grounded 3D horse directly beneath the character and seats the rider securely in the saddle.

#### Scenario: Rider seats cleanly in saddle and moves with the mount
- **WHEN** a character specifies `mount: { species: "horse" }` with choreography waypoints in `walk` or `sprint` mode
- **THEN** the horse and rider travel together along the choreography path with the rider's hips anchored at the saddle height, legs straddling the horse's barrel, and vertical/pitch motion synchronized to the horse's gait cycle

#### Scenario: Cavalry charge with spear or weapon
- **WHEN** a mounted character performs `cavalry_charge` or `charge` while holding a spear or sword
- **THEN** the horse animates a full gallop with dust kicks while the rider leans forward in the saddle with the weapon couched or raised in the direction of travel

### Requirement: Mounted archery and rider tack
Mounted characters SHALL support horse tack (`saddle`, `bridle`, optional `bardingColor`) and mounted archery (`mounted_archery` action) without weapons or legs clipping through the horse's neck or flanks.

#### Scenario: Mounted archer draws and looses from horseback
- **WHEN** a mounted character performs `mounted_archery` while moving
- **THEN** the rider twists the upper torso toward the aim direction with bow drawn clear of the horse's neck while staying seated in the saddle

### Requirement: Cavalry formations and era compatibility
The renderer and validator SHALL support multiple mounted characters forming a cavalry unit and SHALL respect era rules for warhorse equipment.

#### Scenario: Cavalry unit charges in formation
- **WHEN** a battle scene stages two or more mounted characters advancing together
- **THEN** each mount's gallop phase is deterministically offset by character id so horses do not bob in robotic unison
