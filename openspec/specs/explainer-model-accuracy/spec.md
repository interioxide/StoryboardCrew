# explainer-model-accuracy Specification

## Purpose

Keeps explainers honest by computing what can be computed and telling viewers when a picture is only illustrative.

## Requirements

### Requirement: Every motion declares its basis
Each motion or process in a model SHALL be either computed by a supported rule or declared illustrative. An illustrative one SHALL include a research source for what it depicts.

#### Scenario: Motion without a basis
- **WHEN** a part moves by authored timing and is not declared illustrative
- **THEN** validation fails and names the part

#### Scenario: Illustrative motion without a source
- **WHEN** a motion is declared illustrative with no source URL that appears in the research
- **THEN** validation fails and names the motion

### Requirement: Computable motion may not be illustrative
Where a supported rule covers a connection, validation SHALL reject an illustrative motion that replaces it.

#### Scenario: Hand-timed driven part
- **WHEN** a part joined to a driven part by a supported connection is given authored motion
- **THEN** validation fails and names the rule that should be used

### Requirement: Viewers are told what is illustrative
A scene that shows illustrative motion SHALL display a short note in the channel's language while it is visible. Computed scenes SHALL NOT show it.

#### Scenario: Mixed scene
- **WHEN** a scene begins computed and an illustrative process starts on a spoken word
- **THEN** the note appears with that process

### Requirement: Shown numbers are never illustrative
A number on screen SHALL come from a sourced or derived sheet value, or from a calculation whose inputs are all sourced or derived.

#### Scenario: Result based on a typical value
- **WHEN** a label asks for a computed result that depends on a typical value
- **THEN** validation fails and names that value

### Requirement: Time scaling is stated
When a process is shown faster or slower than real time, the scene SHALL state the change. For computed processes the factor SHALL be calculated.

#### Scenario: Slow process sped up
- **WHEN** a computed process lasting one hour is shown in six seconds
- **THEN** the scene states that it is sped up 600 times

#### Scenario: Process over a range of years
- **WHEN** a sourced process takes thousands to millions of years
- **THEN** the scene shows that sourced span instead of a precise factor
