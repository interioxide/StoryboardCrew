# living-world-look Specification

## Purpose

A living world looks like a real, sunny place and sounds like what is happening in it, while its story, camera and timing stay as planned.

## Requirements

### Requirement: Finished by default, draft on request
A living world SHALL be drawn in the realistic look unless its script asks for a draft. A draft SHALL use plain shapes, carry the BLOCKOUT label and fail QA. A finished world SHALL carry no such label or failure.

#### Scenario: Finished world
- **WHEN** a script with a `world` and no `draft` is rendered
- **THEN** it is drawn in the realistic look and QA makes no blockout complaint

#### Scenario: Draft
- **WHEN** the world has `draft: true`
- **THEN** the plain shapes and the label are drawn and QA fails with the reason

#### Scenario: Same story in both
- **WHEN** the same world is planned as a draft and as finished
- **THEN** every event, camera position and word falls on the same frame

### Requirement: Bright, real daylight
At midday without rain a finished world SHALL show a high sun, clear shadows, strong greens and blues, distant hills and detail close to the camera. `daylight` and `rain` SHALL change the sky, light, water and surfaces together.

#### Scenario: Rain
- **WHEN** rain begins
- **THEN** the sky greys, shadows soften and exposed surfaces darken as if wet, and all of it returns when the rain ends

### Requirement: Every kind of thing is realistic
Every kind of thing in the schema SHALL have a realistic drawing in each state it can reach: whole, half built, sagging, cracked, broken and sliced. It SHALL keep the size and position the plan gives it.

#### Scenario: Broken log
- **WHEN** a log collapses
- **THEN** its pieces show bark outside and pale, splintered wood where it broke

#### Scenario: New kind without a drawing
- **WHEN** a kind is added to the schema with no realistic drawing
- **THEN** a test fails and names it

### Requirement: Water follows the plan
The river's surface SHALL follow the planned level and speed, foam where it meets land and things, and be clear enough to show what stands in it. A pumped wall box SHALL be dry inside while the river stands outside it.

#### Scenario: Flood
- **WHEN** the water rises and speeds up
- **THEN** it covers the banks it reaches, turns browner and rougher, and no edge of the sheet is seen

### Requirement: The slice explains the ground
A slice SHALL show grass, layered soil and rock as solid cut faces, and the water's cut face, with nothing hollow.

#### Scenario: Footing on rock
- **WHEN** the slice opens at a footing
- **THEN** the viewer can tell soil from rock and see which one the footing stands on

### Requirement: Holes have depth
A dug or scoured place SHALL be lower than the ground around it, with uneven soil sides. Digging by a person SHALL leave a small pile of soil beside it.

#### Scenario: Hand-dug hole
- **WHEN** a person has dug
- **THEN** the hole's sides are visible in shade and the soil pile stays until something removes it

### Requirement: The picture is steady in motion
Nothing SHALL flicker, pop in or slide against the ground while the camera moves, and a frame SHALL be the same in whatever order frames are drawn.

#### Scenario: Frames out of order
- **WHEN** a frame is drawn first and again after a later one
- **THEN** both pictures are the same

### Requirement: Actions make their own sound
Every contact, arrival and failure SHALL play a sound that fits its material, on the frame it happens, for its whole length. Repeated hits SHALL NOT sound identical.

#### Scenario: Hammering
- **WHEN** a person hammers four times
- **THEN** four hits play, each on contact, with small differences

#### Scenario: Log breaks
- **WHEN** the log snaps and falls in the river
- **THEN** a wood crack is heard and then a splash

### Requirement: The place has a quiet background
The river, rain and running engines SHALL be heard as loops while present in the scene, fading with their amount and distance. The voice SHALL stay clear at all times.

#### Scenario: Voice over a flood
- **WHEN** the narrator speaks during the flood
- **THEN** the loops drop to the level the style bible sets under the voice

### Requirement: Render time stays bounded
A finished world with the standard finish SHALL take at most twice as long per frame as the same world as a draft, measured on the same machine and frames. The cinematic finish has its own limit.

#### Scenario: Over the limit
- **WHEN** the bridge video exceeds the limit
- **THEN** distant scenery is simplified before anything near the camera
