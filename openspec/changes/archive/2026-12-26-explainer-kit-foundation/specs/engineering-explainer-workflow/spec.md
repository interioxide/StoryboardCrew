# Spec Delta

## MODIFIED Requirements

### Requirement: Owner approval gates
Each kit SHALL have one lead topic. The kit's other topics SHALL NOT be built until the owner has approved the lead topic's stills and a motion test. Each other topic SHALL then be shown to the owner as one contact sheet. Each approval SHALL be recorded in the change.

#### Scenario: Stills rejected
- **WHEN** the owner asks for changes to the lead topic's stills
- **THEN** the stills are corrected and shown again before its motion test or any other topic is started

#### Scenario: Later topic in an approved kit
- **WHEN** the lead topic is approved and another topic is finished
- **THEN** the owner sees one contact sheet for it

## ADDED Requirements

### Requirement: Agents build models from the catalogue
For a subject the kits can show, the scene director SHALL use or adjust a ready-made model, or assemble one from catalogue parts. When the catalogue cannot show the subject, the agents SHALL tell the owner what is missing before storyboarding.

#### Scenario: Subject is covered
- **WHEN** a ready-made model exists for the subject
- **THEN** the video uses it with a new fact sheet and no new code

#### Scenario: Subject is not covered
- **WHEN** the subject needs a part kind the catalogue lacks
- **THEN** the owner is told which part is missing and can choose an ordinary video instead

### Requirement: Model accuracy audit
The visual auditor SHALL check a model's arrangement, proportions, connections, illustrative notes and labels against reference drawings, and SHALL state which details it could not verify.

#### Scenario: No drawing found
- **WHEN** no reference shows where a part sits
- **THEN** the audit lists that detail as not verified instead of passing it
