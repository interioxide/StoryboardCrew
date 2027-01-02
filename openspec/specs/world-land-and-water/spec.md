# world-land-and-water Specification

## Purpose

A living world can take place on any outdoor land and water that the script describes, so a new topic needs no new code for its place.

## Requirements

### Requirement: Places are described in the script
A world SHALL accept a place described by its landforms, ground layers, water bodies, surfaces and surroundings, in any combination. A river place SHALL keep working as before.

#### Scenario: Coast
- **WHEN** a script describes a deep sea floor, a slope up to a shelf, a beach and flat land behind it
- **THEN** that coast is drawn with no change to the code

#### Scenario: Dry place
- **WHEN** a place has no water body
- **THEN** it validates and no water is drawn or heard

#### Scenario: Existing river video
- **WHEN** a river world made before this change is rendered
- **THEN** its frames are the same as before

### Requirement: Landforms combine into one ground
Plains, slopes, channels, basins, hills, ridges, cliffs and shelves SHALL add up to one continuous ground with no gaps or seams, and holes SHALL be dug into it as in a river world.

#### Scenario: Hill beside a basin
- **WHEN** a hill and a basin overlap
- **THEN** the ground passes smoothly from one to the other

### Requirement: A slice shows the described layers
A slice SHALL show the place's own layers in order, each in its own material and thickness, following the ground above, and the cut face of every water body it crosses.

#### Scenario: Three layers
- **WHEN** a place has sand over clay over rock and is sliced
- **THEN** the three are told apart in that order

### Requirement: Each water body is its own
Each water body SHALL have its own level, flow and roughness. A `water` event SHALL change only the body it names, and SHALL name one when there are several.

#### Scenario: Lake above a sea
- **WHEN** the lake's level drops
- **THEN** the sea stays as it was

#### Scenario: Unnamed body
- **WHEN** a place has two bodies and a `water` event names none
- **THEN** validation fails and lists both

### Requirement: Places look different from each other
Surfaces and surroundings SHALL set the ground's material and what fills the distance, and no described place SHALL show an edge of the world, a hole in the ground or a floating object.

#### Scenario: Snowy mountain and sandy coast
- **WHEN** both are drawn from their descriptions
- **THEN** ground, water, plants and horizon differ, and the owner can name each place from a still

### Requirement: Waves travel and grow
A `wave` SHALL cross the body it names from one spot to another as one moving rise of the surface. It SHALL slow down and stand taller as the water gets shallower, run up onto land it can reach, and drain away unless a later event keeps the water high.

#### Scenario: Deep sea to beach
- **WHEN** a wave goes from deep water to a beach
- **THEN** it is low and fast at first and tall and slow near the shore

#### Scenario: Sea draws back
- **WHEN** a wave is marked as led by its trough
- **THEN** the water leaves the beach before the crest arrives

### Requirement: Ground can move
`lift` SHALL raise or lower an area of ground, smoothly or along a break line, and the change SHALL last. `shake` SHALL shake the ground, what stands on it and the picture for its length, and then leave everything in place.

#### Scenario: Sea floor jumps up
- **WHEN** one side of a break line lifts by 3 m
- **THEN** a step stays in the ground and shows in a slice through it

#### Scenario: Shaking stays readable
- **WHEN** the ground shakes at full strength
- **THEN** captions do not move and the subject stays in the clear part of the frame

### Requirement: Floating things follow the water
A boat SHALL ride the surface of the body it is on, tilting with waves, and rest on the ground when the water leaves.

#### Scenario: Harbour drains
- **WHEN** the sea draws back under a boat
- **THEN** the boat settles on the ground and floats again when the water returns

### Requirement: Stops can look at the land and water
A camera stop SHALL accept the name of a landform or water body, and SHALL be able to say how many metres across to show. The camera SHALL stay above ground and out of the water, waves included, unless the view is a slice.

#### Scenario: Wide coast
- **WHEN** a stop asks for 120 m across
- **THEN** 120 m of the place fits between the side margins

#### Scenario: Wave reaches the camera
- **WHEN** a wave would pass over the camera's path
- **THEN** the camera is raised above it

### Requirement: Impossible places are rejected
Validation SHALL fail, naming the part, when a name is unknown or used twice, a wave or water event has no water under it, a thing neither rests on something nor floats, or a person is where water or a wave will reach them.

#### Scenario: Person on the beach
- **WHEN** a person stands where a wave will run up
- **THEN** validation fails, names the person and the wave, and says where the water stops

#### Scenario: House in the air
- **WHEN** a house stands 2 m above the ground
- **THEN** validation fails and gives the ground's height there

### Requirement: Land and water are heard
The sea, a passing or breaking wave and shaking ground SHALL each be heard while they happen, louder when closer, and SHALL drop below the voice as other world sounds do.

#### Scenario: Wave breaks
- **WHEN** a wave runs up the shore near the camera
- **THEN** its roar rises as it comes, peaks as it breaks and fades as it drains

### Requirement: Render time stays close to the bridge
A described place SHALL take at most twice the bridge video's render time per second of video, on the same machine.

#### Scenario: Over the limit
- **WHEN** the sample takes longer
- **THEN** distant ground and surroundings are simplified before anything near the camera, and it is measured again
