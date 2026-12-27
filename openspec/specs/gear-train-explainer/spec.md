# gear-train-explainer Specification

## Purpose

Shows how gears, gearboxes and differentials change speed and turning force, with exact ratios and teeth that truly mesh.

## Requirements

### Requirement: Teeth mesh correctly
Spur, helical, ring and bevel gears SHALL be drawn from their tooth count and tooth size, placed at the correct centre distance, and turn without teeth passing through each other.

#### Scenario: Full turn of a pair
- **WHEN** a meshing pair is checked through one full turn of the larger gear
- **THEN** teeth stay in contact without overlapping beyond the drawing tolerance

#### Scenario: Mismatched teeth
- **WHEN** two meshing gears have different tooth sizes
- **THEN** validation fails and names both gears

### Requirement: Speeds and turning force follow tooth counts
Speed, direction and ideal torque of every gear SHALL be computed from tooth counts, including planetary sets.

#### Scenario: Simple reduction
- **WHEN** a 20-tooth gear drives a 40-tooth gear
- **THEN** the larger turns the other way at half the speed with twice the ideal torque

#### Scenario: Planetary set
- **WHEN** a planetary set's ring is held and its sun is driven
- **THEN** the carrier turns at the speed given by the planetary gear formula

### Requirement: Gear selection
A gearbox model SHALL show selecting each gear on a spoken word: the clutch opens, the collar slides and only the selected pair carries load. The highlighted path SHALL be the real load path.

#### Scenario: First to second
- **WHEN** the narration shifts from first to second gear
- **THEN** the collar moves, the output speed changes to the second-gear ratio and the highlighted path changes

#### Scenario: Two gears selected
- **WHEN** a script selects two ratios at once on one shaft
- **THEN** validation fails and names both

### Requirement: Differential shares the turn
In an open differential, the two wheel speeds SHALL always average to the carrier speed.

#### Scenario: Car turning a corner
- **WHEN** the inner wheel slows by an amount
- **THEN** the outer wheel speeds up by the same amount and the small gears turn between them

#### Scenario: Straight road
- **WHEN** both wheels turn equally
- **THEN** the small gears do not spin on their own shafts
