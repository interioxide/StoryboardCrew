# cinematic-finish Specification

## Purpose

Defines the cinematic finish: how a video gets it, which pictures it covers, and the guarantees that older videos do not change and renders stay affordable.

## Requirements

### Requirement: A video records its finish
A realistic video SHALL record its finish, `cinematic` or `standard`, when it is created. The finish SHALL come from the channel's default unless the owner chooses another. A video that records no finish SHALL render with the standard finish.

#### Scenario: New video
- **WHEN** a realistic video is created on a channel whose default finish is cinematic
- **THEN** its brief records the cinematic finish and its 3D pictures render with it

#### Scenario: Existing video
- **WHEN** a video that records no finish is rendered again
- **THEN** its frames are the same as before this change

#### Scenario: Finish does not match
- **WHEN** the script's finish differs from the brief's, or is missing while the brief records one
- **THEN** validation fails and names both values

#### Scenario: Illustrated video
- **WHEN** a script asks for the cinematic finish with the illustrated look
- **THEN** validation fails and says that the finish needs the realistic look

### Requirement: Cinematic by default
Every channel and every newly created channel SHALL default to the cinematic finish.

#### Scenario: New channel
- **WHEN** a channel is created
- **THEN** its default finish is cinematic

### Requirement: Scripts need no new words
The finish SHALL take effect from what a script already says about its place, light, weather and objects.

#### Scenario: Finish added to a script
- **WHEN** a valid realistic script gains only the cinematic finish
- **THEN** it still validates, and its story, camera and timing fall on the same frames

### Requirement: What the finish covers
The finish SHALL cover ordinary 3D scenes, finished living worlds and their thumbnails. Full realistic views SHALL take its glow and grade only. The studio stage, drafts, maps, infographics, captions and the outro card SHALL stay as they are.

#### Scenario: Thumbnail
- **WHEN** a thumbnail shows a scene from a cinematic video
- **THEN** it has the same grade, glow and reflections as the video

#### Scenario: Engine on the studio stage
- **WHEN** a labelled model on the studio stage renders in a cinematic video
- **THEN** its colour codes, labels and neutral light are the same as with the standard finish

### Requirement: One-take videos get every improvement
One-take videos, with or without cuts, SHALL get all six parts of the finish: ground detail, matched surfaces, reflections, glow, light beams and grade. This SHALL hold for every place and kind of thing a living world offers, and SHALL NOT change its camera path, events or timing.

#### Scenario: One-take river video
- **WHEN** a one-take river video renders with the cinematic finish
- **THEN** its ground, surfaces, water, lights, low sun and colours all show the finish, and every event and camera position falls on the same frame as with the standard finish

#### Scenario: World changes during the video
- **WHEN** water rises, ground is dug, rain begins or daylight fades in a one-take video
- **THEN** reflections, ground detail, beams and grade follow the change smoothly

#### Scenario: New place or thing
- **WHEN** a place or kind of thing is added to living worlds without support for the finish
- **THEN** a test fails and names it

### Requirement: The same frame every time
With the finish, a frame SHALL be the same on every render and in whatever order frames are drawn, and nothing it adds SHALL flicker or jump between frames.

#### Scenario: Frames out of order
- **WHEN** a frame is drawn first and again after a later one
- **THEN** both pictures are the same

### Requirement: Render time of the finish
A scene or living world with the cinematic finish SHALL take at most 1.5 times as long per frame as the same one with the standard finish. Full realistic views SHALL stay within the engineering render budget.

#### Scenario: Over the limit
- **WHEN** the benchmark renders the same scenes with both finishes and one is over 1.5 times
- **THEN** the benchmark fails and names the scene

### Requirement: Story stays readable
The finish SHALL NOT make faces, signs, documents, labels or captions harder to read than with the standard finish.

#### Scenario: Sign in a bright scene
- **WHEN** a readable sign stands beside a lit lamp and a wet road
- **THEN** its text is as clear as with the standard finish
