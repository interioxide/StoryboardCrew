# erosion-explainer Specification

## Purpose

Explains how water shapes land over time, forming valleys, caves and sinkholes.

## Requirements

### Requirement: Water runs downhill
Rivers SHALL follow the lowest path on the terrain, and groundwater SHALL flow from a higher water table to a lower one.

#### Scenario: River uphill
- **WHEN** a script draws a river path that climbs
- **THEN** validation fails and names where it climbs

### Requirement: Soft rock wears faster
Erosion SHALL cut softer layers faster than harder ones, using the sheet's order of hardness.

#### Scenario: Waterfall
- **WHEN** a river crosses hard rock lying over soft rock
- **THEN** the soft rock is undercut and the waterfall moves upstream

### Requirement: Moved material goes somewhere
Eroded material SHALL be shown leaving with the water and settling downstream.

#### Scenario: Valley and delta
- **WHEN** a valley deepens
- **THEN** sediment builds up where the river slows

### Requirement: Caves and sinkholes
Caves SHALL form only in rock that water dissolves, and a sinkhole SHALL follow from a loss of support below.

#### Scenario: Sudden collapse
- **WHEN** a cave roof becomes too thin on a spoken word
- **THEN** the ground above drops into the space, and the hole's size fits the cave below

#### Scenario: Wrong rock
- **WHEN** a script puts a dissolved cave in granite
- **THEN** validation fails and names the rock

### Requirement: Rates are sourced
Shown erosion rates and ages SHALL come from the sheet. The motion between them SHALL be marked illustrative.

#### Scenario: Canyon depth over time
- **WHEN** a canyon's sourced age and depth are shown
- **THEN** the depth label at the end matches the source and the illustrative note is visible
