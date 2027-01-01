# people-3d-acting Specification

## Purpose

Defines how 3D people move, act and react, so that a script can direct them with the same words as 2D people.

## Requirements

### Requirement: Every action works in 3D
Every action and gesture a script can give a 2D person SHALL have its own 3D performance that is recognizable without sound from the camera angle used.

#### Scenario: Coverage
- **WHEN** the coverage check runs over every action and gesture the script accepts
- **THEN** it fails and names any without a 3D performance

#### Scenario: Two people
- **WHEN** two people shake hands, hug, hand something over or strike
- **THEN** their hands and bodies meet for different builds and heights

### Requirement: Every expression works in 3D
Every expression a script can use SHALL change brows, eyelids, eyes, cheeks and mouth together, and be readable at phone size. Changes SHALL be eased, with natural blinks.

#### Scenario: Expression sheet
- **WHEN** all expressions are drawn side by side on a woman, a man, a child and an elder
- **THEN** each can be told apart, and none tears or folds the face

#### Scenario: Reaction in mid-scene
- **WHEN** a script sets a reaction on a word
- **THEN** the face and body begin to change on that word and settle without a jump

### Requirement: Reaction effects
Every effect 2D people have, such as tears, sweat, a flushed face and marks above the head, SHALL work on 3D people and follow the head. Effects SHALL face the camera, and SHALL NOT be hidden by headwear.

#### Scenario: Effect with a hat
- **WHEN** a person with a wide hat gets a question mark
- **THEN** the mark is fully visible above the hat

### Requirement: Grounded movement
A foot that carries weight SHALL stay in place on the ground, deck or step beneath it. Elbows, knees, necks and wrists SHALL stay within human limits.

#### Scenario: Walk and stop
- **WHEN** a person walks across a scene and stops
- **THEN** planted feet do not slide, and the person comes to rest with both feet down

#### Scenario: Seated, riding or lying
- **WHEN** a person sits, kneels, rides or lies down
- **THEN** the body rests on the seat, ground, mount or bed without floating or sinking in

### Requirement: Looking and turning
3D people SHALL turn smoothly to any direction a script can give. They SHALL look at their target with eyes first, then head, then body.

#### Scenario: Looking at another person
- **WHEN** a person is told to look at someone who is walking
- **THEN** eyes and head follow within human limits

### Requirement: Mouths do not speak the narration
3D people SHALL NOT move their mouths to the narration or act as its presenter. An expression MAY open the mouth.

#### Scenario: Narration over a close-up
- **WHEN** the narrator speaks over a person's close-up
- **THEN** the mouth follows only the person's expression

### Requirement: Unsupported directions are named
Validation SHALL name any 2D-only script field used on a 3D person and say what to use instead.

#### Scenario: Monkey character
- **WHEN** a 3D video gives a person a monkey's face
- **THEN** validation fails and says to use an animal or a 2D video

#### Scenario: Ink-line arms
- **WHEN** a 3D person has a curved ink-line arm style
- **THEN** validation warns that it has no effect
