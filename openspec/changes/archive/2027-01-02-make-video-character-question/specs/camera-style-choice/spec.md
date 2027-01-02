# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
