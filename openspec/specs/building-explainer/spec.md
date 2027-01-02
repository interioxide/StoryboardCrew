# building-explainer Specification

## Purpose

Explains how houses, multi-storey buildings and skyscrapers are built, stand up and survive earthquakes.

## Requirements

### Requirement: House model
A house model SHALL include foundation, floor, wall frame or masonry, openings, roof, insulation, plumbing and wiring as separate layers that can be shown or hidden on spoken words.

#### Scenario: Peeling a wall
- **WHEN** the narration goes from the outside of a wall inward
- **THEN** each layer comes off in its real order

#### Scenario: Local building type
- **WHEN** the sheet describes a concrete hollow-block house or a timber-frame house
- **THEN** the walls, roof and foundation follow that type

### Requirement: Multi-storey building model
A building model SHALL include foundation, columns, beams, slabs, core, stairs, lifts and facade, with storey count and heights from the sheet.

#### Scenario: Forty storeys
- **WHEN** the sheet gives 40 storeys
- **THEN** 40 are drawn and the total height matches the sheet

### Requirement: Sway in an earthquake is computed
A building's sway SHALL be computed from its floors' masses, stiffness and damping and a stated ground motion. Values that are not published SHALL follow the typical-value rules.

#### Scenario: Matching rhythm
- **WHEN** the ground shakes at the building's natural rhythm
- **THEN** the sway grows much larger than at a very different rhythm

### Requirement: Dampers and base isolation
Tuned mass dampers and base isolators SHALL change the computed sway, so that views with and without them can be compared fairly.

#### Scenario: Side-by-side comparison
- **WHEN** the same building is shown with and without a damper under the same shaking
- **THEN** both use identical inputs and the difference comes only from the damper

### Requirement: Damage is handled with care
Collapse scenes SHALL be marked illustrative and SHALL NOT show people being hurt.

#### Scenario: Soft storey failure
- **WHEN** a scene shows a weak ground floor failing
- **THEN** the illustrative note is visible and no people are in the building
