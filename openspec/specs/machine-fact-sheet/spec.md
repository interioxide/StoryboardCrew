# machine-fact-sheet Specification

## Purpose

Keeps every engineering value traceable to a source or a formula, shown in consistent units and at a declared scale.

## Requirements

### Requirement: One fact sheet per engineering video
A video with a `machine` scene SHALL have one machine fact sheet listing the machine's parts, dimensions, materials and operating values. Every value SHALL have a metric unit and a basis of `sourced`, `derived`, `typical` or `illustrative`.

#### Scenario: Missing sheet blocks the video
- **WHEN** a script uses a `machine` scene and its video folder has no fact sheet
- **THEN** validation fails and names the missing file

#### Scenario: Required engine value is absent
- **WHEN** the sheet for a four-stroke engine has no connecting-rod length
- **THEN** validation fails and names the missing value

### Requirement: Sourced values link to a source
A `sourced` value SHALL include a full page URL that also appears in the video's research. A bare homepage SHALL NOT count.

#### Scenario: Value without a usable source
- **WHEN** a `sourced` bore has no URL, a homepage-only URL, or a URL missing from the research
- **THEN** validation fails and names the value and the problem

### Requirement: Typical values stand in only where nothing is published
For connecting-rod length, valve opening and closing angles and spark angle, a sheet MAY use a `typical` value when no source publishes it for the real machine. A `typical` value SHALL include a source URL for the general figure and a note saying it is not specific to this machine. It SHALL drive motion and geometry but SHALL NOT be shown as a number, and a scene whose motion uses a typical timing value SHALL show a "typical timing" note. Bore and stroke SHALL be `sourced`.

#### Scenario: Unpublished valve timing
- **WHEN** a sheet gives the intake opening angle as `typical` with a source and a note
- **THEN** the engine moves by that angle and the scene shows a "typical timing" note

#### Scenario: Label asks for a typical value
- **WHEN** a label asks to show a `typical` value
- **THEN** validation fails and names the label and value

#### Scenario: Typical bore
- **WHEN** a sheet gives the bore a `typical` basis
- **THEN** validation fails and says the bore needs a published source

### Requirement: Derived values are computed
A `derived` value SHALL name a supported formula, and the system SHALL compute it from other sheet values.

#### Scenario: Displacement is computed
- **WHEN** a sheet has a sourced bore and stroke and a derived displacement
- **THEN** the shown displacement equals the cylinder volume computed from that bore and stroke

#### Scenario: Published value disagrees with the formula
- **WHEN** a sheet also holds a sourced displacement that differs from the computed one by more than 1%
- **THEN** validation fails and reports both values

### Requirement: Illustrative values never appear as facts
A value with an `illustrative` basis MAY shape geometry but SHALL NOT be shown as a number on screen.

#### Scenario: Label points to an illustrative value
- **WHEN** a label asks to show an `illustrative` value
- **THEN** validation fails and names the label and value

### Requirement: Numbers on machine overlays come from the sheet
Every number with a unit in a machine label, dimension, legend or arrow SHALL reference a sheet value. Typed text containing a number with a unit SHALL be rejected.

#### Scenario: Hand-typed measurement
- **WHEN** a machine label has the text `"Bore 70 mm"` instead of a sheet reference
- **THEN** validation fails and says to reference the sheet value

### Requirement: Metric values with optional imperial
Values SHALL be shown in metric. A channel MAY turn on imperial values, which SHALL be converted from the metric value and rounded to no more significant figures than the source gives.

#### Scenario: Channel with imperial values on
- **WHEN** a channel with imperial values on shows a dimension stored in millimetres
- **THEN** the label shows millimetres first and the converted inches second

#### Scenario: Channel without the setting
- **WHEN** a channel does not set imperial values
- **THEN** labels show metric only

### Requirement: Declared display scale
A machine or model SHALL be drawn from its real dimensions multiplied by one display scale, which MAY enlarge or reduce it. Grid labels, dimensions and values SHALL all state real sizes. A scene MAY exaggerate one named quantity, such as height or sway, only by a declared factor shown on screen.

#### Scenario: Enlarged machine
- **WHEN** a machine has a display scale of 6
- **THEN** all parts are drawn 6 times larger, dimensions still state real sizes, and the scene shows a scale note

#### Scenario: Life-size machine
- **WHEN** a machine has a display scale of 1
- **THEN** no scale note is shown and an adult character beside it appears at true relative size

#### Scenario: Reduced structure
- **WHEN** a structure 1,000 m long is drawn at 1:500
- **THEN** the scene shows that scale and its dimensions still read in real metres

#### Scenario: Exaggerated height
- **WHEN** a scene stretches heights 3 times
- **THEN** the scene states the exaggeration and height labels still show real values

### Requirement: Models decide their required values
For a video with a model, the sheet SHALL hold every value the model references. Validation SHALL name each missing value and the part that needs it.

#### Scenario: Missing size
- **WHEN** a part references a value the sheet does not have
- **THEN** validation fails and names the value and the part

### Requirement: Typical values in models
A model size or operating value MAY be `typical` when nothing is published for the real subject, with a source and a note. The scene SHALL show a typical-values note. Values that a ready-made model marks as defining SHALL be `sourced`.

#### Scenario: Typical wall thickness
- **WHEN** a housing thickness is `typical` with a source and note
- **THEN** the model uses it, the scene shows the note, and no label may show the number

#### Scenario: Defining value is typical
- **WHEN** a ready-made model's defining value has a `typical` basis
- **THEN** validation fails and says it needs a published source

### Requirement: Units for all four fields
The sheet SHALL accept lengths from nanometres to kilometres and units for time, mass, speed, force, pressure, power, energy, temperature, voltage, current, resistance, charge and frequency. Mixed units SHALL be converted before any calculation.

#### Scenario: Mixed length units
- **WHEN** a model combines a value in metres with one in millimetres
- **THEN** the parts are drawn in correct proportion

#### Scenario: Wrong kind of unit
- **WHEN** a part length references a value in volts
- **THEN** validation fails and names the expected kind of unit
