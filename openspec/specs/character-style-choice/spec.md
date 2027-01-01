# character-style-choice Specification

## Purpose

Lets the owner choose 2D or 3D people for each video, and makes sure every later step follows that choice.

## Requirements

### Requirement: The owner chooses 2D or 3D characters
For each new video with separate scenes in the realistic look, `/make-video` SHALL ask "Should the characters be 2D or 3D?" with 3D recommended and listed first. It SHALL ask for documentary and fiction, in both screen shapes.

#### Scenario: Ordinary new video
- **WHEN** the owner chooses separate scenes for a new video
- **THEN** the question appears after the camera question, with 3D first and marked as recommended

#### Scenario: Choice already made
- **WHEN** the command is given the character style, or resumes a video
- **THEN** the question is not asked

#### Scenario: One-take video
- **WHEN** the camera choice is either one-take style
- **THEN** the question is not asked, and the video records 3D

#### Scenario: Illustrated look
- **WHEN** the owner asked for the illustrated look
- **THEN** the question is not asked, and the video records 2D

### Requirement: 3D characters rule out photo heads
The Photo heads question SHALL be asked only after 2D is chosen for a documentary. A video SHALL NOT combine 3D characters with photo heads.

#### Scenario: 3D chosen
- **WHEN** the owner chooses 3D
- **THEN** the Photo heads question is not shown and no heads are cropped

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
