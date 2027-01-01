# Spec Delta

## MODIFIED Requirements

### Requirement: One 3D worker figure
Every person in a world SHALL be drawn as a rounded 3D person that looks right from every side. In a video that records 3D characters, they SHALL be the same 3D people as in other videos. Without clothes in the script, people SHALL wear work clothes and a hard hat in the style bible's colours, or plain period work clothes when the story is set before hard hats.

#### Scenario: Seen from any side
- **WHEN** the camera circles a standing worker
- **THEN** no view shows a flat body part, an open gap at a joint, or a limb through the body

#### Scenario: Own colours
- **WHEN** a person sets a clothes colour
- **THEN** that person wears it and the others keep the default

#### Scenario: Video without a character style
- **WHEN** a one-take video made before 3D characters is rendered again
- **THEN** its workers look and move exactly as before

### Requirement: Workers are not presenters
A worker SHALL NOT speak, move their mouth to the narration or turn to address the camera. A worker MAY show an expression as a reaction to what happens in the world.

#### Scenario: Narration while a worker is in view
- **WHEN** the narrator speaks and a worker is on screen
- **THEN** the worker's mouth does not follow the narration, and they look at their work, at what they react to, or the way they walk

## ADDED Requirements

### Requirement: Workers differ from each other
A script SHALL be able to set a worker's gender, age, build, face, hair and full outfit, from the same choices as other 3D people. Workers without settings SHALL differ in face and build.

#### Scenario: Mixed crew
- **WHEN** a script adds three workers and sets only their heights
- **THEN** they have different faces, the crew includes women and men, and each keeps their look all video

#### Scenario: A story of another time
- **WHEN** a world sets `year`, or its topic names one, before hard hats or safety vests were made
- **THEN** nobody without clothes in the script wears anything that did not exist yet

#### Scenario: Another trade
- **WHEN** a script dresses a person as a farmer, a doctor or a soldier
- **THEN** they wear that outfit and can still walk, carry and do every job

### Requirement: Workers react
An event SHALL be able to make a person react with an expression and a matching body movement, facing the thing they react to, then return to what they were doing.

#### Scenario: Bridge breaks
- **WHEN** a deck collapses and a worker is told to react to it with shock
- **THEN** the worker turns to it, recoils with a shocked face, and settles without a jump

#### Scenario: Reaction while working
- **WHEN** a reaction starts during a job
- **THEN** the job pauses smoothly, and no tool is dropped or left in the air
