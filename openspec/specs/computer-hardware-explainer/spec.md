# computer-hardware-explainer Specification

## Purpose

Explains computer parts through real component teardowns, then a clearly simplified look inside a chip.

## Requirements

### Requirement: Computer components
The kit SHALL provide a case, motherboard, processor with cooler, memory, graphics card, solid-state drive and power supply, sized by sourced standards where they exist and shown with no brand logos.

#### Scenario: Standard board size
- **WHEN** a motherboard uses a published standard size
- **THEN** its outline and mounting holes match that standard

### Requirement: Teardown in assembly order
A computer and its components SHALL support exploded views in the order they come apart.

#### Scenario: Reaching the processor
- **WHEN** the processor is singled out
- **THEN** the cooler lifts away before the processor does

### Requirement: Chip zoom is marked as simplified
A zoom from package to chip to transistors SHALL state the change of scale and mark the transistor layout illustrative.

#### Scenario: Zooming into a chip
- **WHEN** the camera goes from the processor to its transistors
- **THEN** the scale shown changes with the zoom and the illustrative note appears at the transistor layer

### Requirement: Transistor switching is correct
A transistor SHALL let current through only when its gate is on, for its type.

#### Scenario: Gate turns off
- **WHEN** the gate of an n-type transistor turns off
- **THEN** current through it stops

### Requirement: Data paths follow the components
Data markers SHALL travel only along connections that exist between the shown components, and speeds shown SHALL come from the sheet.

#### Scenario: Opening a file
- **WHEN** the narration opens a file
- **THEN** data goes from the drive to memory and then to the processor
