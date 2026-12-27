# earthquake-explainer Specification

## Purpose

Explains why plates move, how faults break and how the shaking spreads.

## Requirements

### Requirement: Plate boundary types
The kit SHALL provide plates that move apart, collide and sink under one another, with speed and direction from the sheet. Plates sliding past each other SHALL be shown with the strike-slip fault block, without a plate speed.

#### Scenario: Sinking plate
- **WHEN** an ocean plate meets a continental plate
- **THEN** the ocean plate goes under and a trench forms where they meet

### Requirement: Fault types
Normal, reverse and strike-slip faults SHALL move in their correct directions for the force applied.

#### Scenario: Pulled apart
- **WHEN** a block is pulled apart
- **THEN** a normal fault forms and the rock above the fault moves down

### Requirement: Strain builds and releases
A fault SHALL be able to stay locked while the ground bends, then slip suddenly and straighten. The slip SHALL match the sourced amount.

#### Scenario: Break on a word
- **WHEN** the narration says the fault breaks
- **THEN** the ground snaps by the sourced slip at that word

### Requirement: Waves arrive in the right order
P and S wavefronts SHALL spread from the focus at sheet speeds, and their arrival times SHALL be computed for each place shown.

#### Scenario: Two arrivals
- **WHEN** a station is 100 km from the focus
- **THEN** the P wave arrives first and the shown gap equals the one computed from both speeds

### Requirement: Magnitude and intensity are kept apart
The script audit SHALL reject narration or labels that mix up an earthquake's single magnitude with the shaking intensity at a place. Energy comparisons SHALL be computed.

#### Scenario: One step of magnitude
- **WHEN** magnitude 7 is compared with magnitude 6
- **THEN** the shown energy ratio is about 32 times

#### Scenario: Mixed-up words
- **WHEN** a label gives a town its own magnitude
- **THEN** the script audit returns FIX

### Requirement: No prediction claims
Scripts SHALL NOT say when an earthquake will happen. Chances SHALL be sourced, with their time window.

#### Scenario: Overdue claim
- **WHEN** narration says a fault will break next year
- **THEN** the script audit returns FIX
