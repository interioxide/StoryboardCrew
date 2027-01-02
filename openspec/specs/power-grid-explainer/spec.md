# power-grid-explainer Specification

## Purpose

Follows electricity from a power plant to a home and explains why voltage is raised and lowered on the way.

## Requirements

### Requirement: Grid from plant to home
A grid model SHALL connect a generator, step-up transformer, transmission line, substation, distribution line and home, with each stage's voltage from the sheet.

#### Scenario: Travelling along the grid
- **WHEN** the narration moves from plant to home
- **THEN** each stage is highlighted in order with its own voltage

### Requirement: Line loss is computed
Power lost in a line SHALL be computed from its current and resistance for the power delivered.

#### Scenario: Raising the voltage ten times
- **WHEN** the same power is sent at ten times the voltage
- **THEN** current is one tenth and the shown loss is one hundredth

### Requirement: Supply and demand
A grid scene MAY show frequency reacting to an imbalance. The direction of change SHALL be correct, and its size SHALL be sourced or marked illustrative.

#### Scenario: Sudden demand
- **WHEN** demand rises above supply
- **THEN** frequency falls until supply catches up

### Requirement: Mixed sizes are declared
Where one scene shows stages at different scales, it SHALL say that sizes and distances are not to one scale.

#### Scenario: Plant and house together
- **WHEN** a power plant and a house appear together at different scales
- **THEN** the not-to-scale note is shown
