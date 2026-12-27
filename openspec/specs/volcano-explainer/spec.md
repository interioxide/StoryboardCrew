# volcano-explainer Specification

## Purpose

Explains how magma rises, why some volcanoes explode and others flow, and how they are built.

## Requirements

### Requirement: Volcano types
The kit SHALL provide shield, stratovolcano, cinder cone and caldera volcanoes, with height, width and crater size from the sheet.

#### Scenario: Shield and stratovolcano together
- **WHEN** both appear at one scale
- **THEN** the shield is far wider and flatter, following their sourced sizes

### Requirement: Inside a volcano
A cut volcano SHALL show its magma chamber, conduit, vents and the layers from past eruptions.

#### Scenario: Cutting a stratovolcano
- **WHEN** it is cut open
- **THEN** ash and lava layers alternate from the vent outward

### Requirement: Eruption style follows magma
Eruption style SHALL follow the sheet's magma type and gas content: runny magma flows, and thick gas-rich magma explodes. Eruption motion SHALL be marked illustrative.

#### Scenario: Mismatched style
- **WHEN** a script shows a large explosion for runny, gas-poor magma with no sourced cause such as water
- **THEN** validation warns and names the mismatch

### Requirement: Sizes of eruptions are sourced
Column height, erupted volume and explosivity index SHALL come from the sheet, and volume comparisons SHALL be drawn to scale.

#### Scenario: Comparing two eruptions
- **WHEN** one eruption released ten times the volume of another
- **THEN** the comparison shapes differ in volume by ten times

### Requirement: Hazards are distinct
Lava, ash fall, fast hot flows and mudflows SHALL look and move differently and be named correctly.

#### Scenario: Fast hot flow
- **WHEN** the narration describes a pyroclastic flow
- **THEN** the scene shows a ground-hugging cloud, not lava
