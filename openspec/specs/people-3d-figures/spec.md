# people-3d-figures Specification

## Purpose

Defines how 3D people look, so that viewers see believable, distinct and recognizable people at phone size.

## Requirements

### Requirement: Solid, believable people
3D people SHALL have real human proportions with modelled hands, ears, eyes, teeth and feet. They SHALL be lit, shaded and shadowed by the scene like any other object, and look right from every side.

#### Scenario: Camera circles a person
- **WHEN** the camera goes all the way round a standing person
- **THEN** no view shows a flat part, a gap at a joint, or skin showing through clothes

#### Scenario: Close-up
- **WHEN** a face fills the frame
- **THEN** skin has fine variation, eyes are moist with a clear iris, and hair shows strands instead of one smooth cap

### Requirement: Gender
Every named 3D person SHALL have a gender, female or male, which shapes the body and face. Clothes, hair and actions SHALL stay free to choose for either.

#### Scenario: Same clothes, different gender
- **WHEN** a woman and a man wear the same uniform
- **THEN** both can be told apart by body and face, and the uniform fits each

#### Scenario: Gender missing
- **WHEN** a named person in a 3D video has no gender
- **THEN** validation fails and names the person

### Requirement: Age and build
3D people SHALL support child, young, middle-aged and elderly ages and every body build a script can name. Age SHALL change face, skin, posture and proportions, not only size.

#### Scenario: Child beside an adult
- **WHEN** a child stands beside an adult
- **THEN** the child has a child's proportions and face, not those of a small adult

#### Scenario: One person at two ages
- **WHEN** a story shows the same person young and old
- **THEN** face shape and features stay recognizable while skin, hair and posture age

### Requirement: Varied faces
A script SHALL be able to set face shape, skin tone, eyes, brows, nose, lips, jaw and age lines. People without settings SHALL get varied natural faces that suit the story's place.

#### Scenario: Different face shapes
- **WHEN** people with each supported face shape stand side by side
- **THEN** each outline can be told apart from the front and the side

#### Scenario: Unnamed people
- **WHEN** a scene has several people without face settings
- **THEN** no two share the same face, and every render gives each the same face again

### Requirement: Hair and facial hair
3D people SHALL support every hairstyle and facial hair style that 2D people have, with colour and length. Hair SHALL sit on the head, move softly with it and fit under headwear.

#### Scenario: Hair under a hat
- **WHEN** a person with long or thick hair wears a hat, helmet, hood or veil
- **THEN** no hair pokes through it, and the hair that would show below it does

### Requirement: Real people are recognizable
A real person SHALL be matched to their reference photo by face shape, skin tone, hair, facial hair, eyewear, age and clothing. The result SHALL be treated as a portrayal, never as an exact likeness.

#### Scenario: Photo available
- **WHEN** a verified reference photo exists
- **THEN** the character sheet lists the features taken from it, and review compares the 3D person with the photo

#### Scenario: Looks unknown
- **WHEN** no reliable picture of a real person exists
- **THEN** the person is dressed for their time and role, and no feature is presented as known

### Requirement: People can be told apart at phone size
Each main person SHALL have an outline, hair or headwear, and clothing colours that identify them at phone size. Validation SHALL warn about people who are too plain or too alike.

#### Scenario: Plain person
- **WHEN** a main person lacks hair or headwear, upper or lower clothing, footwear, or any detail that shows who they are
- **THEN** validation warns and names what is missing

#### Scenario: Two people look alike
- **WHEN** two main people in a scene share gender, age, hair, headwear and main clothing colours
- **THEN** validation warns and names both, unless they are marked as wearing the same uniform

#### Scenario: Same person in a later scene
- **WHEN** a person returns in a later scene
- **THEN** face, body and hair are the same, and clothes change only when the script says so

### Requirement: Always dressed
3D people SHALL never appear undressed. A missing garment SHALL be replaced with a plain one that suits the period, and traditional dress that leaves skin bare SHALL cover the hips.

#### Scenario: Garment left out
- **WHEN** a script gives a person no lower clothing
- **THEN** a plain garment for the story's period is drawn

### Requirement: Matching 3D crowds
In a 3D video, crowds SHALL be simpler versions of the same 3D people with matching clothes and a natural mix of genders, ages and builds. A script SHALL be able to ask for a crowd of only women or only men.

#### Scenario: Crowd behind a main person
- **WHEN** a main person stands in front of a crowd
- **THEN** both share the same style, light and period, and no flat 2D figures are visible

#### Scenario: Largest crowd
- **WHEN** a scene has the largest crowd a script allows
- **THEN** it renders without failing, and neighbours do not look or move alike

### Requirement: Limits for 3D people
A scene with 3D people SHALL take at most twice the time per frame of the same scene with 2D people. Every frame SHALL be the same whenever and in whatever order it is drawn, with no network access.

#### Scenario: Benchmark
- **WHEN** the benchmark renders the same scenes with both character styles
- **THEN** it fails if any 3D scene takes more than twice as long per frame

#### Scenario: Model missing
- **WHEN** the prepared human model is missing or damaged
- **THEN** the check before rendering fails with how to restore it, instead of drawing 2D or empty people

### Requirement: Openly licensed human model
Every outside file used for 3D people SHALL be CC0 and listed in the license ledger with its source.

#### Scenario: Unlisted file
- **WHEN** a file for 3D people has no ledger entry, or its license is not CC0
- **THEN** preparing the model fails and names the file
