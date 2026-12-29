# Spec Delta

## MODIFIED Requirements

### Requirement: Engineering scenes keep their default
In the illustrated look, the system SHALL give a scene with a `machine` or `model` and no camera the same `dolly-in` default as before. In the realistic look, the system SHALL give such a scene a cinematic camera that suits its subject and its place in the story, keeps the subject and its labels in frame, and varies between neighbouring scenes. A full realistic view whose script sets no shots SHALL get its shots chosen the same way.

#### Scenario: Volcano view
- **WHEN** a scene in an illustrated video shows the volcano view and names no camera
- **THEN** the view keeps its own camera flight

#### Scenario: Realistic model without a camera
- **WHEN** a realistic video has a labelled model scene without a camera
- **THEN** the chosen move is listed by validation with its reason, and every label stays readable and in frame

#### Scenario: Realistic view without shots
- **WHEN** a realistic video uses a full realistic view and sets no shots
- **THEN** the view gets shots that show the places its events happen in
