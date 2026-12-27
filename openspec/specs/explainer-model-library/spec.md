# explainer-model-library Specification

## Purpose

Gives agents ready-made models and an up-to-date list of parts, so new videos reuse checked work instead of starting from nothing.

## Requirements

### Requirement: Ready-made models
The system SHALL provide named ready-made models that a video can use with its own fact sheet and adjust by changing options, adding parts or removing optional ones.

#### Scenario: Reused with different sizes
- **WHEN** two videos use the same ready-made model with different sheets
- **THEN** each shows its own sizes and values

#### Scenario: Adjustment breaks the model
- **WHEN** a video removes a part that others depend on
- **THEN** validation fails and names the dependent parts

### Requirement: Generated parts catalogue
A command SHALL generate a catalogue of every part kind, connection, drive and ready-made model, with its sizes, connection points and rules. Tests SHALL fail when the catalogue is out of date.

#### Scenario: New part added
- **WHEN** a part kind is added without regenerating the catalogue
- **THEN** the test suite fails and names the command to run

### Requirement: Catalogue examples work
Every example in the catalogue SHALL validate and render.

#### Scenario: Example check
- **WHEN** the test suite runs
- **THEN** every catalogue example passes model validation

### Requirement: Model preview
A command SHALL render a model alone from several angles, with its part names, before any script scene exists.

#### Scenario: Previewing a draft
- **WHEN** an agent previews a model file
- **THEN** it gets a contact sheet of views and a list of any validation errors
