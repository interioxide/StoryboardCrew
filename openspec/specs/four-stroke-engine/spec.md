# four-stroke-engine Specification

## Purpose

Provides an accurate single-cylinder four-stroke engine, built from a fact sheet, as the proof piece for engineering scenes.

## Requirements

### Requirement: Engine built from the fact sheet
A scene SHALL accept a `four-stroke-engine` machine whose geometry comes from the sheet's bore, stroke, rod length, valve sizes and valve timing.

#### Scenario: Changing the stroke
- **WHEN** the sheet's stroke changes
- **THEN** the crank radius, piston travel and derived displacement all change to match

### Requirement: Complete set of named parts
The engine SHALL include a cylinder block, crankcase, cylinder head, head cover, crankshaft with counterweights, connecting rod, piston, piston pin, piston rings, camshaft, intake and exhaust rocker arms, timing drive, intake valve, exhaust valve, valve springs, spark plug, and intake and exhaust ports. Each SHALL have a stable name for labels, cuts and spotlighting.

#### Scenario: Unknown part name
- **WHEN** a script refers to a part the engine does not have
- **THEN** validation fails and suggests the closest valid names

### Requirement: Correct piston motion
Piston position SHALL match the crank-slider formula for the sheet's stroke and rod length within 0.1% of the stroke at every tested angle.

#### Scenario: Half crank turn from the top
- **WHEN** the crank turns 90° from top dead centre
- **THEN** the piston is past the middle of its stroke, as the formula gives for a finite-length rod

### Requirement: Correct four-stroke timing
The full cycle SHALL take 720° of crank rotation, with the camshaft at exactly half crank speed. Valve opening, valve closing and spark SHALL follow the sheet's angles.

#### Scenario: Valve overlap
- **WHEN** the sourced timing opens the intake valve before the exhaust valve closes
- **THEN** both valves are partly open between those angles

#### Scenario: Spark before top dead centre
- **WHEN** the sheet gives a spark angle before top dead centre
- **THEN** the spark shows at that angle during compression, and only once per 720°

### Requirement: Cam, valve and spring stay in contact
The cam SHALL open each valve through its rocker arm. Each rocker SHALL pivot on a fixed shaft, stay on its cam and its valve stem, and give the valve the sheet's lift, and each spring SHALL shorten by exactly the valve lift while staying on both seats.

#### Scenario: Valve at full lift
- **WHEN** a cam reaches its highest point
- **THEN** its rocker arm has tipped fully, its valve is at the sheet's maximum lift and its spring is shortened by the same amount

### Requirement: Stroke name follows the cycle
A scene MAY show the current stroke name, which SHALL be derived from the crank angle.

#### Scenario: Passing bottom dead centre
- **WHEN** the crank passes from the power stroke into the exhaust stroke
- **THEN** the shown name changes at that angle, not at an authored time
