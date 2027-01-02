# one-take-videos Specification

## Purpose

`/make-video` can write, check and finish a video set in one lasting world, from the owner's topic to the final file.

## Requirements

### Requirement: A one-take script is a chain of causes
For a one-take whose place itself changes, the script SHALL open on a simple act and continue as a chain in which each problem comes from the last fix or from a real condition. Each turn SHALL be marked in the script without being spoken.

#### Scenario: Marked turns
- **WHEN** a beat is marked as a problem or a fix
- **THEN** the mark is not spoken, not shown and does not change the measured narration

#### Scenario: Weak chain
- **WHEN** the script has fewer than three links, or goes more than 12 seconds without a turn
- **THEN** validation warns and names the place

#### Scenario: Story without a builder
- **WHEN** the topic is a flood or the history of one place
- **THEN** the chain is made of what changed and what that caused

#### Scenario: Ordinary video
- **WHEN** the camera choice is separate scenes, there is none, or the one-take goes through ordinary places
- **THEN** none of these rules or warnings apply

### Requirement: Only what can be shown is written
The script of a one-take whose place changes SHALL use only places, things and actions the world can draw. The list given to the writer SHALL come from the same source validation uses.

#### Scenario: Something is missing
- **WHEN** the chosen story cannot be told without a thing that does not exist
- **THEN** the owner is asked how to go on before the script is written

### Requirement: The world follows the research
Sizes, order of work and materials in the world SHALL come from sourced research, and simplifications SHALL be recorded.

#### Scenario: Invented size
- **WHEN** the world uses a size or step the research does not support
- **THEN** the audit reports it for fixing

#### Scenario: Fiction
- **WHEN** the video is fiction
- **THEN** no sources are needed, and the world follows the written story

### Requirement: Something changes in every sentence
Validation SHALL warn when a sentence is spoken while no event runs in the world.

#### Scenario: Still sentence
- **WHEN** nothing changes during a sentence
- **THEN** validation warns and names the scene and sentence

### Requirement: Captions are coloured by meaning
In a video with a world, captions SHALL show key words in yellow, danger in red and water or cold in blue, and all other words in white, with at most one coloured group on screen. Colours SHALL come from the style bible.

#### Scenario: Danger word
- **WHEN** a word marked as danger is on screen
- **THEN** it is red from the moment its caption appears

#### Scenario: Unmarked word being spoken
- **WHEN** an unmarked word is spoken
- **THEN** it stays white

#### Scenario: Ordinary video
- **WHEN** a video has no world
- **THEN** its captions look as they did before

### Requirement: Reviews see what the camera shows
The review sheet of a world video SHALL show every camera stop, every failure as it starts and at its worst, and every person at work, labelled with scene, word and what is framed.

#### Scenario: Thing out of view
- **WHEN** the thing being named is hidden or outside the picture at its stop
- **THEN** the review marks that stop for fixing

### Requirement: The thumbnail shows a chosen moment
A world video's thumbnail SHALL show the moment chosen in its upload data, or the finished place when none is chosen.

#### Scenario: Collapse chosen
- **WHEN** the scene of the collapse is chosen
- **THEN** the thumbnail shows the collapse close up

### Requirement: A ready place is offered
`/make-video` SHALL film a one-take in one changing place when the story needs its place to change and a ready place can show it: the river, or any outdoor land and water that can be described. Any other one-take SHALL go through ordinary places.

#### Scenario: Bridge topic
- **WHEN** the owner gives a topic about a river bridge, in 9:16 or 16:9
- **THEN** the camera question is asked with all three options

#### Scenario: Topic on a coast
- **WHEN** the owner gives a topic about a tsunami, in 9:16 or 16:9
- **THEN** the camera question is asked with all three options

#### Scenario: Resumed one-take
- **WHEN** a one-take whose place changes is resumed after its script is approved
- **THEN** it continues with the world, not with sets and characters
