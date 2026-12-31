# world-worker Specification

## Purpose

People in a living world are fully 3D workers who walk, carry and do hands-on jobs believably, giving scale and showing how a thing is built without acting as a presenter.

## Requirements

### Requirement: One 3D worker figure
Every person in a world SHALL be drawn as a rounded 3D adult that looks right from every side, wearing work clothes and a hard hat. Without colours in the script, people SHALL use the style bible's colours.

#### Scenario: Seen from any side
- **WHEN** the camera circles a standing worker
- **THEN** no view shows a flat body part, an open gap at a joint, or a limb through the body

#### Scenario: Own colours
- **WHEN** a person sets a clothes colour
- **THEN** that person wears it and the others keep the default

### Requirement: Workers are not presenters
A worker SHALL NOT speak, move their mouth or turn to address the camera.

#### Scenario: Narration while a worker is in view
- **WHEN** the narrator speaks and a worker is on screen
- **THEN** the worker's mouth stays still and they look at their work or the way they walk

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
