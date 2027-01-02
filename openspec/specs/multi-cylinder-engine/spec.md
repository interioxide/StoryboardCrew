# multi-cylinder-engine Specification

## Purpose

Extends the approved four-stroke engine to the multi-cylinder petrol and diesel engines found in cars.

## Requirements

### Requirement: Cylinder count and layout
A car engine model SHALL support inline engines with 2 to 6 cylinders and V engines with 6 or 8, using the sheet's bore, stroke, rod length and bank angle.

#### Scenario: Inline four
- **WHEN** the sheet describes an inline four-cylinder engine
- **THEN** four pistons share one crankshaft and the derived displacement counts all four

#### Scenario: Unsupported layout
- **WHEN** a sheet asks for a rotary or 12-cylinder engine
- **THEN** validation fails and lists the supported layouts

### Requirement: Firing order drives every cylinder
Each cylinder SHALL follow the same cycle, offset by the sheet's firing order and crank layout, with even firing where the real engine has it.

#### Scenario: Inline four firing 1-3-4-2
- **WHEN** the engine turns through 720 degrees
- **THEN** exactly one cylinder starts its power stroke every 180 degrees, in the order 1, 3, 4, 2

#### Scenario: Order does not suit the crank
- **WHEN** a firing order cannot occur with the given crank layout
- **THEN** validation fails and names the first cylinder that conflicts

### Requirement: Car engine parts
The model SHALL support double overhead cams, two or four valves per cylinder, water jackets, a flywheel and an oil pan, each with a stable name.

#### Scenario: Four valves per cylinder
- **WHEN** the sheet gives four valves per cylinder
- **THEN** both intake valves of a cylinder open together and both exhaust valves open together

### Requirement: Diesel ignition
A diesel engine SHALL have no spark plug, SHALL draw in air only, and SHALL inject fuel near the end of compression.

#### Scenario: Diesel compression
- **WHEN** a diesel cylinder nears the top of compression
- **THEN** fuel sprays in and burns with no spark shown

### Requirement: Single-cylinder engine is unchanged
The existing single-cylinder engine SHALL keep its fields, checks and appearance.

#### Scenario: Existing proof scenes
- **WHEN** the recorded engine scenes are rendered after this change
- **THEN** their frames match
