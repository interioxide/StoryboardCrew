# terrain-block-explainer Specification

## Purpose

Shows the ground as a cut-away block with real layers, depth and time, as the base for every geology topic.

## Requirements

### Requirement: Terrain blocks with layers
A terrain block SHALL show a surface and its underground layers on cut sides, with order and thickness from the sheet. Layers SHALL NOT cross or leave gaps.

#### Scenario: Four layers
- **WHEN** the sheet lists four rock layers with thicknesses
- **THEN** the block's sides show them in that order at the stated scale

#### Scenario: Older rock on top
- **WHEN** a younger layer is listed below an older one without a sourced reason such as folding or faulting
- **THEN** validation fails and names both layers

### Requirement: Rock types look distinct
Common rock and ground types SHALL be told apart by pattern as well as colour, with a legend.

#### Scenario: Greyscale copy
- **WHEN** a block is viewed without colour
- **THEN** sandstone, limestone, shale, basalt and granite can still be told apart

### Requirement: Folding and faulting keep layers whole
Bending or breaking a block SHALL move all layers together, keep each layer continuous on each side of a break, and offset layers by the same slip.

#### Scenario: Slip on a fault
- **WHEN** a fault slips by a stated distance
- **THEN** every layer it crosses is offset by that distance along the fault

### Requirement: Geologic time is shown
A process spanning years or more SHALL show a time readout with sourced dates or spans.

#### Scenario: Millions of years
- **WHEN** a scene covers 5 million years in six seconds
- **THEN** a readout moves through that span and the illustrative note is shown

### Requirement: Map to block
A scene SHALL be able to move from a place on a map to a terrain block of that place, keeping its direction and stating the block's real size.

#### Scenario: Zooming into a fault
- **WHEN** the narration moves from a country map to a fault
- **THEN** the block opens at that location with north kept in the same direction
