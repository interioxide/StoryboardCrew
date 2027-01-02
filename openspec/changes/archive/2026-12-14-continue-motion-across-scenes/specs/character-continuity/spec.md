# Spec Delta

## ADDED Requirements

### Requirement: Clothes and held items carry over
A character with `continues: true` SHALL keep the build, colours, hair, clothes and held items they had in the previous scene, in the same place or a new one. Anything the scene sets SHALL replace only that part.

#### Scenario: Nothing set
- **WHEN** a character in a red coat carrying a book continues without setting any clothes
- **THEN** they wear the red coat and hold the book

#### Scenario: One part changes
- **WHEN** the scene sets only a hat for them
- **THEN** they wear the hat with the rest of their clothes

#### Scenario: Putting an item down
- **WHEN** the scene sets their held item to `none` under `appearance`
- **THEN** their hands are empty

#### Scenario: A document held for a close-up
- **WHEN** a document was put in their hand only for a zoom-to-read shot
- **THEN** it does not carry over

#### Scenario: Existing checks still apply
- **WHEN** a carried item doesn't belong in the next scene's era
- **THEN** validation fails as if the scene had set it
