# realistic-subject-workflow Specification

## Purpose

Defines how planning a realistic video finds main subjects that have no full realistic view, lets the owner decide what to do, and keeps each new view for later videos.

## Requirements

### Requirement: Realistic coverage is known
The model catalogue SHALL say which ready-made models have a full realistic view.

#### Scenario: Reading the catalogue
- **WHEN** a role reads the model catalogue
- **THEN** it can tell which models have a full realistic view and how to use it

### Requirement: Missing subjects are reported before the script
For a realistic video, planning SHALL list the main subjects and whether each has a full realistic view, before the script is written.

#### Scenario: Subject is missing
- **WHEN** a main subject has no full realistic view
- **THEN** the owner is asked whether to build it in full detail first or use the shared realistic look

#### Scenario: Every subject is covered
- **WHEN** every main subject has a full realistic view
- **THEN** planning goes on without a question

### Requirement: The owner approves a new view's look
A new realistic view SHALL be shown to the owner as stills beside approved realistic views before it is used in a video.

#### Scenario: First look
- **WHEN** the first stills of a new view are ready
- **THEN** the owner sees them beside the approved views, and work continues only after approval

### Requirement: New views are reusable
An approved view SHALL be added to the model library and catalogue without content that belongs to one video.

#### Scenario: Second video on the subject
- **WHEN** a later video covers the same subject
- **THEN** it uses the view with its own words and timing, without new drawing code

### Requirement: Realistic views come first
In a realistic video, a subject with a full realistic view SHALL be shown with it. Validation SHALL warn when a scene shows that subject another way, and the scene review SHALL mark cartoon stand-ins for a fix.

#### Scenario: Stand-in used
- **WHEN** a realistic video shows a model with a full realistic view on the plain stage
- **THEN** validation warns, names the scene and names the view to use
