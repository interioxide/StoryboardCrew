# world-worker Specification

## Purpose

People in a living world are fully 3D workers who walk, carry and do hands-on jobs believably, giving scale and showing how a thing is built without acting as a presenter.

## Requirements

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

### Requirement: Feet stay planted
While a foot carries weight it SHALL stay in one place on the surface beneath it. A walk SHALL start and end standing with both feet down.

#### Scenario: Walking over a deck
- **WHEN** a worker walks from the bank onto a deck
- **THEN** each planted foot stays still and rests on the bank or the deck, neither sinking in nor floating

#### Scenario: Deck sags underneath
- **WHEN** a deck bends while a worker stands on it
- **THEN** both feet stay on its surface

### Requirement: Workers do jobs
A `work` event SHALL make a person face its spot and dig, hammer, point, look up or wipe their forehead for the length of the event, then return to standing. Digging SHALL use a shovel and hammering a hammer, with the hands on the handle throughout.

#### Scenario: Hammering
- **WHEN** a person hammers at a spot within reach
- **THEN** the hammer's head meets that spot on every blow, with a sound on that frame

#### Scenario: Job ends
- **WHEN** the event is over
- **THEN** the person stands at rest and the tool is gone, without a jump

#### Scenario: One job after another
- **WHEN** a second job starts before the first has finished
- **THEN** the person moves smoothly from one to the other

### Requirement: Workers carry things
A `cross` that names a thing to carry SHALL show the person picking it up, walking with it in both hands and setting it down at that thing's own place.

#### Scenario: Carrying a plank
- **WHEN** a worker crosses with a plank
- **THEN** the plank stays in both hands on the way
- **AND** rests at its place in the world afterwards

### Requirement: Impossible work is rejected
Validation SHALL fail, naming the event and the thing, when:
- a job is given to something that is not a person, or to a person who is walking at the time;
- a spot to dig or hammer is out of reach;
- a carried thing is too large, already in use, or set down out of reach of where the walk ends;
- a person is brought in by an arrival, or is broken or washed away.

#### Scenario: Hammering out of reach
- **WHEN** a person is told to hammer a spot six metres away
- **THEN** validation fails and gives the distance and the reach

#### Scenario: Person dropped in
- **WHEN** an event drops a person into the world
- **THEN** validation fails and says to use `standing` and `cross`

### Requirement: Unnatural speed is flagged
Validation SHALL warn when a person would have to walk faster than the style bible's top walking speed.

#### Scenario: Too far in too little time
- **WHEN** a person crosses 23 metres in 3.4 seconds
- **THEN** validation warns with the speed, the limit and the distance that would fit

### Requirement: Same frame, same worker
Any frame of a worker SHALL look the same whether it is drawn alone, twice or out of order.

#### Scenario: Out of order
- **WHEN** a frame in the middle of a walk is drawn before the frames leading to it
- **THEN** it matches the frame from a render in order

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
