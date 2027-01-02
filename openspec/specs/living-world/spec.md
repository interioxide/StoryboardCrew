# living-world Specification

## Purpose

A video can take place in one lasting 3D world that spoken words change step by step, filmed by a single camera path from the first frame to the last.

## Requirements

### Requirement: One world for the whole video
A script with a `world` SHALL draw that one world behind all its scenes. Scenes of such a video SHALL NOT need `scene3d` or `geoMap`.

#### Scenario: Scene change
- **WHEN** the narration moves from one scene to the next
- **THEN** the world and camera carry on with no cut, transition, reset or cut sound

#### Scenario: Script without a world
- **WHEN** a script has no `world`
- **THEN** it validates and renders exactly as before

### Requirement: Events happen on spoken words
Each event SHALL start on the word it names in the scene it names, and take the seconds it gives or the default for its action.

#### Scenario: Timed to a word
- **WHEN** an event names scene `s3` and word 4
- **THEN** nothing of it shows before that word is spoken

#### Scenario: Longer than its scene
- **WHEN** an event is still under way as its scene ends
- **THEN** it carries on smoothly into the next scene

### Requirement: Changes last
The result of an event SHALL remain until another event changes it.

#### Scenario: Collapse and rebuild
- **WHEN** a beam collapses in one scene and new beams arrive two scenes later
- **THEN** the broken pieces stay where they fell until an event removes them

#### Scenario: Dug ground
- **WHEN** ground is dug
- **THEN** the hole is still there at the end of the video unless it is filled

### Requirement: Frames do not depend on order
Any frame SHALL look the same whether it is drawn alone, twice or out of order.

#### Scenario: Out of order
- **WHEN** frame 900 is drawn before frame 100
- **THEN** both match the frames of a render in order

### Requirement: One camera path
The camera SHALL travel through all stops as one continuous movement, without jumps in position, aim or speed, and SHALL keep moving slightly while it holds on a stop.

#### Scenario: Between stops
- **WHEN** the camera leaves one stop for another
- **THEN** position, aim and speed change without a jump

#### Scenario: Asked-for cut
- **WHEN** a stop is marked as a cut
- **THEN** the camera is at the new place on that word's frame

### Requirement: Subjects stay in the clear
At each stop, the thing being shown SHALL sit inside the part of the frame that is free of captions and app buttons, and the camera SHALL stay above the ground and outside solid things.

#### Scenario: Subject and captions
- **WHEN** the camera arrives at a stop
- **THEN** the thing it names lies above the caption band and inside the side margins

### Requirement: Missing stops are filled in
Where an event has no stop of its own, the camera SHALL be given one that shows the action close and then its result from higher up. A change of `daylight` needs no stop, as it shows everywhere. Validation SHALL warn about an event left without a stop because another is too close.

#### Scenario: No stops written
- **WHEN** a world has events but no stops
- **THEN** the video still shows each event close, then its result
- **AND** `validate` prints the stops it chose

### Requirement: The ground can be sliced open
A slice event SHALL open ground, water and things along the bridge line, showing what lies below, and closing it SHALL restore the whole view.

#### Scenario: Slice
- **WHEN** the ground is sliced
- **THEN** soil, rock, water depth and any foundation are visible in the same world

### Requirement: Impossible worlds are rejected
Validation SHALL fail, naming the event, stop or thing, when a reference is unknown, a thing is used before it arrives or after it is removed, more stops are cuts than the style bible allows (5), or `world` is combined with `scene3d`, `geoMap`, an outro scene or scene transitions.

#### Scenario: Used too early
- **WHEN** a truck crosses a deck that has not arrived
- **THEN** validation fails and names both

#### Scenario: Unknown thing
- **WHEN** an event names a thing that is not in the world
- **THEN** validation fails and lists the known names

### Requirement: Dull stretches are flagged
Validation SHALL warn when a scene has no event, or when longer passes without a change in the world than the style bible allows.

#### Scenario: Sentence without a change
- **WHEN** a scene has no event
- **THEN** validation warns and names the scene

### Requirement: Blockouts are marked
A world drawn in plain shapes SHALL say on screen that it is a blockout, and QA SHALL NOT pass it as a finished video.

#### Scenario: QA on a blockout
- **WHEN** `npm run qa` runs on a blockout video
- **THEN** it fails and says the video is a blockout

### Requirement: Worlds fit both screen shapes
A world SHALL be allowed in 9:16 and 16:9 videos. Each stop SHALL be framed for the video's own screen shape, caption band and margins.

#### Scenario: Wide video
- **WHEN** a valid world is rendered in 16:9
- **THEN** every stop shows the thing it names above the wide caption band and inside the wide margins

#### Scenario: Vertical video
- **WHEN** an existing vertical world is rendered
- **THEN** its camera path and picture are the same as before

### Requirement: The place fills a wide picture
In a 16:9 video, the ground, water, surroundings, shadows and rain SHALL reach both sides of the picture at every stop and during every move.

#### Scenario: Widest stop
- **WHEN** the camera is at its farthest stop in 16:9
- **THEN** no end of the ground or water, bare strip or cut-off shadow shows at either side

### Requirement: A wide one-take ends on its last picture
A 16:9 video with a world SHALL end on its last picture, without an outro. A 16:9 video without a world SHALL still need an outro.

#### Scenario: Wide world
- **WHEN** a 16:9 script has a world and the ending "payoff"
- **THEN** validation does not ask for an outro

#### Scenario: Wide video with separate scenes
- **WHEN** a 16:9 script has no world and the ending "payoff"
- **THEN** validation fails and says that it needs an outro scene

### Requirement: Cover and review sheet follow the screen shape
The thumbnail and the review sheet of a world SHALL have the screen shape of its video, with the thumbnail's subject clear of its headline.

#### Scenario: Wide cover
- **WHEN** a 16:9 one-take is rendered
- **THEN** its thumbnail is wide and the headline does not cover the subject
