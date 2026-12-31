# color-grading Specification

## Purpose

Gives every 3D picture in a video one film-style treatment of contrast and colour that suits its light.

## Requirements

### Requirement: One grade for each mood
With the cinematic finish, every lighting mood SHALL have its own grade that sets contrast, colour strength, and the tint of dark, middle and bright areas separately. The values SHALL come from the channel's style bible.

#### Scenario: Golden hour
- **WHEN** a scene uses golden light
- **THEN** its bright areas turn warm while its shade stays cooler, and black and white stay neutral

#### Scenario: Channel changes a grade
- **WHEN** a channel sets its own values for a mood
- **THEN** its cinematic videos use them, and an invalid value fails channel validation by name

### Requirement: The grade replaces the flat tint
The grade SHALL replace the full-picture colour overlay and any separate film grade in the pictures it covers, so none is graded twice.

#### Scenario: Night scene
- **WHEN** a night scene renders with the cinematic finish
- **THEN** lamps and lit faces stay bright instead of being darkened by a blue layer

### Requirement: The same treatment throughout a video
Ordinary scenes, living worlds and full realistic views with the same light SHALL have matching contrast and colour. When light changes, the grade SHALL change smoothly with it.

#### Scenario: Scene beside a full view
- **WHEN** a daytime scene is followed by a daytime volcano view
- **THEN** both look like parts of the same film

#### Scenario: Day turns to sunset
- **WHEN** a scene or living world moves from day to sunset
- **THEN** the grade moves with it, without a jump

### Requirement: Colours that carry meaning stay true
The grade SHALL keep skin natural, SHALL keep flags and uniforms recognisable, and SHALL NOT change captions, labels, maps or infographics.

#### Scenario: Flag at sunset
- **WHEN** a national flag is shown at sunset
- **THEN** each of its colours is still recognised as the right one
