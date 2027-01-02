# camera-style-choice Specification

## Purpose

The owner decides how a video's camera moves, helped by a recommendation judged from the story, and the finished script is held to that choice.

## Requirements

### Requirement: The owner chooses the camera style
For a new video, `/make-video` SHALL ask how the camera should move as its first question after the channel, offering One-take, One-take with a few cuts and Separate scenes in plain words. It SHALL NOT make a one-take video unless the owner picked one.

#### Scenario: All styles possible
- **WHEN** the owner starts a new video, in 9:16 or 16:9
- **THEN** the owner sees the three options and picks one

#### Scenario: Before the other choices
- **WHEN** the channel is settled
- **THEN** the camera question is asked before the questions about characters, length and structure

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
When the angle the owner picks after research would change the recommendation, or needs a place that is not ready, the owner SHALL be asked once more with the reason. Otherwise the choice SHALL stand. A new camera choice SHALL keep the owner's choice of characters whenever the new style can show it.

#### Scenario: Angle moves elsewhere
- **WHEN** a one-take video's chosen angle takes place in a setting that is not ready
- **THEN** the owner is told and asked how to go on before the script is written

#### Scenario: Characters carry over
- **WHEN** the owner chose 2D characters and the camera changes between separate scenes and a one-take through ordinary places
- **THEN** the video keeps 2D characters, and the Characters question is not asked again

#### Scenario: Changing place becomes separate scenes
- **WHEN** a one-take whose place changes becomes a video with separate scenes after the owner chose 3D characters
- **THEN** the video keeps 3D characters, and the Characters question is not asked again

### Requirement: Impossible options are not offered
One-take styles SHALL be offered for every story, in 9:16 and 16:9. When the story needs ground, water or things to change in a way that no ready place can show, the owner SHALL be told before the script is written.

#### Scenario: Indoor story
- **WHEN** the story takes place in rooms and on streets, with people talking
- **THEN** the owner gets the three options, and a one-take goes through those places in one shot

#### Scenario: Landscape video
- **WHEN** the video is 16:9
- **THEN** the owner gets the same three options as for a vertical video, and the video stays 16:9

#### Scenario: Place not ready
- **WHEN** a one-take's story needs a place to be dug up, flooded or cut open, and no such place is ready
- **THEN** the owner is told and asked how to go on before the script is written

#### Scenario: Asked for in the command
- **WHEN** `--camera one-take` is passed, with either screen shape and for any story
- **THEN** the video is created with that choice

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

### Requirement: A one-take does not ask for a length
When the owner picks a one-take style, `/make-video` SHALL tell them about how long it runs instead of asking for a length.

#### Scenario: One-take picked
- **WHEN** the owner picks either one-take style and gave no length
- **THEN** the length question is skipped and the owner is told in one line how long the video runs

#### Scenario: One-take given up for 2D people
- **WHEN** the owner's pick of 2D characters turns a one-take into separate scenes
- **THEN** the questions skipped for the one-take, such as length, are asked next

#### Scenario: Longer length typed
- **WHEN** the command asks for a length over 60 seconds and the owner picks a one-take
- **THEN** the owner is asked once whether to keep the one-take or the length
