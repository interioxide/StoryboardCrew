# camera-style-choice Specification

## Purpose

The owner decides how a video's camera moves, helped by a recommendation judged from the story, and the finished script is held to that choice.

## Requirements

### Requirement: The owner chooses the camera style
For a new video, `/make-video` SHALL ask how the camera should move, after the story structure is known, offering One-take, One-take with a few cuts and Separate scenes in plain words.

#### Scenario: All styles possible
- **WHEN** the story's place is ready and the video is vertical
- **THEN** the owner sees the three options and picks one

#### Scenario: Choice given in the command
- **WHEN** the owner passes `--camera`
- **THEN** the question is not asked

#### Scenario: Resumed video
- **WHEN** a video is resumed
- **THEN** its recorded choice is used and the question is not asked again

### Requirement: The recommendation is judged from the story
The recommended option SHALL be judged from the owner's story: whether it stays in one place or on one route, whether something visible keeps changing, and whether it can be followed without close-ups of faces. It SHALL be listed first with a one-sentence reason that names the story. The type of topic alone SHALL NOT decide it.

#### Scenario: History in one place
- **WHEN** the story is how a fort was built and later destroyed
- **THEN** a one-take style is recommended, though it is a history story

#### Scenario: One place with sudden breaks
- **WHEN** the story stays in one place and turns on several sudden events
- **THEN** One-take with a few cuts is recommended

#### Scenario: A life across many places
- **WHEN** the story follows a person over years and several towns
- **THEN** Separate scenes is recommended

#### Scenario: Owner disagrees
- **WHEN** the owner picks an option that was not recommended
- **THEN** that option is used without further questions

### Requirement: A changed story is judged again
When the angle the owner picks after research would change the recommendation, or needs a place that is not ready, the owner SHALL be asked once more with the reason. Otherwise the choice SHALL stand.

#### Scenario: Angle moves elsewhere
- **WHEN** a one-take video's chosen angle takes place in a setting that is not ready
- **THEN** the owner is told and asked how to go on before the script is written

### Requirement: Impossible options are not offered
One-take styles SHALL be offered only for vertical videos whose place is ready. If only Separate scenes is left, the question SHALL be skipped and the owner told why in one line.

#### Scenario: Place not ready
- **WHEN** the story needs the inside of a body and no such place is ready
- **THEN** the video uses separate scenes and the owner is told that this place is not built yet

#### Scenario: Asked for in the command
- **WHEN** `--camera one-take` is passed with `--format 16:9`, or while no place is ready
- **THEN** the command fails, says why and creates nothing

### Requirement: The choice is recorded and checked
The choice SHALL be saved in the video's brief. Validation SHALL fail when the script does not match it, and SHALL make no claim when the brief records none.

#### Scenario: One-take with a cut
- **WHEN** the brief says one-take and a camera stop is a cut
- **THEN** validation fails and names the stop

#### Scenario: A few cuts, but none
- **WHEN** the brief says one-take with a few cuts and there are no cuts, or more than the style bible allows
- **THEN** validation fails and gives the allowed number

#### Scenario: Separate scenes with a world
- **WHEN** the brief says separate scenes and the script has a `world`
- **THEN** validation fails

#### Scenario: Older video
- **WHEN** the brief has no camera choice
- **THEN** the video validates as it did before

### Requirement: Cuts belong to big moments
Validation SHALL warn about a cut with no event close to it.

#### Scenario: Cut in a quiet stretch
- **WHEN** a cut falls more than one second from the start of any event
- **THEN** validation warns and names the scene and time
