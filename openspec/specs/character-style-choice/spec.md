# character-style-choice Specification

## Purpose

Lets the owner choose 2D or 3D people for each video, and makes sure every later step follows that choice.

## Requirements

### Requirement: The owner chooses 2D or 3D characters
For each new video, `/make-video` SHALL ask what the people should look like right after the camera question is answered, offering 3D characters, 2D characters and 2D with cutout photo heads in plain words, with 3D recommended and listed first. It SHALL ask for separate scenes and one-takes, documentary and fiction, in both screen shapes.

#### Scenario: Ordinary new video
- **WHEN** the owner chooses separate scenes for a new documentary in the realistic look
- **THEN** the next question is about the characters, with the three options and 3D first and marked as recommended

#### Scenario: Choice already made
- **WHEN** the command is given the character style, or resumes a video
- **THEN** the question is not asked

#### Scenario: One-take video
- **WHEN** the owner chooses either one-take style and the story can be told through ordinary places
- **THEN** the same question is asked with the same options, and the video records the pick

#### Scenario: One-take whose place changes
- **WHEN** the owner chooses either one-take style and the story needs its place dug, flooded, built on or broken
- **THEN** the same question is asked with 3D recommended, and each 2D option says that the video will use separate scenes instead of a one-take

#### Scenario: Fiction
- **WHEN** the video is fiction
- **THEN** only 3D characters and 2D characters are offered

#### Scenario: Illustrated look
- **WHEN** the owner asked for the illustrated look
- **THEN** 3D is not offered; a documentary with separate scenes or a one-take through ordinary places offers 2D characters, recommended, and cutout photo heads; any other video records 2D without a question

### Requirement: 3D characters rule out photo heads
Photo heads SHALL be a kind of 2D character and SHALL NOT have a question of their own. A video SHALL NOT combine 3D characters with photo heads.

#### Scenario: 3D chosen
- **WHEN** the owner chooses 3D
- **THEN** no heads are cropped and nothing more is asked about heads

#### Scenario: Conflicting options
- **WHEN** a new video is requested with both 3D characters and photo heads
- **THEN** the command fails, explains the conflict and creates nothing

#### Scenario: Photo head in a 3D script
- **WHEN** a character in a 3D video has a photo head
- **THEN** validation fails and names the scene and the character

### Requirement: The choice is recorded and checked
A new video SHALL record its character style in its brief and script. A video that records none SHALL count as 2D.

#### Scenario: Brief and script differ
- **WHEN** the script's character style differs from the brief's, or is missing while the brief records one
- **THEN** validation fails and names both values

#### Scenario: 3D in the illustrated look
- **WHEN** a script asks for 3D characters in the illustrated look
- **THEN** validation fails and says that 3D characters need the realistic look

### Requirement: 3D is the default on every channel
Once the owner has approved 3D characters, every channel and every newly created channel SHALL default to 3D for new realistic videos.

#### Scenario: Created without a choice
- **WHEN** a realistic video is created without naming a character style
- **THEN** it records the channel's default, which is 3D

### Requirement: Existing videos do not change
A video that records no character style SHALL render the same frames as before this change, including its crowds and one-take people.

#### Scenario: Old video rendered again
- **WHEN** a video made before this change is rendered
- **THEN** its frames match the saved reference frames

### Requirement: A changing place has 3D people
A realistic one-take whose place itself changes SHALL have 3D people. Picking 2D characters for one SHALL turn the video into separate scenes, as the option said. An owner who chose 2D before the changing place was known SHALL be asked how to go on.

#### Scenario: 3D picked
- **WHEN** the owner picks 3D characters for a one-take whose place changes
- **THEN** the video stays a one-take and records 3D

#### Scenario: 2D picked
- **WHEN** the owner picks either 2D option for a one-take whose place changes
- **THEN** the video records separate scenes and that 2D choice, without asking about the camera again

#### Scenario: 2D already chosen
- **WHEN** 2D characters were typed in the command, or picked before a new angle needs a changing place
- **THEN** the owner chooses between 3D characters and separate scenes before the script is written

#### Scenario: Brief combines the two
- **WHEN** the brief of a realistic video names both a changing place and 2D characters, or any brief names both a changing place and photo heads
- **THEN** validation fails and says which lines to change

### Requirement: New videos accept 2D people in a one-take
The command that creates a video SHALL accept 2D characters, with or without photo heads, together with either one-take style. Without a choice, a realistic one-take SHALL record 3D.

#### Scenario: 2D one-take
- **WHEN** a one-take is created with 2D characters
- **THEN** its brief records both choices

#### Scenario: No choice given
- **WHEN** a realistic one-take is created without naming a character style or photo heads
- **THEN** its brief records 3D
