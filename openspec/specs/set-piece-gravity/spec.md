# set-piece-gravity Specification

## Purpose

Keeps set pieces physically believable: everything rests on something, without moving what the author placed correctly.

## Requirements

### Requirement: Unsupported objects come to rest
A set piece that touches no floor, object, wall or ceiling SHALL be lowered onto the nearest surface beneath it. A piece that already touches or overlaps a support MUST NOT be moved.

#### Scenario: Floating jar
- **WHEN** a jar is authored a hand's width above a table
- **THEN** it renders standing on the table

#### Scenario: Chimney in a sloped roof
- **WHEN** a chimney overlaps a sloped roof
- **THEN** it stays where authored

### Requirement: Sunken objects are raised
A set piece whose base is below the floor or a flat supporting top SHALL be raised to stand on it.

#### Scenario: Bowl half inside a table
- **WHEN** a bowl's centre is authored at table-top height
- **THEN** it renders with its base on the table top

### Requirement: Deliberate placement is respected
Gravity MUST NOT move a piece that is held by a character, hung on a wall or ceiling, animated to move or fly, revealed or exploded by the script, or marked `placement: "free"` on itself or its scene.

#### Scenario: Hanging lantern
- **WHEN** a lantern is marked free in mid-air
- **THEN** it stays there

### Requirement: Objects rest with contact shadows
Every resting set piece SHALL cast a contact shadow shaped to its footprint on the surface it rests on.

#### Scenario: Cup on a table
- **WHEN** a cup rests on a table
- **THEN** its shadow lies on the table top, not on the floor

### Requirement: Validation reports moves and instability
Validation SHALL warn, naming the scene and piece, when gravity will move a piece or when a stacked piece's weight is not over its support. These warnings MUST NOT block a render.

#### Scenario: Overhanging crate
- **WHEN** a crate is stacked mostly past the edge of the one below
- **THEN** validation warns that it is unstable
