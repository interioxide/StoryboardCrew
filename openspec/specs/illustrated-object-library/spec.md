# illustrated-object-library Specification

## Purpose

Lets a script place a finished, recognisable everyday object by name instead of assembling it from basic shapes.

## Requirements

### Requirement: Scripts can place a library object by name
A set piece SHALL accept a library object name in place of a list of parts, with optional size, colours, material, variant and seed. An unknown name MUST fail validation and name the closest known objects.

#### Scenario: Placing a sack
- **WHEN** a set piece names the sack object with a position and no parts
- **THEN** a sack with a gathered, tied neck and woven cloth surface is drawn standing at that position

#### Scenario: Unknown object
- **WHEN** a set piece names an object the library does not have
- **THEN** validation fails and lists the nearest names

### Requirement: Library objects show their real structure
Each library object SHALL be drawn with the parts that identify it in real life, in real-world proportion to a character, and MUST stay recognisable as a silhouette.

#### Scenario: Chair beside a character
- **WHEN** a chair is placed beside an adult character at default size
- **THEN** it has four legs, a seat at about knee height and a backrest

### Requirement: Library covers four object groups
The library SHALL include objects from furniture and household, buildings and street, food, goods and containers, and tools and special items.

#### Scenario: Listing the library
- **WHEN** the script documentation lists the library
- **THEN** every group has named objects and each name renders

### Requirement: Variation is deterministic
The same object with the same settings SHALL render identically every time, and a different seed or variant MUST give a visibly different one.

#### Scenario: A row of jars
- **WHEN** three jars have different seeds
- **THEN** they differ slightly from each other and look the same on every render

### Requirement: Existing set pieces keep their authored shape
The renderer MUST NOT replace a hand-built set piece with a library object because of its name.

#### Scenario: Custom house
- **WHEN** an existing script has a hand-built set piece called "house"
- **THEN** its own parts are drawn
