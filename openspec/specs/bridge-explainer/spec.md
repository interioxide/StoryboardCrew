# bridge-explainer Specification

## Purpose

Explains how a suspension bridge carries its deck through hangers, cables, towers and anchorages.

## Requirements

### Requirement: Suspension bridge model
The model SHALL include foundations, towers, saddles, main cables, hangers, deck, stiffening truss or box, and anchorages, sized from the sheet's main span, side spans, sag and tower height.

#### Scenario: Longer main span
- **WHEN** the sheet's main span changes
- **THEN** cables, hangers and deck all change to match

### Requirement: Cable shape and tension are computed
The main cable's shape and tension SHALL be computed from its span, sag and deck load.

#### Scenario: Less sag
- **WHEN** the same bridge is shown with half the sag
- **THEN** the horizontal cable tension doubles

### Requirement: Load path
A scene SHALL be able to highlight the load travelling from a vehicle to the deck, hangers, main cable, towers and anchorages, in that order.

#### Scenario: Following a truck's weight
- **WHEN** the narration follows a truck's weight
- **THEN** each part lights in order, with towers shown as pushed and cables as pulled

### Requirement: Wind response is marked
Wind-driven twisting SHALL be marked illustrative unless its movement comes from sourced measurements.

#### Scenario: Famous collapse
- **WHEN** a scene shows a deck twisting in wind from sourced footage measurements
- **THEN** its amount and period match those sources
