# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
