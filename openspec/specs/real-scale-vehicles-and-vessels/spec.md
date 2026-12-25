# real-scale-vehicles-and-vessels Specification

## Purpose

Defines real-life physical scale proportions (anchored to 1 world unit ≈ 1 meter relative to ~1.8u human characters) and curved playable vessel geometry for all procedural boats, ships, land vehicles, and aircraft so scenes never rely on toy-sized vehicles or square box ship platforms.

## Requirements

### Requirement: Real-life scale proportions for ships, boats, vehicles, and aircraft
All procedural watercraft, land vehicles, and aircraft MUST render at realistic physical scale relative to ~1.8-unit human characters (`1 world unit ≈ 1 meter`) using a shared pure-TypeScript dimension registry, rather than miniature toy proportions.

#### Scenario: Historic sailing ship renders at real carrack/galleon proportions
- **WHEN** a 3D scene places a `ship` prop in a historic era with default `scale: 1`
- **THEN** the hull renders at real-life carrack/galleon scale (length ≥ 14 units, beam ≥ 4.6 units) with curved hull geometry, raised forecastle and sterncastle, wide playable waist deck, and tall rigged masts towering over standing characters

#### Scenario: Modern cargo ship and warship render at monumental scale
- **WHEN** a 3D scene places a modern `ship` or `warship` prop with default `scale: 1`
- **THEN** the vessel renders at monumental ocean-going proportions (length ≥ 18 units) relative to human characters while keeping its curved hull, bridge superstructure, and deck details crisp

#### Scenario: Small boats render at human-scale hull proportions
- **WHEN** a 3D scene places a `wooden-skiff` or `fishing-boat` prop with default `scale: 1`
- **THEN** the boat renders at real small-craft proportions (3.2–7.5 units long) with a curved hollow cockpit sized naturally for standing or seated characters

#### Scenario: Land vehicles and aircraft render at real-life scale
- **WHEN** a 3D scene places a `car`, `jeepney`, `bus`, `tank`, `train`, `helicopter`, `fighter-jet`, or `airplane` with default `scale: 1`
- **THEN** each vehicle renders at realistic physical dimensions relative to human characters (e.g., bus ~11u long, train car ~16u long, airliner wingspan ~22u+)

### Requirement: Playable curved ship decks without square box platforms
Large watercraft (`ship`, `warship`) MUST provide a wide, curved, walkable wooden or steel waist deck integrated directly into their lofted 3D hull so multiple characters and deck props can be staged on board without constructing flat square `box` or `rounded-box` platforms.

#### Scenario: Multiple characters and deck props stage directly on a curved ship hull
- **WHEN** a scene places 2–4 characters and deck props within the waist deck footprint of a real-scale `ship` prop
- **THEN** all characters and props ground cleanly onto the curved ship's deck surface inside its gunwales without needing any separate `rounded-box` hull `setPiece`
