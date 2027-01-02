# structural-load-explainer Specification

## Purpose

Shows how weight and other loads travel through a structure into the ground, using computed forces.

## Requirements

### Requirement: Structures balance
Support forces and member forces SHALL be computed from the loads, and the total support force SHALL balance the total load.

#### Scenario: Load at mid-span
- **WHEN** a load sits at the middle of a simply supported beam
- **THEN** each support carries half of it

#### Scenario: Unstable frame
- **WHEN** a structure is missing a support or brace it needs to stand
- **THEN** validation fails and says it is unstable

### Requirement: Pull and push are told apart
Members being pulled and pushed SHALL be shown in two different colours and with arrows in opposite directions, with a legend.

#### Scenario: Moving truck
- **WHEN** a truck crosses a truss on spoken words
- **THEN** member colours and arrows update with its position

### Requirement: Bending is exaggerated openly
Bending and sway MAY be exaggerated for visibility. The factor SHALL be shown on screen, and any shown distance SHALL be the real one.

#### Scenario: Deck sag
- **WHEN** a 0.2 m sag is drawn 20 times larger
- **THEN** the scene states 20 times and the label reads 0.2 m

### Requirement: Construction order
A structure SHALL support a build-up sequence timed to spoken words, in which no part appears before what holds it up, except for declared temporary supports.

#### Scenario: Roof before walls
- **WHEN** a sequence places a roof before its walls
- **THEN** validation fails and names both

### Requirement: Explains, does not certify
Structural results SHALL carry a note that they are simplified for explanation, and scripts SHALL NOT present them as a safety judgement on a real structure.

#### Scenario: Claim about a real building
- **WHEN** narration says the shown model proves a named building is unsafe
- **THEN** the script audit returns FIX
