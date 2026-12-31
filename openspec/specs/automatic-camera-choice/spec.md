# automatic-camera-choice Specification

## Purpose

Gives a 3D scene whose script names no camera an opening camera that fits the story's mood, action and place, within the channel's camera rules.

## Requirements

### Requirement: A scene without a camera gets one that fits the story
The system SHALL choose the opening camera of a 3D scene whose `scene3d.camera` is missing or `"auto"`, using only what the script says about that scene and its place in the video.

#### Scenario: Grief gets a close, slow camera
- **WHEN** a body scene with one sad character opens on the `color_drain` transition and names no camera
- **THEN** its opening camera is a steady push toward that character

#### Scenario: Travel is followed
- **WHEN** a scene's main character moves across the set and the scene names no camera
- **THEN** its opening camera tracks that character

#### Scenario: Large outdoor scale is shown wide
- **WHEN** an outdoor body scene shows a battle, a large crowd or a monumental vehicle and names no camera
- **THEN** its opening camera is a wide or aerial move

#### Scenario: Two armies standing far apart
- **WHEN** a `battlefield` scene with characters names no camera or follow target
- **THEN** the chosen camera is aimed at the main character, not at the empty ground between the armies

#### Scenario: Nothing in the scene points to a mood
- **WHEN** a scene names no camera and has no recognised mood, action or scale
- **THEN** it gets a gentle moving camera, never `static`

### Requirement: Scripted cameras are never changed
The system SHALL keep every camera, shot size, follow target and `shots[]` entry that the script sets.

#### Scenario: Explicit plain push-in
- **WHEN** a sad scene sets `"camera": "dolly-in"`
- **THEN** it renders with `dolly-in`

#### Scenario: Shot size set without a camera
- **WHEN** a scene sets `"shot": "MS"` and names no camera
- **THEN** the system chooses a camera and the shot size stays `MS`

### Requirement: Impact moves need a visible impact
The system SHALL choose one of the style bible's impact moves only for a scene that opens on a visible impact, and at most once per video.

#### Scenario: Explosion on the first word
- **WHEN** a scene names no camera and an explosion goes off as it opens
- **THEN** the system can choose an impact move, and validation doesn't warn about that choice

#### Scenario: Angry scene without an impact
- **WHEN** a scene names no camera and shows an angry argument with no explosion, crash or blast
- **THEN** the chosen camera is not an impact move

#### Scenario: Second explosion
- **WHEN** an earlier scene was already given an automatic impact move
- **THEN** a later scene that opens on an explosion gets a different kind of move

### Requirement: Chosen cameras vary across the video
The system SHALL avoid giving a scene the previous scene's opening camera when another suitable one exists, and SHALL NOT take the video past the style bible's limit on different camera moves while a move already in use suits the scene.

#### Scenario: Two similar scenes in a row
- **WHEN** two neighbouring scenes have the same mood and neither names a camera
- **THEN** they get different opening cameras

#### Scenario: Limit already reached
- **WHEN** the video already uses as many different moves as the style bible allows
- **THEN** the system picks from the moves in use, repeating one if needed

#### Scenario: Run of outdoor scenes
- **WHEN** three outdoor body scenes in a row name no camera
- **THEN** the video passes the check against repeated flat cameras

### Requirement: Chosen cameras suit the set
The system SHALL choose only cameras that pass validation for the scene's setting, characters and role.

#### Scenario: Indoor scene
- **WHEN** a scene inside a room names no camera
- **THEN** the chosen camera is not an aerial move or a wide orbit

#### Scenario: Hook
- **WHEN** the hook names no camera
- **THEN** it opens on a moving, medium or closer camera that is not aerial

#### Scenario: Characters standing close together
- **WHEN** the characters stand closer than the spacing an orbit needs
- **THEN** the chosen camera is not an orbit

### Requirement: An unbroken shot keeps its camera
The system SHALL give a scene marked `continuesShot` the final camera of the scene before it when that camera suits the new scene, and otherwise a steady push.

#### Scenario: Slow push over two scenes
- **WHEN** a scene continues the shot of a scene that ends on `close-up-push`, with the same character, and names no camera
- **THEN** it also uses `close-up-push` on that character

### Requirement: Engineering scenes keep their default
In the illustrated look, the system SHALL give a scene with a `machine` or `model` and no camera the same `dolly-in` default as before. In the realistic look, the system SHALL give such a scene a cinematic camera that suits its subject and its place in the story, keeps the subject and its labels in frame, and varies between neighbouring scenes. A full realistic view whose script sets no shots SHALL get its shots chosen the same way.

#### Scenario: Volcano view
- **WHEN** a scene in an illustrated video shows the volcano view and names no camera
- **THEN** the view keeps its own camera flight

#### Scenario: Realistic model without a camera
- **WHEN** a realistic video has a labelled model scene without a camera
- **THEN** the chosen move is listed by validation with its reason, and every label stays readable and in frame

#### Scenario: Realistic view without shots
- **WHEN** a realistic video uses a full realistic view and sets no shots
- **THEN** the view gets shots that show the places its events happen in

### Requirement: Checks, previews and renders agree
The system SHALL make the same choice for the same script and style bible in validation, scene previews and the final render, whatever the recorded voice timing.

#### Scenario: Preview matches the video
- **WHEN** a script with no cameras is validated, previewed and then rendered
- **THEN** every scene has the same opening camera each time

### Requirement: Choices are reported
`npm run validate` SHALL list each automatic choice with the scene, camera and reason, as information that doesn't fail the script.

#### Scenario: Reading the choices
- **WHEN** a valid script has a scene with no camera
- **THEN** `npm run validate` passes and prints that scene's camera and why it was chosen
