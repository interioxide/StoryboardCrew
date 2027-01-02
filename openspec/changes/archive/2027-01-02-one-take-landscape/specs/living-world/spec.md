# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Impossible worlds are rejected
Validation SHALL fail, naming the event, stop or thing, when a reference is unknown, a thing is used before it arrives or after it is removed, more stops are cuts than the style bible allows (5), or `world` is combined with `scene3d`, `geoMap`, an outro scene or scene transitions.

#### Scenario: Used too early
- **WHEN** a truck crosses a deck that has not arrived
- **THEN** validation fails and names both

#### Scenario: Unknown thing
- **WHEN** an event names a thing that is not in the world
- **THEN** validation fails and lists the known names
