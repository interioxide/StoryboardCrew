# engineering-labels-and-dimensions Specification

## Purpose

Names and measures parts clearly in portrait and landscape, with text fixed to the moving machine.

## Requirements

### Requirement: Labels fixed to named parts
A machine label SHALL name a part and show either a name or a sheet value, with start and optional end timing by word or scene fraction. Its pointer SHALL follow the part as it moves.

#### Scenario: Label on a moving piston
- **WHEN** a label points to the piston while the engine runs
- **THEN** the pointer stays on the piston and the text stays steady enough to read

### Requirement: Dimensions measure real geometry
Linear, diameter and angle dimensions SHALL be drawn between named points on the machine, and the value shown SHALL match the drawn geometry after display scale is removed.

#### Scenario: Bore dimension
- **WHEN** a scene shows the bore dimension
- **THEN** its lines touch opposite cylinder walls and its value equals the sheet's bore

### Requirement: Limited labels at once
At most 4 labels and dimensions together SHALL be visible at once in 9:16, and at most 8 in 16:9.

#### Scenario: Too many in a Short
- **WHEN** 5 labels would be visible at the same time in 9:16
- **THEN** validation fails and names the scene and the overlapping labels

### Requirement: Enough time to read
Each label SHALL stay visible long enough to read at the channel's configured reading speed.

#### Scenario: Label shown too briefly
- **WHEN** a label's timing is shorter than its reading time
- **THEN** validation warns and gives the needed duration

### Requirement: No overlaps in either format
Labels, dimensions, the legend, the scale note, the slowed-motion note and the typical-timing note SHALL NOT overlap each other, the caption area or the channel's safe zones.

#### Scenario: Clustered parts in portrait
- **WHEN** 4 labels point to closely spaced parts in 9:16
- **THEN** all text boxes are separate, inside the safe area and above the captions

### Requirement: Spotlight the spoken part
A label SHALL support an optional spotlight that gently dims the other parts and strengthens the part's outline, within the channel's glow settings.

#### Scenario: Naming the camshaft
- **WHEN** a camshaft label with spotlight lands on its spoken word
- **THEN** the camshaft stands out and the other parts dim but remain visible

### Requirement: Shown in every overlay mode
Machine labels, dimensions, legends and notes SHALL be drawn in both `captions-only` and `full` overlay modes.

#### Scenario: Default captions-only video
- **WHEN** an engineering video uses the default overlay mode
- **THEN** its machine labels still appear
