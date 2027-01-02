# dam-explainer Specification

## Purpose

Explains how a dam holds back water, releases floods safely and makes electricity.

## Requirements

### Requirement: Dam types and parts
The kit SHALL provide gravity, arch and embankment dams with foundation, body, spillway, gates, intake and powerhouse where the type has them.

#### Scenario: Cut through an embankment dam
- **WHEN** an embankment dam is cut
- **THEN** its watertight core and outer fill show as separate layers

### Requirement: Water pressure is computed
Pressure arrows SHALL grow with depth, and the total push SHALL be computed from water depth.

#### Scenario: Twice the depth
- **WHEN** the water becomes twice as deep
- **THEN** pressure at the bottom doubles and the total push becomes four times larger

### Requirement: Resistance matches the type
A gravity dam SHALL show its weight resisting the push, and an arch dam SHALL show force carried into the valley walls.

#### Scenario: Gravity dam check
- **WHEN** a gravity dam's sheet gives a weight that cannot resist the water at that depth
- **THEN** validation fails and gives both forces

### Requirement: Water level and flow agree
The reservoir level SHALL follow inflow and outflow, and water SHALL pass only through open gates, the spillway or the turbines.

#### Scenario: Gates open
- **WHEN** a gate opens on a spoken word
- **THEN** water flows through it, and the level falls if outflow exceeds inflow

### Requirement: Hydropower is computed
Power output SHALL be computed from flow, height and efficiency.

#### Scenario: Shown output
- **WHEN** the sheet gives flow, height and efficiency
- **THEN** the shown power follows from them and is checked against a published figure if there is one
