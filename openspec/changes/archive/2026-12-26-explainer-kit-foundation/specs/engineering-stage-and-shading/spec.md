# Spec Delta

## ADDED Requirements

### Requirement: Stage fits the subject
The engineering stage's grid spacing, floor, shadows and camera distance SHALL adapt to the subject's real size, with a grid square of a round real length that is stated on screen.

#### Scenario: Chip and bridge
- **WHEN** one scene shows a chip and another shows a bridge
- **THEN** each fills the same share of the frame, has crisp shadows and states its own grid size

### Requirement: Detail stays within budget
Models SHALL stay within the engineering render budget. Repeated parts SHALL be drawn efficiently, and validation SHALL warn when a model is expected to exceed the budget and name its heaviest parts.

#### Scenario: Hundreds of repeated parts
- **WHEN** the benchmark renders a model with 500 repeated parts, a cut and labels
- **THEN** its average time per frame is at most 2 times the baseline
